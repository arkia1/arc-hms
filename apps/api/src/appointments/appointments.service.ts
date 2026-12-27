import type { Appointment, AppointmentDetail, AppointmentStatus, Page } from '@cms/shared';
import { Injectable } from '@nestjs/common';
import { type CurrentUser, isStaff } from '../auth/current-user.js';
import { ClinicRepository, type ClinicSettings } from '../clinic/clinic.repository.js';
import { AppError } from '../common/app-error.js';
import { dayRange } from '../common/clinic-time.js';
import { Clock } from '../common/clock.js';
import { toPage } from '../common/pagination.js';
import { DatabaseService } from '../database/database.service.js';
import { isPgError, PG } from '../database/pg-errors.js';
import type { EmailTemplate } from '../notifications/email-templates.js';
import { OutboxRepository } from '../notifications/outbox.repository.js';
import type {
  ChangeStatusDto,
  CreateAppointmentDto,
  ListAppointmentsQuery,
} from './appointments.dto.js';
import { type AppointmentRow, AppointmentsRepository } from './appointments.repository.js';
import { checkBookingLimit, checkBookingWindow } from './booking-rules.js';
import { checkStatusChange } from './status-rules.js';

/** Completed and no_show happen after the visit and send no email. */
const STATUS_EMAIL: Partial<Record<AppointmentStatus, EmailTemplate>> = {
  confirmed: 'booking_confirmed',
  rejected: 'booking_rejected',
  cancelled: 'booking_cancelled',
};

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly repository: AppointmentsRepository,
    private readonly clinic: ClinicRepository,
    private readonly outbox: OutboxRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * Books a slot. The client row and the slot row are locked first, so parallel requests are
   * handled one after another. Booking, history and email are saved together or not at all.
   */
  async create(user: CurrentUser, dto: CreateAppointmentDto): Promise<Appointment> {
    try {
      return await this.db.transaction(async (tx) => {
        await this.repository.lockClient(user.id, tx);
        const slot = await this.repository.lockSlot(dto.slotId, tx);
        if (!slot) throw new AppError('NOT_FOUND', 'This time slot does not exist.');
        if (slot.is_blocked || (await this.repository.slotIsTaken(dto.slotId, tx))) {
          throw new AppError('SLOT_UNAVAILABLE');
        }
        const serviceIsActive = await this.repository.serviceIsActive(dto.serviceId, tx);
        if (serviceIsActive === undefined) {
          throw new AppError('NOT_FOUND', 'This service does not exist.');
        }
        if (!serviceIsActive) throw new AppError('SERVICE_INACTIVE');

        const now = this.clock.now();
        const rules = await this.clinic.settings(tx);
        const broken =
          checkBookingWindow(slot.starts_at, now, rules) ??
          checkBookingLimit(await this.repository.countUpcoming(user.id, now, tx), rules);
        if (broken) throw new AppError(broken);

        const id = await this.repository.create(
          {
            clientId: user.id,
            slotId: dto.slotId,
            serviceId: dto.serviceId,
            note: dto.note || null,
          },
          tx,
        );
        await this.repository.addEvent(
          { appointmentId: id, from: null, to: 'pending', reason: null, actorId: user.id },
          tx,
        );
        const row = (await this.repository.find(id, tx))!;
        await this.queueEmail('booking_received', row, null, tx);
        return this.toAppointment(row, user, rules, now);
      });
    } catch (error) {
      // The last line of defence: the unique index, in case anything got past the lock.
      if (isPgError(error, PG.uniqueViolation, 'appointments_one_active_per_slot')) {
        throw new AppError('SLOT_UNAVAILABLE');
      }
      throw error;
    }
  }

  async list(user: CurrentUser, query: ListAppointmentsQuery): Promise<Page<Appointment>> {
    const staff = isStaff(user);
    const settings = await this.clinic.settings();
    const { rows, total } = await this.repository.list(
      {
        clientId: staff ? undefined : user.id,
        status: query.status,
        start: query.from ? dayRange(query.from, query.from, settings.timezone).start : undefined,
        end: query.to ? dayRange(query.to, query.to, settings.timezone).end : undefined,
        search: staff ? query.search : undefined,
      },
      query,
      staff ? 'asc' : 'desc',
    );
    const now = this.clock.now();
    return toPage(
      rows.map((row) => this.toAppointment(row, user, settings, now)),
      total,
      query,
    );
  }

  async get(user: CurrentUser, id: string): Promise<AppointmentDetail> {
    const row = await this.repository.find(id);
    if (!row || !this.maySee(user, row)) throw new AppError('NOT_FOUND');
    const [settings, history] = await Promise.all([
      this.clinic.settings(),
      this.repository.history(id),
    ]);
    return { ...this.toAppointment(row, user, settings, this.clock.now()), history };
  }

  changeStatus(user: CurrentUser, id: string, dto: ChangeStatusDto): Promise<Appointment> {
    return this.db.transaction(async (tx) => {
      const row = await this.repository.lock(id, tx);
      // Another client's booking looks exactly like one that does not exist.
      if (!row || !this.maySee(user, row)) throw new AppError('NOT_FOUND');

      const now = this.clock.now();
      const rules = await this.clinic.settings(tx);
      const refused = checkStatusChange({
        actor: isStaff(user) ? 'staff' : 'client',
        from: row.status,
        to: dto.status,
        reason: dto.reason,
        startsAt: row.starts_at,
        now,
        rules,
      });
      if (refused) throw new AppError(refused);

      const reason = dto.reason || null;
      await this.repository.setStatus(id, dto.status, reason, tx);
      await this.repository.addEvent(
        { appointmentId: id, from: row.status, to: dto.status, reason, actorId: user.id },
        tx,
      );
      const template = STATUS_EMAIL[dto.status];
      if (template) await this.queueEmail(template, row, reason, tx);

      return this.toAppointment(
        { ...row, status: dto.status, status_reason: reason },
        user,
        rules,
        now,
      );
    });
  }

  /** Used by the dashboard. */
  async listForStaff(
    user: CurrentUser,
    filter: { status?: AppointmentStatus; start?: Date; end?: Date },
    pageSize: number,
  ): Promise<{ items: Appointment[]; total: number }> {
    const settings = await this.clinic.settings();
    const { rows, total } = await this.repository.list(filter, { page: 1, pageSize }, 'asc');
    const now = this.clock.now();
    return { items: rows.map((row) => this.toAppointment(row, user, settings, now)), total };
  }

  private maySee(user: CurrentUser, row: AppointmentRow): boolean {
    return isStaff(user) || row.client_id === user.id;
  }

  private queueEmail(
    template: EmailTemplate,
    row: AppointmentRow,
    reason: string | null,
    tx: Parameters<OutboxRepository['add']>[1],
  ): Promise<void> {
    return this.outbox.add(
      {
        template,
        recipientEmail: row.client_email,
        payload: {
          name: row.client_name,
          serviceName: row.service_name,
          startsAt: row.starts_at.toISOString(),
          reason,
        },
      },
      tx,
    );
  }

  private toAppointment(
    row: AppointmentRow,
    user: CurrentUser,
    settings: ClinicSettings,
    now: Date,
  ): Appointment {
    const staff = isStaff(user);
    return {
      id: row.id,
      status: row.status,
      startsAt: row.starts_at.toISOString(),
      endsAt: row.ends_at.toISOString(),
      service: { id: row.service_id, name: row.service_name },
      note: row.note,
      statusReason: row.status_reason,
      createdAt: row.created_at.toISOString(),
      canCancel:
        !staff &&
        checkStatusChange({
          actor: 'client',
          from: row.status,
          to: 'cancelled',
          startsAt: row.starts_at,
          now,
          rules: settings,
        }) === null,
      ...(staff
        ? {
            client: {
              id: row.client_id,
              fullName: row.client_name,
              email: row.client_email,
              phone: row.client_phone,
            },
          }
        : {}),
    };
  }
}
