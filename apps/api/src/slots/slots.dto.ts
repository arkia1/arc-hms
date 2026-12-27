import { IsBoolean, IsISO8601, Matches } from 'class-validator';

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Two calendar days in the clinic's time zone, both included. */
export class DateRangeDto {
  /** @example 2027-01-04 */
  @Matches(DATE, { message: 'from must be a date like 2027-01-04' })
  @IsISO8601({ strict: true })
  from: string;

  /** @example 2027-01-08 */
  @Matches(DATE, { message: 'to must be a date like 2027-01-08' })
  @IsISO8601({ strict: true })
  to: string;
}

export class CreateSlotDto {
  /** Start time with an offset; the slot is always 30 minutes long. */
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/, { message: 'startsAt must include a time zone offset or Z' })
  startsAt: string;
}

export class UpdateSlotDto {
  @IsBoolean()
  isBlocked: boolean;
}
