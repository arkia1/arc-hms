import type { Appointment, AppointmentDetail, Page } from '@cms/shared';
import { Body, Controller, Get, Module, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { type CurrentUser, Roles, User } from '../auth/current-user.js';
import { ClinicModule } from '../clinic/clinic.module.js';
import { UuidParam } from '../common/validation.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import {
  ChangeStatusDto,
  CreateAppointmentDto,
  ListAppointmentsQuery,
} from './appointments.dto.js';
import { AppointmentsRepository } from './appointments.repository.js';
import { AppointmentsService } from './appointments.service.js';

@ApiTags('Appointments')
@ApiBearerAuth()
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  /** Books a free slot. The booking stays pending until staff confirm it. */
  @Roles('client')
  @Post()
  create(@User() user: CurrentUser, @Body() dto: CreateAppointmentDto): Promise<Appointment> {
    return this.appointments.create(user, dto);
  }

  /** Clients see their own bookings, staff see all. */
  @Get()
  list(
    @User() user: CurrentUser,
    @Query() query: ListAppointmentsQuery,
  ): Promise<Page<Appointment>> {
    return this.appointments.list(user, query);
  }

  @Get(':id')
  get(@User() user: CurrentUser, @UuidParam() id: string): Promise<AppointmentDetail> {
    return this.appointments.get(user, id);
  }

  /** Clients can only cancel; staff follow the status diagram. */
  @Patch(':id/status')
  changeStatus(
    @User() user: CurrentUser,
    @UuidParam() id: string,
    @Body() dto: ChangeStatusDto,
  ): Promise<Appointment> {
    return this.appointments.changeStatus(user, id, dto);
  }
}

@Module({
  imports: [ClinicModule, NotificationsModule],
  controllers: [AppointmentsController],
  providers: [AppointmentsRepository, AppointmentsService],
  exports: [AppointmentsService],
})
export class AppointmentsModule {}
