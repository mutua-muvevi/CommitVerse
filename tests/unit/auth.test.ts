import { describe, expect, it } from 'vitest';
import { randomToken, safeEqual, seal, unseal } from '@/features/auth/crypto';
import { safeReturnTo } from '@/features/auth/redirects';

const SECRET = 'a'.repeat(40);

describe('session sealing', () => {
  it('round-trips a payload', () => {
    const payload = { token: 'ghu_example', login: 'octocat', expiresAt: 123 };
    expect(unseal(seal(payload, SECRET), SECRET)).toEqual(payload);
  });

  it('does not reveal the token in the sealed value', () => {
    expect(seal({ token: 'ghu_visible_secret' }, SECRET)).not.toContain('ghu_visible_secret');
  });

  it('rejects tampering, other secrets and garbage', () => {
    const sealed = seal({ token: 't' }, SECRET);
    const flipped = sealed.slice(0, -2) + (sealed.endsWith('A') ? 'BB' : 'AA');
    expect(unseal(flipped, SECRET)).toBeNull();
    expect(unseal(sealed, 'b'.repeat(40))).toBeNull();
    expect(unseal('v1.not-base64!!', SECRET)).toBeNull();
    expect(unseal(undefined, SECRET)).toBeNull();
  });

  it('uses a fresh IV each time', () => {
    expect(seal({ a: 1 }, SECRET)).not.toBe(seal({ a: 1 }, SECRET));
  });

  it('makes unguessable state values and compares them safely', () => {
    const a = randomToken();
    expect(a.length).toBeGreaterThanOrEqual(40);
    expect(safeEqual(a, a)).toBe(true);
    expect(safeEqual(a, randomToken())).toBe(false);
    expect(safeEqual('short', 'longer')).toBe(false);
  });
});

describe('post-login redirects', () => {
  it('only allows same-site paths', () => {
    expect(safeReturnTo('/me/daily')).toBe('/me/daily');
    expect(safeReturnTo('https://evil.example')).toBe('/me');
    expect(safeReturnTo('//evil.example')).toBe('/me');
    expect(safeReturnTo('/\\evil.example')).toBe('/me');
    expect(safeReturnTo(null)).toBe('/me');
  });
});
