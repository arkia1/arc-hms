import type { Clinic, ClinicService as Service } from '@cms/shared';
import { Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import { isPgError, PG } from '../database/pg-errors.js';
import type {
  CreateServiceDto,
  UpdateClinicDto,
  UpdateOpeningHoursDto,
  UpdateServiceDto,
} from './clinic.dto.js';
import { ClinicRepository } from './clinic.repository.js';

@Injectable()
export class ClinicService {
  constructor(private readonly repository: ClinicRepository) {}

  async get(): Promise<Clinic> {
    const [settings, openingHours] = await Promise.all([
      this.repository.settings(),
      this.repository.openingHours(),
    ]);
    return { ...settings, openingHours };
  }

  async update(dto: UpdateClinicDto): Promise<Clinic> {
    await this.repository.updateSettings(dto);
    return this.get();
  }

  /** Changes future slot generation only. Slots that already exist stay as they are. */
  async updateOpeningHours({ days }: UpdateOpeningHoursDto): Promise<Clinic> {
    const fields = days.flatMap((day, index) =>
      !day.isClosed && day.opensAt! >= day.closesAt!
        ? [{ field: `days.${index}.closesAt`, message: 'closesAt must be later than opensAt' }]
        : [],
    );
    if (fields.length > 0) throw new AppError('VALIDATION_FAILED', undefined, fields);
    await this.repository.replaceOpeningHours(days);
    return this.get();
  }

  services(onlyActive: boolean): Promise<Service[]> {
    return this.repository.services(onlyActive);
  }

  createService(dto: CreateServiceDto): Promise<Service> {
    return this.withUniqueName(() =>
      this.repository.createService(dto.name, dto.description ?? '', dto.sortOrder),
    );
  }

  async updateService(id: string, dto: UpdateServiceDto): Promise<Service> {
    const service = await this.withUniqueName(() => this.repository.updateService(id, dto));
    if (!service) throw new AppError('NOT_FOUND');
    return service;
  }

  private async withUniqueName<T>(save: () => Promise<T>): Promise<T> {
    try {
      return await save();
    } catch (error) {
      if (isPgError(error, PG.uniqueViolation, 'clinic_services_name_key')) {
        throw new AppError('SERVICE_NAME_TAKEN');
      }
      throw error;
    }
  }
}
