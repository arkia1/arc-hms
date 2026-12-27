import type { Clinic, ClinicService as Service } from '@cms/shared';
import { Body, Controller, Get, Module, Patch, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AdminOnly, Public } from '../auth/current-user.js';
import { UuidParam } from '../common/validation.js';
import {
  CreateServiceDto,
  UpdateClinicDto,
  UpdateOpeningHoursDto,
  UpdateServiceDto,
} from './clinic.dto.js';
import { ClinicRepository } from './clinic.repository.js';
import { ClinicService } from './clinic.service.js';

@ApiTags('Clinic')
@Controller('clinic')
export class ClinicController {
  constructor(private readonly clinic: ClinicService) {}

  /** Clinic information, opening hours and booking rules. */
  @Public()
  @Get()
  get(): Promise<Clinic> {
    return this.clinic.get();
  }

  @ApiBearerAuth()
  @AdminOnly()
  @Patch()
  update(@Body() dto: UpdateClinicDto): Promise<Clinic> {
    return this.clinic.update(dto);
  }

  @ApiBearerAuth()
  @AdminOnly()
  @Put('opening-hours')
  updateOpeningHours(@Body() dto: UpdateOpeningHoursDto): Promise<Clinic> {
    return this.clinic.updateOpeningHours(dto);
  }
}

@ApiTags('Services')
@Controller('services')
export class ServicesController {
  constructor(private readonly clinic: ClinicService) {}

  /** Services that can be booked. */
  @Public()
  @Get()
  list(): Promise<Service[]> {
    return this.clinic.services(true);
  }

  /** All services, including inactive ones. */
  @ApiBearerAuth()
  @AdminOnly()
  @Get('manage')
  listAll(): Promise<Service[]> {
    return this.clinic.services(false);
  }

  @ApiBearerAuth()
  @AdminOnly()
  @Post()
  create(@Body() dto: CreateServiceDto): Promise<Service> {
    return this.clinic.createService(dto);
  }

  @ApiBearerAuth()
  @AdminOnly()
  @Patch(':id')
  update(@UuidParam() id: string, @Body() dto: UpdateServiceDto): Promise<Service> {
    return this.clinic.updateService(id, dto);
  }
}

@Module({
  controllers: [ClinicController, ServicesController],
  providers: [ClinicRepository, ClinicService],
  exports: [ClinicRepository],
})
export class ClinicModule {}
