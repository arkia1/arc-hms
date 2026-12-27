import { type GenerateSlotsResult, MAX_GENERATE_DAYS, type Slot, SLOT_MINUTES } from '@cms/shared';
import { Injectable } from '@nestjs/common';
import { ClinicRepository } from '../clinic/clinic.repository.js';
import { AppError } from '../common/app-error.js';
import { dayRange } from '../common/clinic-time.js';
import { Clock } from '../common/clock.js';
import { DatabaseService } from '../database/database.service.js';
import { isPgError, PG } from '../database/pg-errors.js';
import { generateSlots } from './slot-generator.js';
import type { CreateSlotDto, DateRangeDto } from './slots.dto.js';
import { SlotsRepository } from './slots.repository.js';

const DAY_MS = 86_400_000;

/** Checks the order and length of a date range. */
export function assertDateRange({ from, to }: DateRangeDto): void {
  const days = (Date.parse(to) - Date.parse(from)) / DAY_MS + 1;
  if (days < 1 || days > MAX_GENERATE_DAYS) {
    throw new AppError('VALIDATION_FAILED', undefined, [
      {
        field: 'to',
        message:
          days < 1 ? 'to must not be before from' : `Choose at most ${MAX_GENERATE_DAYS} days`,
      },
    ]);
  }
}

@Injectable()
export class SlotsService {
  constructor(
    private readonly repository: SlotsRepository,
    private readonly clinic: ClinicRepository,
    private readonly db: DatabaseService,
    private readonly clock: Clock,
  ) {}

  async list(range: DateRangeDto): Promise<Slot[]> {
    assertDateRange(range);
    const { timezone } = await this.clinic.settings();
    const { start, end } = dayRange(range.from, range.to, timezone);
    return this.repository.list(start, end);
  }

  async create(dto: CreateSlotDto): Promise<Slot> {
    const startsAt = new Date(dto.startsAt);
    if (startsAt <= this.clock.now()) {
      throw new AppError('VALIDATION_FAILED', undefined, [
        { field: 'startsAt', message: 'Choose a time in the future' },
      ]);
    }
    const endsAt = new Date(startsAt.getTime() + SLOT_MINUTES * 60_000);
    try {
      const id = await this.repository.create({ startsAt, endsAt });
      return (await this.repository.find(id))!;
    } catch (error) {
      if (isPgError(error, PG.exclusionViolation)) throw new AppError('SLOT_OVERLAP');
      throw error;
    }
  }

  async generate(range: DateRangeDto): Promise<GenerateSlotsResult> {
    assertDateRange(range);
    const [settings, openingHours] = await Promise.all([
      this.clinic.settings(),
      this.clinic.openingHours(),
    ]);
    const slots = generateSlots(
      range.from,
      range.to,
      openingHours,
      settings.timezone,
      this.clock.now(),
    );
    const created = await this.repository.createMany(slots);
    return { created, skipped: slots.length - created };
  }

  /** Unblocking is always fine; blocking is refused while somebody holds the slot. */
  setBlocked(id: string, isBlocked: boolean): Promise<Slot> {
    return this.db.transaction(async (tx) => {
      if (!(await this.repository.lock(id, tx))) throw new AppError('NOT_FOUND');
      const slot = (await this.repository.find(id, tx))!;
      if (isBlocked && slot.booking) throw new AppError('SLOT_HAS_BOOKINGS');
      await this.repository.setBlocked(id, isBlocked, tx);
      return { ...slot, isBlocked };
    });
  }

  /** A slot that was ever booked is kept, because the booking history points to it. */
  async delete(id: string): Promise<void> {
    try {
      if (!(await this.repository.delete(id))) throw new AppError('NOT_FOUND');
    } catch (error) {
      if (isPgError(error, PG.foreignKeyViolation)) {
        throw new AppError(
          'SLOT_HAS_BOOKINGS',
          'This slot has bookings in its history. Block it instead.',
        );
      }
      throw error;
    }
  }
}
