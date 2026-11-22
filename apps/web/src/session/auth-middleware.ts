import type { Middleware } from 'openapi-fetch';
import type { RefreshSession } from './refresh';
import { getAccessToken } from './token';

// /auth/* аутентифицируются не access-токеном, а cookie или телом запроса. Их 401 — ответ
// по существу: неверный пароль на /auth/login, мёртвая сессия на /auth/refresh. Обновлять токен
// и повторять запрос для них бессмысленно, а для /auth/refresh ещё и бесконечный цикл.
function isAuthEndpoint(schemaPath: string): boolean {
  return schemaPath.startsWith('/auth/');
}

function withBearer(request: Request, token: string | null): Request {
  if (token) {
    request.headers.set('Authorization', `Bearer ${token}`);
  }
  return request;
}

/**
 * Middleware openapi-fetch: подставляет access-токен и прозрачно переживает его истечение.
 * Запрос получил 401 → refresh → один повтор с новым токеном. Refresh не помог → вызывающий
 * получает исходный 401 (дальше решает UI: подзадача 3 отправит на /login).
 * https://openapi-ts.dev/openapi-fetch/middleware-auth
 */
export function createAuthMiddleware(refreshSession: RefreshSession): Middleware {
  // Копии запросов для повтора, по id запроса от openapi-fetch. Копия нужна заранее: тело запроса —
  // поток, fetch читает его один раз, и в onResponse приходит уже прочитанный Request.
  const replays = new Map<string, Request>();

  return {
    onRequest({ request, schemaPath, id }) {
      if (isAuthEndpoint(schemaPath)) {
        return undefined;
      }
      replays.set(id, request.clone());
      return withBearer(request, getAccessToken());
    },

    async onResponse({ request, response, id, options }) {
      const replay = replays.get(id);
      replays.delete(id);
      // Нет копии — это /auth/* (или чужой запрос): не трогаем.
      if (response.status !== 401 || !replay) {
        return undefined;
      }

      // Запрос мог уйти со старым токеном, а ответ прийти, когда другой запрос уже обновил сессию.
      // Тогда второй refresh не нужен — повторяем с текущим токеном.
      const current = getAccessToken();
      const token =
        current !== null && request.headers.get('Authorization') !== `Bearer ${current}`
          ? current
          : ((await refreshSession())?.accessToken ?? null);

      if (!token) {
        return response;
      }
      // options.fetch — «голый» fetch клиента, middleware на нём не срабатывают: повтор ровно один,
      // и 401 на повторе вернётся вызывающему как есть.
      return options.fetch(withBearer(replay, token));
    },

    // Сетевая ошибка: onResponse не вызовется — убираем копию, иначе Map растёт бесконечно.
    onError({ id }) {
      replays.delete(id);
      return undefined;
    },
  };
}
