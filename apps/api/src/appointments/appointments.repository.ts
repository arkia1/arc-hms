import type { AppointmentEvent, AppointmentStatus } from '@cms/shared';
import { Injectable } from '@nestjs/common';
import { likePattern, offsetOf, type PageQuery } from '../common/pagination.js';
import { type Db, DatabaseService } from '../database/database.service.js';

export interface AppointmentRow {
  id: string;
  status: AppointmentStatus;
  note: string | null;
  status_reason: string | null;
  created_at: Date;
  starts_at: Date;
  ends_at: Date;
  service_id: string;
  service_name: string;
  client_id: string;
  client_name: string;
  client_email: string;
  client_phone: string | null;
}

export interface AppointmentFilter {
  clientId?: string | undefined;
  status?: AppointmentStatus | undefined;
  start?: Date | undefined;
  end?: Date | undefined;
  search?: string | undefined;
}

const COLUMNS = `
  a.id, a.status, a.note, a.status_reason, a.created_at, s.starts_at, s.ends_at,
  v.id as service_id, v.name as service_name,
  p.id as client_id, p.full_name as client_name, p.email as client_email, p.phone as client_phone`;

const FROM = `
  from public.appointments a
  join public.availability_slots s on s.id = a.slot_id
  join public.clinic_services v on v.id = a.service_id
  join public.profiles p on p.id = a.client_id`;

const FILTER = `
  where ($1::uuid is null or a.client_id = $1)
    and ($2::text is null or a.status = $2)
    and ($3::timestamptz is null or s.starts_at >= $3)
    and ($4::timestamptz is null or s.starts_at < $4)
    and ($5::text is null or p.full_name ilike $5 or p.email ilike $5)`;

@Injectable()
export class AppointmentsRepository {
  constructor(private readonly db: DatabaseService) {}

  async list(
    filter: AppointmentFilter,
    query: PageQuery,
    order: 'asc' | 'desc',
  ): Promise<{ rows: AppointmentRow[]; total: number }> {
    const params = [
      filter.clientId ?? null,
      filter.status ?? null,
      filter.start ?? null,
      filter.end ?? null,
      filter.search ? likePattern(filter.search) : null,
    ];
    const [rows, count] = await Promise.all([
      this.db.query<AppointmentRow>(
        `select ${COLUMNS} ${FROM} ${FILTER}
          order by s.starts_at ${order === 'asc' ? 'asc' : 'desc'}, a.created_at desc, a.id
          limit $6 offset $7`,
        [...params, query.pageSize, offsetOf(query)],
      ),
      this.db.query<{ total: number }>(`select count(*)::int as total ${FROM} ${FILTER}`, params),
    ]);
    return { rows, total: count[0]!.total };
  }

  async find(id: string, db: Db = this.db): Promise<AppointmentRow | undefined> {
    const [row] = await db.query<AppointmentRow>(`select ${COLUMNS} ${FROM} where a.id = $1`, [id]);
    return row;
  }

  /** Locks the booking until the transaction ends, so two changes cannot cross. */
  async lock(id: string, tx: Db): Promise<AppointmentRow | undefined> {
    const [row] = await tx.query<AppointmentRow>(
      `select ${COLUMNS} ${FROM} where a.id = $1 for update of a`,
      [id],
    );
    return row;
  }

  history(id: string): Promise<AppointmentEvent[]> {
    return this.db.query<AppointmentEvent>(
      `select from_status as "fromStatus", to_status as "toStatus", reason, created_at as "createdAt"
         from public.appointment_events where appointment_id = $1 order by id`,
      [id],
    );
  }

  async lockClient(clientId: string, tx: Db): Promise<void> {
    await tx.query('select id from public.profiles where id = $1 for update', [clientId]);
  }

  async lockSlot(
    slotId: string,
    tx: Db,
  ): Promise<{ starts_at: Date; is_blocked: boolean } | undefined> {
    const [row] = await tx.query<{ starts_at: Date; is_blocked: boolean }>(
      'select starts_at, is_blocked from public.availability_slots where id = $1 for update',
      [slotId],
    );
    return row;
  }

  async slotIsTaken(slotId: string, tx: Db): Promise<boolean> {
    const rows = await tx.query(
      `select 1 from public.appointments where slot_id = $1 and status in ('pending', 'confirmed')`,
      [slotId],
    );
    return rows.length > 0;
  }

  /** undefined: no such service. */
  async serviceIsActive(serviceId: string, tx: Db): Promise<boolean | undefined> {
    const [row] = await tx.query<{ is_active: boolean }>(
      'select is_active from public.clinic_services where id = $1',
      [serviceId],
    );
    return row?.is_active;
  }

  async countUpcoming(clientId: string, now: Date, tx: Db): Promise<number> {
    const [row] = await tx.query<{ total: number }>(
      `select count(*)::int as total
         from public.appointments a join public.availability_slots s on s.id = a.slot_id
        where a.client_id = $1 and a.status in ('pending', 'confirmed') and s.starts_at > $2`,
      [clientId, now],
    );
    return row!.total;
  }

  async create(
    booking: { clientId: string; slotId: string; serviceId: string; note: string | null },
    tx: Db,
  ): Promise<string> {
    const [row] = await tx.query<{ id: string }>(
      `insert into public.appointments (client_id, slot_id, service_id, note)
       values ($1, $2, $3, $4) returning id`,
      [booking.clientId, booking.slotId, booking.serviceId, booking.note],
    );
    return row!.id;
  }

  async setStatus(
    id: string,
    status: AppointmentStatus,
    reason: string | null,
    tx: Db,
  ): Promise<void> {
    await tx.query('update public.appointments set status = $2, status_reason = $3 where id = $1', [
      id,
      status,
      reason,
    ]);
  }

  async addEvent(
    event: {
      appointmentId: string;
      from: AppointmentStatus | null;
      to: AppointmentStatus;
      reason: string | null;
      actorId: string;
    },
    tx: Db,
  ): Promise<void> {
    await tx.query(
      `insert into public.appointment_events (appointment_id, from_status, to_status, reason, actor_id)
       values ($1, $2, $3, $4, $5)`,
      [event.appointmentId, event.from, event.to, event.reason, event.actorId],
    );
  }
}
