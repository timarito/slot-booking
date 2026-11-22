import { HttpResponse, http } from 'msw';
import createClient from 'openapi-fetch';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiError, createApiClient, unwrap } from '../api/client';
import {
  API_URL,
  EXPIRED_TOKEN,
  FRESH_TOKEN,
  meHandler,
  problem,
  refreshHandler,
  user,
} from '../test/auth-fixtures';
import { server } from '../test/msw';
import { createAuthMiddleware } from './auth-middleware';
import { createSessionRefresher } from './refresh';
import { clearAccessToken, getAccessToken, setAccessToken } from './token';

// Клиент собран так же, как в api/index.ts, но заново в каждом тесте: состояние refresher'а
// (промис в полёте) не переходит между тестами.
function setup() {
  const client = createApiClient({ baseUrl: API_URL });
  client.use(createAuthMiddleware(createSessionRefresher(createApiClient({ baseUrl: API_URL }))));
  return client;
}

afterEach(() => {
  clearAccessToken();
});

describe('auth middleware', () => {
  it('sends the access token as a Bearer header', async () => {
    const me = meHandler();
    server.use(me.handler);
    setAccessToken(FRESH_TOKEN);

    await expect(unwrap(setup().GET('/me'))).resolves.toEqual(user);
  });

  it('refreshes an expired token and retries the request once', async () => {
    const me = meHandler();
    const refresh = refreshHandler();
    server.use(me.handler, refresh.handler);
    setAccessToken(EXPIRED_TOKEN);

    await expect(unwrap(setup().GET('/me'))).resolves.toEqual(user);
    expect(refresh.stats.calls).toBe(1);
    expect(me.stats.calls).toBe(2);
    expect(getAccessToken()).toBe(FRESH_TOKEN);
  });

  it('makes exactly one refresh for parallel requests that got 401', async () => {
    const me = meHandler();
    const refresh = refreshHandler();
    server.use(me.handler, refresh.handler);
    setAccessToken(EXPIRED_TOKEN);
    const client = setup();

    const results = await Promise.all(Array.from({ length: 5 }, () => unwrap(client.GET('/me'))));

    expect(results).toEqual(Array.from({ length: 5 }, () => user));
    // Пять refresh с одной cookie — reuse detection на бэкенде отозвал бы всю сессию.
    expect(refresh.stats.calls).toBe(1);
  });

  it('retries with the current token without refreshing if it changed in flight', async () => {
    const refresh = refreshHandler();
    server.use(
      refresh.handler,
      http.get(`${API_URL}/me`, ({ request }) => {
        if (request.headers.get('Authorization') === `Bearer ${FRESH_TOKEN}`) {
          return HttpResponse.json(user);
        }
        // Пока запрос со старым токеном был в полёте, другой запрос уже обновил сессию.
        setAccessToken(FRESH_TOKEN);
        return problem(401, 'unauthorized');
      }),
    );
    setAccessToken(EXPIRED_TOKEN);

    await expect(unwrap(setup().GET('/me'))).resolves.toEqual(user);
    expect(refresh.stats.calls).toBe(0);
  });

  it('returns the 401 and clears the token when refresh fails', async () => {
    const me = meHandler();
    const refresh = refreshHandler(() => problem(401, 'refresh-token-invalid'));
    server.use(me.handler, refresh.handler);
    setAccessToken(EXPIRED_TOKEN);

    const error: unknown = await unwrap(setup().GET('/me')).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    // Без повтора после неудачного refresh: иначе цикл 401 → refresh → 401.
    expect(me.stats.calls).toBe(1);
    expect(getAccessToken()).toBeNull();
  });

  it('does not refresh on 401 from auth endpoints', async () => {
    const refresh = refreshHandler();
    let authorization: string | null = 'not called';
    server.use(
      refresh.handler,
      http.post(`${API_URL}/auth/login`, ({ request }) => {
        authorization = request.headers.get('Authorization');
        return problem(401, 'invalid-credentials');
      }),
    );
    setAccessToken(FRESH_TOKEN);

    const { response } = await setup().POST('/auth/login', {
      body: { email: user.email, password: 'wrong-password' },
    });

    // Неверный пароль — ответ по существу, а не истёкший токен.
    expect(response.status).toBe(401);
    expect(refresh.stats.calls).toBe(0);
    expect(authorization).toBeNull();
  });

  it('replays the request body on retry', async () => {
    // В API пока нет защищённых эндпоинтов с телом — описываем тестовый.
    interface EchoPaths {
      '/echo': {
        post: {
          requestBody: { content: { 'application/json': { text: string } } };
          responses: { 200: { content: { 'application/json': { text: string } } } };
        };
      };
    }
    const refresh = refreshHandler();
    server.use(
      refresh.handler,
      http.post(`${API_URL}/echo`, async ({ request }) =>
        request.headers.get('Authorization') === `Bearer ${FRESH_TOKEN}`
          ? HttpResponse.json(await request.json())
          : problem(401, 'unauthorized'),
      ),
    );
    setAccessToken(EXPIRED_TOKEN);
    const client = createClient<EchoPaths>({ baseUrl: API_URL });
    client.use(createAuthMiddleware(createSessionRefresher(createApiClient({ baseUrl: API_URL }))));

    // Без клона в onRequest тело первой попытки уже прочитано, и повтор ушёл бы пустым.
    await expect(unwrap(client.POST('/echo', { body: { text: 'hello' } }))).resolves.toEqual({
      text: 'hello',
    });
  });
});
