import { describe, expect, it } from 'vitest';
import { ApiError } from './api/client';
import { shouldRetry } from './query-client';

describe('shouldRetry', () => {
  it.each([400, 401, 403, 404, 409, 422])('does not retry client error %i', (status) => {
    expect(shouldRetry(0, new ApiError(status, undefined))).toBe(false);
  });

  it('retries server errors up to 3 times', () => {
    const error = new ApiError(503, undefined);

    expect(shouldRetry(0, error)).toBe(true);
    expect(shouldRetry(2, error)).toBe(true);
    expect(shouldRetry(3, error)).toBe(false);
  });

  it('retries network errors', () => {
    // Так fetch сообщает о недоступном сервере или заблокированном CORS.
    expect(shouldRetry(0, new TypeError('Failed to fetch'))).toBe(true);
  });
});
