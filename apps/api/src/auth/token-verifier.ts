import { Inject, Injectable } from '@nestjs/common';
import { createRemoteJWKSet, errors, type JWTVerifyGetKey, jwtVerify } from 'jose';
import { AppError } from '../common/app-error.js';
import { ENV, type Env } from '../config/env.js';

export const TOKEN_KEYS = Symbol('TOKEN_KEYS');

export const tokenKeysProvider = {
  provide: TOKEN_KEYS,
  inject: [ENV],
  useFactory: (env: Env): JWTVerifyGetKey => createRemoteJWKSet(new URL(env.AUTH_JWKS_URL)),
};

/** Accepts only tokens signed by our own Supabase Auth. Returns the user id. */
@Injectable()
export class TokenVerifier {
  constructor(
    @Inject(TOKEN_KEYS) private readonly keys: JWTVerifyGetKey,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async verify(token: string): Promise<string> {
    try {
      const { payload } = await jwtVerify(token, this.keys, {
        issuer: this.env.AUTH_ISSUER,
        audience: 'authenticated',
        algorithms: ['ES256', 'RS256', 'EdDSA'],
        requiredClaims: ['sub', 'exp'],
      });
      return payload.sub!;
    } catch (error) {
      // A bad token is the caller's problem; unreachable keys are ours.
      const badToken = error instanceof errors.JOSEError && !(error instanceof errors.JWKSTimeout);
      throw new AppError(badToken ? 'UNAUTHENTICATED' : 'AUTH_UNAVAILABLE');
    }
  }
}
