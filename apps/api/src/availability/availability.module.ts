import type { FreeSlot } from '@cms/shared';
import { Controller, Get, Injectable, Module, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { bookingWindow } from '../appointments/booking-rules.js';
import { Public } from '../auth/current-user.js';
import { ClinicModule } from '../clinic/clinic.module.js';
import { ClinicRepository } from '../clinic/clinic.repository.js';
import { dayRange } from '../common/clinic-time.js';
import { Clock } from '../common/clock.js';
import { DatabaseService } from '../database/database.service.js';
import { DateRangeDto } from '../slots/slots.dto.js';
import { assertDateRange } from '../slots/slots.service.js';

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly db: DatabaseService,
    private readonly clinic: ClinicRepository,
    private readonly clock: Clock,
  ) {}

  /** Only free slots that a client could book right now. */
  async list(range: DateRangeDto): Promise<FreeSlot[]> {
    assertDateRange(range);
    const settings = await this.clinic.settings();
    const days = dayRange(range.from, range.to, settings.timezone);
    const window = bookingWindow(this.clock.now(), settings);
    const rows = await this.db.query<{ id: string; starts_at: Date; ends_at: Date }>(
      `select s.id, s.starts_at, s.ends_at
         from public.availability_slots s
        where s.starts_at >= $1 and s.starts_at < $2
          and s.starts_at >= $3 and s.starts_at <= $4
          and not s.is_blocked
          and not exists (select 1 from public.appointments a
                           where a.slot_id = s.id and a.status in ('pending', 'confirmed'))
        order by s.starts_at`,
      [days.start, days.end, window.earliest, window.latest],
    );
    return rows.map((row) => ({
      id: row.id,
      startsAt: row.starts_at.toISOString(),
      endsAt: row.ends_at.toISOString(),
    }));
  }
}

@ApiTags('Availability')
@Controller('availability')
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  @Public()
  @Get()
  list(@Query() range: DateRangeDto): Promise<FreeSlot[]> {
    return this.availability.list(range);
  }
}

@Module({
  imports: [ClinicModule],
  controllers: [AvailabilityController],
  providers: [AvailabilityService],
})
export class AvailabilityModule {}
