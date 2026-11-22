import { HttpResponse, delay, http } from 'msw';
import type { ProblemDetails, Schemas } from '../api/client';

// Общие данные и хендлеры «бэкенда» для тестов сессии.

export const API_URL = 'http://api.test';
export const FRESH_TOKEN = 'fresh-token';
export const EXPIRED_TOKEN = 'expired-token';

export const user: Schemas['UserDto'] = {
  id: '0193f0a0-0000-7000-8000-000000000001',
  email: 'bob@example.com',
  name: 'Bob',
  role: 'member',
  createdAt: '2026-11-19T10:00:00.000Z',
};

export function problem(status: number, code: string): Response {
  return HttpResponse.json(
    {
      type: `/problems/${code}`,
      title: code,
      status,
      code,
      instance: '/',
    } satisfies ProblemDetails,
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

/** POST /auth/refresh, который выдаёт FRESH_TOKEN и считает вызовы и пиковую параллельность. */
export function refreshHandler(
  respond: () => Response = () => HttpResponse.json({ accessToken: FRESH_TOKEN, user }),
) {
  const stats = { calls: 0, inFlight: 0, maxInFlight: 0 };
  const handler = http.post(`${API_URL}/auth/refresh`, async () => {
    stats.calls += 1;
    stats.inFlight += 1;
    stats.maxInFlight = Math.max(stats.maxInFlight, stats.inFlight);
    // Задержка делает запросы действительно перекрывающимися во времени.
    await delay(20);
    stats.inFlight -= 1;
    return respond();
  });
  return { handler, stats };
}

/** GET /me: 200 только с FRESH_TOKEN, иначе 401 — как JwtAuthGuard на бэкенде. */
export function meHandler() {
  const stats = { calls: 0 };
  const handler = http.get(`${API_URL}/me`, ({ request }) => {
    stats.calls += 1;
    return request.headers.get('Authorization') === `Bearer ${FRESH_TOKEN}`
      ? HttpResponse.json(user)
      : problem(401, 'unauthorized');
  });
  return { handler, stats };
}
