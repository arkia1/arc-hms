import type { Health } from '@cms/shared';
import { Controller, Get, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/current-user.js';
import { DatabaseService } from '../database/database.service.js';

@ApiTags('Health')
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly db: DatabaseService) {}

  /** Checks that the API runs and can reach the database (503 if not). */
  @Public()
  @Get()
  async check(): Promise<Health> {
    await this.db.query('select 1');
    return { status: 'ok', database: 'ok' };
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}
