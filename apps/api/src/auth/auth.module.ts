import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthGuard, RolesGuard } from './auth.guard.js';
import { TokenVerifier, tokenKeysProvider } from './token-verifier.js';

@Module({
  providers: [
    tokenKeysProvider,
    TokenVerifier,
    // The order matters: rate limit, then token, then role.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AuthModule {}
