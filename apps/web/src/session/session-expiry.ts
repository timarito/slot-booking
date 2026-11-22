import type { QueryClient } from '@tanstack/react-query';
import type { DataRouter } from 'react-router';
import { onSessionExpired } from '../api';
import { sessionQuery } from './session-query';

/**
 * Сессия закончилась посреди работы (refresh в auth-middleware ответил 401): превращаем
 * пользователя в гостя и перезапускаем middleware текущих маршрутов — requireUser
 * отправит на /login?redirectTo=<где был>. Возвращает отписку.
 */
export function redirectOnSessionExpiry(queryClient: QueryClient, router: DataRouter): () => void {
  return onSessionExpired(() => {
    // clear(), а не invalidate: в кеше данные ушедшего пользователя, следующий вошедший
    // не должен увидеть их даже на кадр.
    queryClient.clear();
    // Явный null, а не пустой кеш: иначе ensureQueryData в requireUser запустил бы ещё один
    // refresh, ответ на который мы уже знаем.
    queryClient.setQueryData(sessionQuery.queryKey, null);
    void router.revalidate();
  });
}
