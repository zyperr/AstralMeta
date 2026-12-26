import { describe, expect, it } from 'vitest';
import { normalizeEmail } from './normalize-email.js';

describe('normalizeEmail', () => {
  it('iguala Admin@X y admin@x quitando espacios externos y mayúsculas', () => {
    expect(normalizeEmail('  Admin@X ')).toBe('admin@x');
    expect(normalizeEmail('Admin@X')).toBe(normalizeEmail('admin@x'));
  });
});
