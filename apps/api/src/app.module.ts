import { type DynamicModule, Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { AnnouncementsModule } from './announcements/announcements.module.js';
import { AppointmentsModule } from './appointments/appointments.module.js';
import { AuthModule } from './auth/auth.module.js';
import { AvailabilityModule } from './availability/availability.module.js';
import { ClinicModule } from './clinic/clinic.module.js';
import { ClockModule } from './common/clock.js';
import { loggingOptions } from './common/logging.js';
import { rateLimitOptions } from './common/rate-limit.js';
import { ConfigModule } from './config/config.module.js';
import type { Env } from './config/env.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.controller.js';
import { InquiriesModule } from './inquiries/inquiries.module.js';
import { MeModule } from './me/me.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { SlotsModule } from './slots/slots.module.js';
import { UsersModule } from './users/users.module.js';

@Module({})
export class AppModule {
  static forRoot(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot(env),
        LoggerModule.forRoot(loggingOptions(env)),
        ThrottlerModule.forRoot(rateLimitOptions(env)),
        DatabaseModule,
        ClockModule,
        AuthModule,
        HealthModule,
        MeModule,
        ClinicModule,
        SlotsModule,
        AvailabilityModule,
        AppointmentsModule,
        AnnouncementsModule,
        InquiriesModule,
        UsersModule,
        DashboardModule,
        NotificationsModule,
      ],
    };
  }
}
