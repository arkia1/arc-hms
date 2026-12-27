import type { AppointmentStatus, Slot } from '@cms/shared';
import { Injectable } from '@nestjs/common';
import { type Db, DatabaseService } from '../database/database.service.js';
import type { SlotTimes } from './slot-generator.js';

interface SlotRow {
  id: string;
  starts_at: Date;
  ends_at: Date;
  is_blocked: boolean;
  appointment_id: string | null;
  client_name: string | null;
  status: AppointmentStatus | null;
}

const SELECT_SLOT = `
  select s.id, s.starts_at, s.ends_at, s.is_blocked,
         a.id as appointment_id, a.status, p.full_name as client_name
    from public.availability_slots s
    left join public.appointments a on a.slot_id = s.id and a.status in ('pending', 'confirmed')
    left join public.profiles p on p.id = a.client_id`;

const toSlot = (row: SlotRow): Slot => ({
  id: row.id,
  startsAt: row.starts_at.toISOString(),
  endsAt: row.ends_at.toISOString(),
  isBlocked: row.is_blocked,
  booking: row.appointment_id
    ? { appointmentId: row.appointment_id, clientName: row.client_name!, status: row.status! }
    : null,
});

@Injectable()
export class SlotsRepository {
  constructor(private readonly db: DatabaseService) {}

  async list(start: Date, end: Date): Promise<Slot[]> {
    const rows = await this.db.query<SlotRow>(
      `${SELECT_SLOT} where s.starts_at >= $1 and s.starts_at < $2 order by s.starts_at`,
      [start, end],
    );
    return rows.map(toSlot);
  }

  async find(id: string, db: Db = this.db): Promise<Slot | undefined> {
    const [row] = await db.query<SlotRow>(`${SELECT_SLOT} where s.id = $1`, [id]);
    return row && toSlot(row);
  }

  async create({ startsAt, endsAt }: SlotTimes): Promise<string> {
    const [row] = await this.db.query<{ id: string }>(
      'insert into public.availability_slots (starts_at, ends_at) values ($1, $2) returning id',
      [startsAt, endsAt],
    );
    return row!.id;
  }

  /** Saves the slots that fit. Times that overlap an existing slot are skipped by the database. */
  async createMany(slots: SlotTimes[]): Promise<number> {
    const rows = await this.db.query<{ id: string }>(
      `insert into public.availability_slots (starts_at, ends_at)
       select * from unnest($1::timestamptz[], $2::timestamptz[])
       on conflict do nothing returning id`,
      [slots.map((s) => s.startsAt), slots.map((s) => s.endsAt)],
    );
    return rows.length;
  }

  /** Locks the slot, so nobody can book it while it is being changed. */
  async lock(id: string, tx: Db): Promise<boolean> {
    const rows = await tx.query(
      'select id from public.availability_slots where id = $1 for update',
      [id],
    );
    return rows.length > 0;
  }

  async setBlocked(id: string, isBlocked: boolean, tx: Db): Promise<void> {
    await tx.query('update public.availability_slots set is_blocked = $2 where id = $1', [
      id,
      isBlocked,
    ]);
  }

  async delete(id: string): Promise<boolean> {
    const rows = await this.db.query(
      'delete from public.availability_slots where id = $1 returning id',
      [id],
    );
    return rows.length > 0;
  }
}
