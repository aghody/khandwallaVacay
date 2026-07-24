import { randomBytes } from 'crypto';

// URL-safe, unguessable token (~26 chars of base32).
export function newToken(): string {
  return randomBytes(16).toString('base64url');
}
