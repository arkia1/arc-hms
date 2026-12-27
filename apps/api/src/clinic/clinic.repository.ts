import type { Clinic, ClinicService, OpeningHours } from '@cms/shared';
import { Injectable } from '@nestjs/common';
import { type Db, DatabaseService } from '../database/database.service.js';
import type { OpeningHoursDto, UpdateClinicDto, UpdateServiceDto } from './clinic.dto.js';

export type ClinicSettings = Omit<Clinic, 'openingHours'>;

const SERVICE_COLUMNS = `id, name, description, is_active as "isActive", sort_order as "sortOrder"`;

@Injectable()
export class ClinicRepository {
  constructor(private readonly db: DatabaseService) {}

  async settings(db: Db = this.db): Promise<ClinicSettings> {
    const [row] = await db.query<ClinicSettings>(
      `select name, tagline, description, phone, email, address, timezone,
              min_lead_hours as "minLeadHours", max_advance_days as "maxAdvanceDays",
              max_active_bookings as "maxActiveBookings", cancel_window_hours as "cancelWindowHours"
         from public.clinic_settings`,
    );
    if (!row) throw new Error('clinic_settings has no row; run the migrations');
    return row;
  }

  openingHours(db: Db = this.db): Promise<OpeningHours[]> {
    return db.query<OpeningHours>(
      `select weekday, is_closed as "isClosed", to_char(opens_at, 'HH24:MI') as "opensAt",
              to_char(closes_at, 'HH24:MI') as "closesAt"
         from public.opening_hours order by weekday`,
    );
  }

  async updateSettings(dto: UpdateClinicDto): Promise<void> {
    await this.db.query(
      `update public.clinic_settings set
         name = coalesce($1, name), tagline = coalesce($2, tagline),
         description = coalesce($3, description), phone = coalesce($4, phone),
         email = coalesce($5, email), address = coalesce($6, address),
         min_lead_hours = coalesce($7, min_lead_hours),
         max_advance_days = coalesce($8, max_advance_days),
         max_active_bookings = coalesce($9, max_active_bookings),
         cancel_window_hours = coalesce($10, cancel_window_hours)`,
      [
        dto.name,
        dto.tagline,
        dto.description,
        dto.phone,
        dto.email,
        dto.address,
        dto.minLeadHours,
        dto.maxAdvanceDays,
        dto.maxActiveBookings,
        dto.cancelWindowHours,
      ],
    );
  }

  async replaceOpeningHours(days: OpeningHoursDto[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const day of days) {
        await tx.query(
          `update public.opening_hours set is_closed = $2, opens_at = $3, closes_at = $4 where weekday = $1`,
          [
            day.weekday,
            day.isClosed,
            day.isClosed ? null : day.opensAt,
            day.isClosed ? null : day.closesAt,
          ],
        );
      }
    });
  }

  services(onlyActive: boolean): Promise<ClinicService[]> {
    return this.db.query<ClinicService>(
      `select ${SERVICE_COLUMNS} from public.clinic_services
        where is_active or not $1::boolean order by sort_order, name`,
      [onlyActive],
    );
  }

  async createService(
    name: string,
    description: string,
    sortOrder?: number,
  ): Promise<ClinicService> {
    const [row] = await this.db.query<ClinicService>(
      `insert into public.clinic_services (name, description, sort_order)
       values ($1, $2, coalesce($3, (select coalesce(max(sort_order), 0) + 1 from public.clinic_services)))
       returning ${SERVICE_COLUMNS}`,
      [name, description, sortOrder],
    );
    return row!;
  }

  async updateService(id: string, dto: UpdateServiceDto): Promise<ClinicService | undefined> {
    const [row] = await this.db.query<ClinicService>(
      `update public.clinic_services set
         name = coalesce($2, name), description = coalesce($3, description),
         sort_order = coalesce($4, sort_order), is_active = coalesce($5, is_active)
       where id = $1 returning ${SERVICE_COLUMNS}`,
      [id, dto.name, dto.description, dto.sortOrder, dto.isActive],
    );
    return row;
  }
}
