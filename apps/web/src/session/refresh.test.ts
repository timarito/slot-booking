import { HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, createApiClient } from '../api/client';
import { API_URL, FRESH_TOKEN, problem, refreshHandler, user } from '../test/auth-fixtures';
import { server } from '../test/msw';
import { type Locks, type SessionRefresherOptions, createSessionRefresher } from './refresh';
import { clearAccessToken, getAccessToken, setAccessToken } from './token';

/** Эксклюзивная блокировка в памяти — как navigator.locks, которого нет в jsdom. */
function createLocks(): Locks {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    request(_name, callback) {
      const run = tail.then(callback);
      // Следующий ждёт завершения текущего, даже если тот упал.
      tail = run.catch(() => undefined);
      return run;
    },
  };
}

const newRefresher = (options?: SessionRefresherOptions) =>
  createSessionRefresher(createApiClient({ baseUrl: API_URL }), options);

afterEach(() => {
  clearAccessToken();
});

describe('createSessionRefresher', () => {
  it('stores the new access token and returns the session', async () => {
    const { handler } = refreshHandler();
    server.use(handler);

    await expect(newRefresher()()).resolves.toEqual({ accessToken: FRESH_TOKEN, user });
    expect(getAccessToken()).toBe(FRESH_TOKEN);
  });

  it('shares one in-flight request between concurrent callers', async () => {
    const { handler, stats } = refreshHandler();
    server.use(handler);
    const refresh = newRefresher();

    const results = await Promise.all([refresh(), refresh(), refresh()]);

    expect(stats.calls).toBe(1);
    expect(new Set(results).size).toBe(1);
  });

  it('starts a new request once the previous one has settled', async () => {
    const { handler, stats } = refreshHandler();
    server.use(handler);
    const refresh = newRefresher();

    await refresh();
    await refresh();

    expect(stats.calls).toBe(2);
  });

  it('serializes refreshes from different tabs through the lock', async () => {
    const { handler, stats } = refreshHandler();
    server.use(handler);
    // Два refresher'а — две вкладки: общий промис их не связывает, только блокировка.
    const locks = createLocks();
    const tabA = newRefresher({ locks });
    const tabB = newRefresher({ locks });

    await Promise.all([tabA(), tabB()]);

    expect(stats.calls).toBe(2);
    expect(stats.maxInFlight).toBe(1);
  });

  it('clears the token and returns null when the session is gone', async () => {
    const { handler } = refreshHandler(() => problem(401, 'refresh-token-invalid'));
    server.use(handler);
    setAccessToken('stale-token');

    await expect(newRefresher()()).resolves.toBeNull();
    expect(getAccessToken()).toBeNull();
  });

  it('reports expiry only when there was a session', async () => {
    const { handler } = refreshHandler(() => problem(401, 'refresh-token-invalid'));
    server.use(handler);
    const onExpired = vi.fn();
    const refresh = newRefresher({ onExpired });

    // Старт приложения у гостя: токена не было — это не истечение.
    await refresh();
    expect(onExpired).not.toHaveBeenCalled();

    setAccessToken('stale-token');
    await refresh();
    expect(onExpired).toHaveBeenCalledOnce();
  });

  it('keeps the token and rethrows when the server fails', async () => {
    const { handler } = refreshHandler(() => new HttpResponse(null, { status: 503 }));
    server.use(handler);
    setAccessToken('current-token');

    await expect(newRefresher()()).rejects.toBeInstanceOf(ApiError);
    // 503 ничего не говорит о сессии: разлогинивать из-за упавшего деплоя нельзя.
    expect(getAccessToken()).toBe('current-token');
  });
});
