import type { Dashboard } from '@cms/shared';
import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AppointmentsModule } from '../appointments/appointments.module.js';
import { AppointmentsService } from '../appointments/appointments.service.js';
import { type CurrentUser, StaffOnly, User } from '../auth/current-user.js';
import { ClinicModule } from '../clinic/clinic.module.js';
import { ClinicRepository } from '../clinic/clinic.repository.js';
import { dayRange, localDate } from '../common/clinic-time.js';
import { Clock } from '../common/clock.js';
import { InquiriesModule, InquiriesService } from '../inquiries/inquiries.module.js';

const PREVIEW = 5;

@Injectable()
export class DashboardService {
  constructor(
    private readonly appointments: AppointmentsService,
    private readonly inquiries: InquiriesService,
    private readonly clinic: ClinicRepository,
    private readonly clock: Clock,
  ) {}

  async get(user: CurrentUser): Promise<Dashboard> {
    const { timezone } = await this.clinic.settings();
    const today = localDate(this.clock.now(), timezone);
    const { start, end } = dayRange(today, today, timezone);
    const [todays, pending, questions] = await Promise.all([
      this.appointments.listForStaff(user, { start, end }, 100),
      this.appointments.listForStaff(user, { status: 'pending' }, PREVIEW),
      this.inquiries.list(user, { status: 'open', page: 1, pageSize: PREVIEW }),
    ]);
    return {
      // Rejected and cancelled bookings are not part of today's work.
      today: todays.items.filter((a) => a.status !== 'rejected' && a.status !== 'cancelled'),
      pending: pending.items,
      pendingCount: pending.total,
      openInquiries: questions.items,
      openInquiryCount: questions.total,
    };
  }
}

@ApiTags('Dashboard')
@ApiBearerAuth()
@StaffOnly()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  /** Today's bookings, bookings waiting for confirmation and new questions. */
  @Get()
  get(@User() user: CurrentUser): Promise<Dashboard> {
    return this.dashboard.get(user);
  }
}

@Module({
  imports: [AppointmentsModule, InquiriesModule, ClinicModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
