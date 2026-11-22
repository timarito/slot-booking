import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';
import { type Schemas, api, unwrap } from '../api';
import type { AuthSession } from './refresh';
import { sessionQuery } from './session-query';
import { setAccessToken } from './token';

/**
 * Пользователь вошёл: токен — в память, пользователь — в кеш сессии. setQueryData, а не
 * invalidate: ответ login уже содержит пользователя, а refetch сессии — это refresh, то есть
 * лишняя ротация токена. После этого requireUser на следующем переходе видит пользователя.
 */
function startSession(queryClient: QueryClient, session: AuthSession): void {
  setAccessToken(session.accessToken);
  queryClient.setQueryData(sessionQuery.queryKey, session.user);
}

const login = (body: Schemas['LoginDto']) => unwrap(api.POST('/auth/login', { body }));

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: login,
    // onSuccess хука выполняется раньше, чем резолвится mutateAsync у вызывающего: к моменту
    // navigate() сессия уже в кеше.
    onSuccess: (session) => {
      startSession(queryClient, session);
    },
  });
}

/**
 * Регистрация и сразу вход: POST /auth/register отдаёт только пользователя, без токенов
 * (токены выдаёт один эндпоинт — login). Для пользователя это одно действие.
 *
 * Компромисс: если регистрация прошла, а вход упал (сеть), аккаунт уже создан — повторная
 * отправка формы получит email-taken. Сообщение об этом подскажет войти; полноценная
 * обработка (автовход на бэкенде) — не нужна для MVP.
 */
export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas['RegisterDto']) => {
      await unwrap(api.POST('/auth/register', { body }));
      return login({ email: body.email, password: body.password });
    },
    onSuccess: (session) => {
      startSession(queryClient, session);
    },
  });
}
