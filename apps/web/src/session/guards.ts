import type { QueryClient } from '@tanstack/react-query';
import { type MiddlewareFunction, createContext, redirect } from 'react-router';
import type { Schemas } from '../api/client';
import { sessionQuery } from './session-query';

export type SessionUser = Schemas['UserDto'];

/** Пользователь защищённого маршрута: кладёт requireUser, читают loader'ы ниже по дереву. */
export const userContext = createContext<SessionUser>();

/**
 * Куда вернуть пользователя после входа. Только путь и query текущего URL — без origin, поэтому
 * сюда не может попасть чужой сайт. Страница входа всё равно обязана проверить redirectTo
 * (подзадача 4): параметр в адресной строке может подделать кто угодно.
 */
function loginUrl(request: Request): string {
  const { pathname, search } = new URL(request.url);
  const target = pathname + search;
  return target === '/' ? '/login' : `/login?${new URLSearchParams({ redirectTo: target })}`;
}

// Middleware, а не loader: loader'ы всех совпавших маршрутов выполняются параллельно, и loader
// родителя не может защитить loader'ы детей — они уже отправили свои запросы. Middleware
// выполняется по цепочке от корня к листу и до любых loader'ов.
// https://reactrouter.com/how-to/middleware#authentication
//
// Это UX, а не безопасность: код в браузере обходится за минуту. Данные защищает только
// бэкенд (JwtAuthGuard на каждом эндпоинте).

/** Пускает только вошедших; гостя отправляет на /login?redirectTo=<текущий путь>. */
export function requireUser(queryClient: QueryClient): MiddlewareFunction {
  return async ({ request, context }) => {
    const user = await queryClient.ensureQueryData(sessionQuery);
    if (!user) {
      throw redirect(loginUrl(request));
    }
    context.set(userContext, user);
  };
}

/** Страницы для гостей (вход, регистрация): вошедшего отправляет на главную. */
export function requireGuest(queryClient: QueryClient): MiddlewareFunction {
  return async () => {
    const user = await queryClient.ensureQueryData(sessionQuery);
    if (user) {
      throw redirect('/');
    }
  };
}
