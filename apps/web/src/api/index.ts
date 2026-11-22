import { createAuthMiddleware } from '../session/auth-middleware';
import { createSessionRefresher } from '../session/refresh';
import { createApiClient } from './client';

// Сборка клиента приложения. Отдельно от client.ts: там фабрика и утилиты без состояния,
// здесь — единственные экземпляры с проводкой сессии. Так нет цикла client.ts ↔ session/*.

// Fail fast, как env-валидация в api: без адреса API приложение бесполезно, и лучше сразу
// увидеть причину, чем «Failed to fetch» на каждом запросе.
const baseUrl = import.meta.env.VITE_API_URL;
if (!baseUrl) {
  throw new Error('VITE_API_URL is not set. Copy apps/web/.env.example to apps/web/.env.');
}

// Подписчики на истечение сессии. Здесь, а не в session/*, потому что refresher — единственный
// экземпляр модуля, а QueryClient и роутер создаются позже, в main.tsx (и заново в каждом тесте).
const expiryListeners = new Set<() => void>();

/** Подписка на «сессия была и закончилась» (refresh ответил 401). Возвращает отписку. */
export function onSessionExpired(listener: () => void): () => void {
  expiryListeners.add(listener);
  return () => {
    expiryListeners.delete(listener);
  };
}

// Refresh ходит через отдельный клиент без auth-middleware: его 401 не может запустить
// ещё один refresh. Это вторая защита от цикла, кроме пропуска /auth/* в самом middleware.
// navigator.locks есть во всех актуальных браузерах; проверка — для jsdom и старых браузеров.
export const refreshSession = createSessionRefresher(createApiClient({ baseUrl }), {
  locks: 'locks' in navigator ? navigator.locks : undefined,
  onExpired: () => {
    expiryListeners.forEach((listener) => {
      listener();
    });
  },
});

/** Клиент приложения: сам подставляет access-токен и обновляет его при 401. */
export const api = createApiClient({ baseUrl });
api.use(createAuthMiddleware(refreshSession));

export { ApiError, unwrap, type ApiClient, type ProblemDetails, type Schemas } from './client';
