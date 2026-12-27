import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Trim } from '../common/transforms.js';

export class UpdateClinicDto {
  @IsOptional() @Trim() @IsString() @Length(1, 120) name?: string;
  @IsOptional() @Trim() @IsString() @MaxLength(200) tagline?: string;
  @IsOptional() @Trim() @IsString() @MaxLength(2000) description?: string;
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(30)
  @Matches(/^[+()\d\s-]*$/, { message: 'phone may only contain digits, spaces and + ( ) -' })
  phone?: string;
  /** An empty string removes the address. */
  @ValidateIf((o: UpdateClinicDto) => o.email !== undefined && o.email !== '')
  @Trim()
  @IsEmail()
  @MaxLength(254)
  email?: string;
  @IsOptional() @Trim() @IsString() @MaxLength(300) address?: string;
  @IsOptional() @IsInt() @Min(0) @Max(168) minLeadHours?: number;
  @IsOptional() @IsInt() @Min(1) @Max(365) maxAdvanceDays?: number;
  @IsOptional() @IsInt() @Min(1) @Max(20) maxActiveBookings?: number;
  @IsOptional() @IsInt() @Min(0) @Max(168) cancelWindowHours?: number;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export class OpeningHoursDto {
  /** 0 = Sunday ... 6 = Saturday */
  @IsInt() @Min(0) @Max(6) weekday: number;
  @IsBoolean() isClosed: boolean;
  @ValidateIf((o: OpeningHoursDto) => !o.isClosed)
  @Matches(TIME, { message: 'opensAt must be a time like 09:00' })
  opensAt: string | null;
  @ValidateIf((o: OpeningHoursDto) => !o.isClosed)
  @Matches(TIME, { message: 'closesAt must be a time like 17:00' })
  closesAt: string | null;
}

export class UpdateOpeningHoursDto {
  /** All seven weekdays. */
  @IsArray()
  @ArrayMinSize(7)
  @ArrayMaxSize(7)
  @ArrayUnique((day: OpeningHoursDto) => day?.weekday)
  @ValidateNested({ each: true })
  @Type(() => OpeningHoursDto)
  days: OpeningHoursDto[];
}

export class CreateServiceDto {
  @Trim() @IsString() @Length(1, 120) name: string;
  @IsOptional() @Trim() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsInt() @Min(0) @Max(1000) sortOrder?: number;
}

export class UpdateServiceDto {
  @IsOptional() @Trim() @IsString() @Length(1, 120) name?: string;
  @IsOptional() @Trim() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsInt() @Min(0) @Max(1000) sortOrder?: number;
  /** Inactive services stay in old bookings but can no longer be booked. */
  @IsOptional() @IsBoolean() isActive?: boolean;
}
