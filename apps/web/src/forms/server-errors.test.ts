import type { UseFormSetError } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, type ProblemDetails } from '../api';
import { FORM_ERROR, setServerErrors } from './server-errors';

interface Values {
  email: string;
  password: string;
}

const fields = ['email', 'password'] as const;

function apiError(status: number, code: string, extra: Partial<ProblemDetails> = {}): ApiError {
  return new ApiError(status, {
    type: `/problems/${code}`,
    title: code,
    status,
    code,
    instance: '/auth/register',
    ...extra,
  });
}

function apply(error: unknown, codes?: Parameters<typeof setServerErrors<Values>>[2]['codes']) {
  const setError = vi.fn<UseFormSetError<Values>>();
  setServerErrors(error, setError, { fields, codes });
  return setError.mock.calls.map(([name, { message }]) => [name, message]);
}

describe('setServerErrors', () => {
  it('puts validation errors on their fields, keeping the first one per field', () => {
    const error = apiError(400, 'validation-error', {
      errors: [
        { field: 'email', message: 'email must be an email' },
        { field: 'email', message: 'email must be shorter than or equal to 254 characters' },
        { field: 'password', message: 'password must be longer than or equal to 8 characters' },
      ],
    });

    expect(apply(error)).toEqual([
      ['email', 'email must be an email'],
      ['password', 'password must be longer than or equal to 8 characters'],
    ]);
  });

  it('shows validation errors for unknown fields as a form error', () => {
    const error = apiError(400, 'validation-error', {
      errors: [{ field: 'role', message: 'property role should not exist' }],
    });

    expect(apply(error)).toEqual([[FORM_ERROR, 'property role should not exist']]);
  });

  it('maps a known code to a field', () => {
    const error = apiError(409, 'email-taken');

    expect(apply(error, { 'email-taken': { field: 'email', message: 'Taken' } })).toEqual([
      ['email', 'Taken'],
    ]);
  });

  it('maps a known code to a form error', () => {
    const error = apiError(401, 'invalid-credentials');

    expect(apply(error, { 'invalid-credentials': { message: 'Invalid' } })).toEqual([
      [FORM_ERROR, 'Invalid'],
    ]);
  });

  it('falls back to a generic form error for an unknown code', () => {
    expect(apply(apiError(500, 'internal-error'))).toEqual([
      [FORM_ERROR, 'Something went wrong. Please try again.'],
    ]);
  });

  it('reports a network failure', () => {
    expect(apply(new TypeError('Failed to fetch'))).toEqual([
      [FORM_ERROR, 'Could not reach the server. Check your connection and try again.'],
    ]);
  });
});
