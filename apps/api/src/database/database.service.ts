import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import pg from 'pg';
import { ENV, type Env } from '../config/env.js';

/** Anything that can run SQL: the pool, or one open transaction. */
export interface Db {
  query<Row extends object>(sql: string, params?: unknown[]): Promise<Row[]>;
}

@Injectable()
export class DatabaseService implements Db, OnApplicationShutdown {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool: pg.Pool;

  constructor(@Inject(ENV) env: Env) {
    this.pool = new pg.Pool({
      connectionString: env.DATABASE_URL,
      max: env.DATABASE_POOL_SIZE,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      statement_timeout: 10_000,
    });
    // Without this handler a dropped idle connection would stop the whole process.
    this.pool.on('error', () => this.logger.warn('An idle database connection was lost'));
  }

  async query<Row extends object>(sql: string, params: unknown[] = []): Promise<Row[]> {
    return (await this.pool.query<Row & pg.QueryResultRow>(sql, params)).rows;
  }

  /** Runs the work in one transaction: everything is saved, or nothing is. */
  async transaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    let broken: Error | undefined;
    try {
      await client.query('begin');
      const result = await work({
        query: async <Row extends object>(sql: string, params: unknown[] = []) =>
          (await client.query<Row & pg.QueryResultRow>(sql, params)).rows,
      });
      await client.query('commit');
      return result;
    } catch (error) {
      await client.query('rollback').catch((e: Error) => (broken = e));
      throw error;
    } finally {
      client.release(broken);
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
