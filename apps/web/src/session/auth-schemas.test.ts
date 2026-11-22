import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from './auth-schemas';

// Границы — те же, что в DTO бэкенда (register.dto.spec.ts).
const valid = { email: 'bob@example.com', password: 'password1', name: 'Bob' };

function invalidFields(result: { error?: { issues: { path: PropertyKey[] }[] } }): PropertyKey[] {
  return result.error?.issues.map((issue) => issue.path[0] ?? '') ?? [];
}

describe('registerSchema', () => {
  it('trims the email and the name but keeps the password as typed', () => {
    const result = registerSchema.parse({
      email: '  bob@example.com ',
      password: ' password1 ',
      name: '  Bob ',
    });

    expect(result).toEqual({ email: 'bob@example.com', password: ' password1 ', name: 'Bob' });
  });

  it.each([
    ['email', { email: 'not-an-email' }],
    ['email', { email: `${'a'.repeat(250)}@b.io` }],
    ['password', { password: 'short12' }],
    ['password', { password: 'a'.repeat(129) }],
    ['name', { name: '   ' }],
    ['name', { name: 'a'.repeat(101) }],
  ])('rejects an invalid %s: %j', (field, override) => {
    expect(invalidFields(registerSchema.safeParse({ ...valid, ...override }))).toEqual([field]);
  });

  it('reports a single error for an empty email', () => {
    const result = registerSchema.safeParse({ ...valid, email: '' });

    expect(result.error?.issues.map((issue) => issue.message)).toEqual(['Enter your email']);
  });
});

describe('loginSchema', () => {
  // Мягче регистрации, как LoginDto: старые короткие пароли и любой формат email проходят.
  it('accepts a short password and an email without a valid format', () => {
    expect(loginSchema.safeParse({ email: 'bob', password: '1' }).success).toBe(true);
  });

  it('requires both fields', () => {
    expect(invalidFields(loginSchema.safeParse({ email: ' ', password: '' }))).toEqual([
      'email',
      'password',
    ]);
  });
});
