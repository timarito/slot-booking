import { ApiError, type ApiClient, type Schemas, unwrap } from '../api/client';
import { clearAccessToken, getAccessToken, setAccessToken } from './token';

// Тот же ответ, что у /auth/login: access-токен и пользователь.
export type AuthSession = Schemas['LoginResponseDto'];

/** Обновляет сессию: новая пара токенов или `null`, если сессии больше нет (refresh ответил 401). */
export type RefreshSession = () => Promise<AuthSession | null>;

/**
 * Подмножество Web Locks API, которое нам нужно. Своё объявление, а не LockManager из lib.dom:
 * в тестах (jsdom) navigator.locks нет, и туда подставляется простая реализация.
 */
export interface Locks {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>;
}

export interface SessionRefresherOptions {
  /** Web Locks; не передан (браузер без Web Locks) — только защита внутри вкладки. */
  locks?: Locks | undefined;
  /**
   * Сессия была и закончилась: refresh ответил 401, хотя токен в памяти был. Гость при старте
   * приложения (токена ещё нет) — не «истечение», колбэк не вызывается.
   */
  onExpired?: () => void;
}

// Имя блокировки общее для всех вкладок одного origin.
const REFRESH_LOCK = 'slot-booking:auth-refresh';

/**
 * Создаёт функцию refresh, которая никогда не отправляет два POST /auth/refresh одновременно.
 *
 * Зачем: бэкенд ротирует refresh-токен и считает повторное использование старого токена кражей —
 * отзывает всю семью сессий (spec.md, 5.1). Два параллельных refresh с одной cookie: первый
 * ротирует токен, второй приходит со старым — и сервер разлогинивает пользователя везде.
 *
 * Две защиты:
 * 1. Внутри вкладки — общий промис: все, кто попросил refresh, пока он в полёте, ждут один запрос.
 * 2. Между вкладками — Web Locks: вкладка B ждёт, пока A отпустит блокировку. A отпускает её только
 *    после ответа сервера, а Set-Cookie браузер применяет, когда пришли заголовки ответа, — то есть
 *    раньше. Cookie у вкладок общая, поэтому B отправит уже новый токен, и повторного использования
 *    не будет. Если вкладку закроют посреди refresh, браузер сам освободит блокировку.
 *    https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API
 */
export function createSessionRefresher(
  client: ApiClient,
  { locks, onExpired }: SessionRefresherOptions = {},
): RefreshSession {
  let inFlight: Promise<AuthSession | null> | null = null;

  async function requestRefresh(): Promise<AuthSession | null> {
    try {
      const session = await unwrap(client.POST('/auth/refresh'));
      setAccessToken(session.accessToken);
      return session;
    } catch (error) {
      // 401 — сессия окончательно мертва (истекла, отозвана, cookie нет): гость.
      if (error instanceof ApiError && error.status === 401) {
        const hadSession = getAccessToken() !== null;
        clearAccessToken();
        if (hadSession) {
          onExpired?.();
        }
        return null;
      }
      // Сеть или 5xx: о сессии мы ничего не узнали — токен не трогаем, ошибку отдаём вызывающему.
      throw error;
    }
  }

  return function refreshSession() {
    // ??= — промис создаётся только первым вызовом; остальные получают тот же.
    inFlight ??= (locks ? locks.request(REFRESH_LOCK, requestRefresh) : requestRefresh()).finally(
      () => {
        // Сбрасываем, когда refresh завершён: следующий 401 (например, через 15 минут, когда
        // истечёт новый токен) должен запустить новый refresh, а не получить старый результат.
        inFlight = null;
      },
    );
    return inFlight;
  };
}
