import { queryOptions } from '@tanstack/react-query';
import { refreshSession } from '../api';

/**
 * Текущий пользователь или `null` (гость). Пользователь — серверное состояние, поэтому живёт
 * в кеше TanStack Query, а не в Zustand: тот же кеш, те же правила инвалидации.
 *
 * queryFn — это refresh: после перезагрузки страницы access-токена в памяти нет, и единственный
 * способ узнать, кто вошёл, — обменять httpOnly-cookie на новую пару токенов. Ответ refresh
 * уже содержит пользователя, отдельный GET /me не нужен. refreshSession — тот же экземпляр,
 * что у auth-middleware: refresh при старте и refresh по 401 делят один промис.
 *
 * Запускается из route middleware (session/guards.ts), а не из useEffect. В StrictMode эффект
 * в dev выполняется дважды — два refresh с одной cookie, и reuse detection на бэкенде отзовёт
 * сессию. Middleware роутера от StrictMode не зависит, а ensureQueryData всё равно отдал бы
 * второму вызову тот же промис.
 */
export const sessionQuery = queryOptions({
  queryKey: ['session'],
  queryFn: async () => (await refreshSession())?.user ?? null,
  // Сессия не «устаревает» по таймеру: каждый refetch — это ротация refresh-токена. Обновляем
  // явно — при входе, выходе и истечении (setQueryData). Infinity для gcTime: запись не
  // удаляется из кеша, даже когда на неё никто не подписан.
  staleTime: Infinity,
  gcTime: Infinity,
});
