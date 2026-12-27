import type { GenerateSlotsResult, Slot } from '@cms/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Module,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StaffOnly } from '../auth/current-user.js';
import { ClinicModule } from '../clinic/clinic.module.js';
import { UuidParam } from '../common/validation.js';
import { CreateSlotDto, DateRangeDto, UpdateSlotDto } from './slots.dto.js';
import { SlotsRepository } from './slots.repository.js';
import { SlotsService } from './slots.service.js';

@ApiTags('Time slots')
@ApiBearerAuth()
@StaffOnly()
@Controller('slots')
export class SlotsController {
  constructor(private readonly slots: SlotsService) {}

  @Get()
  list(@Query() range: DateRangeDto): Promise<Slot[]> {
    return this.slots.list(range);
  }

  @Post()
  create(@Body() dto: CreateSlotDto): Promise<Slot> {
    return this.slots.create(dto);
  }

  /** Creates slots from the opening hours and skips times that already have one. */
  @Post('generate')
  generate(@Body() range: DateRangeDto): Promise<GenerateSlotsResult> {
    return this.slots.generate(range);
  }

  @Patch(':id')
  update(@UuidParam() id: string, @Body() dto: UpdateSlotDto): Promise<Slot> {
    return this.slots.setBlocked(id, dto.isBlocked);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@UuidParam() id: string): Promise<void> {
    return this.slots.delete(id);
  }
}

@Module({
  imports: [ClinicModule],
  controllers: [SlotsController],
  providers: [SlotsRepository, SlotsService],
})
export class SlotsModule {}
