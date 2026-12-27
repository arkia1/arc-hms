// Prints a new private key for login tokens (GOTRUE_JWT_KEYS). Keep it secret.
import { generateKeyPairSync, randomUUID } from 'node:crypto';
const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const jwk = privateKey.export({ format: 'jwk' });
console.log(
  JSON.stringify([
    { ...jwk, kid: randomUUID(), alg: 'ES256', use: 'sig', key_ops: ['sign', 'verify'] },
  ]),
);
