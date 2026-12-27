import {
  APPOINTMENT_STATUSES,
  type AppointmentStatus,
  NOTE_MAX_LENGTH,
  REASON_MAX_LENGTH,
} from '@cms/shared';
import { IsIn, IsISO8601, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { PageQuery } from '../common/pagination.js';
import { Trim } from '../common/transforms.js';

export class CreateAppointmentDto {
  @IsUUID() slotId: string;
  @IsUUID() serviceId: string;
  /** Short practical note. Must not contain medical details. */
  @IsOptional() @Trim() @IsString() @MaxLength(NOTE_MAX_LENGTH) note?: string;
}

export class ChangeStatusDto {
  @IsIn(APPOINTMENT_STATUSES) status: AppointmentStatus;
  /** Required when staff reject or cancel. */
  @IsOptional() @Trim() @IsString() @MaxLength(REASON_MAX_LENGTH) reason?: string;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class ListAppointmentsQuery extends PageQuery {
  @IsOptional() @IsIn(APPOINTMENT_STATUSES) status?: AppointmentStatus;
  /** First day, in the clinic's time zone. */
  @IsOptional() @Matches(DATE) @IsISO8601({ strict: true }) from?: string;
  /** Last day, in the clinic's time zone. */
  @IsOptional() @Matches(DATE) @IsISO8601({ strict: true }) to?: string;
  /** Staff only: part of the client's name or email. */
  @IsOptional() @Trim() @IsString() @MaxLength(100) search?: string;
}
