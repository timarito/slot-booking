import { describe, expect, it } from 'vitest';
import { safeRedirectTarget } from './redirect-target';

const ORIGIN = 'https://app.example';

describe('safeRedirectTarget', () => {
  it.each([
    ['/bookings', '/bookings'],
    ['/resources/42?date=2026-12-01', '/resources/42?date=2026-12-01'],
    ['/resources#today', '/resources#today'],
    // Тот же origin, записанный полностью, — свой сайт.
    [`${ORIGIN}/bookings`, '/bookings'],
  ])('keeps an in-app path %s', (input, expected) => {
    expect(safeRedirectTarget(input, ORIGIN)).toBe(expected);
  });

  it.each([
    ['https://evil.example'],
    // Протокол-относительный URL: начинается с «/», но ведёт на другой хост.
    ['//evil.example/login'],
    // Браузер считает обратный слеш прямым — тот же протокол-относительный URL.
    ['/\\evil.example'],
    ['javascript:alert(1)'],
    ['http://app.example/bookings'],
  ])('falls back to / for a foreign target %s', (input) => {
    expect(safeRedirectTarget(input, ORIGIN)).toBe('/');
  });

  it.each([[null], ['']])('falls back to / when redirectTo is %j', (input) => {
    expect(safeRedirectTarget(input, ORIGIN)).toBe('/');
  });
});
