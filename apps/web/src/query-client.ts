import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api/client';

// Сколько раз повторять упавший запрос, не считая первой попытки (как и дефолт TanStack Query).
const MAX_RETRIES = 3;

/**
 * Повторять ли упавший запрос. По умолчанию TanStack Query повторяет любую ошибку 3 раза
 * с экспоненциальной задержкой: это спасает от временных сбоев (сеть, 502/503 при деплое).
 * 4xx — ответ «запрос неверен» (404, 403, 422): повтор вернёт то же самое, а пользователь
 * лишние ~7 секунд смотрит на спиннер вместо ошибки. 401 сюда не доходит: его обработает
 * middleware с refresh (подзадача 2), а если refresh не помог, повтор тем более бесполезен.
 * https://tanstack.com/query/latest/docs/framework/react/guides/query-retries
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
    return false;
  }
  return failureCount < MAX_RETRIES;
}

// Фабрика, а не общий экземпляр: каждый тест получает чистый кеш, иначе данные одного теста
// утекают в другой. В приложении клиент создаётся один раз в main.tsx.
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetry,
        // По умолчанию staleTime = 0: данные сразу «устаревшие», и каждый новый подписчик
        // (монтирование компонента, фокус окна) запускает фоновый refetch. 30 секунд убирают
        // дубли запросов при навигации туда-обратно; свежесть конкретных данных (например,
        // доступности слотов) настраивается в их собственных хуках.
        // https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults
        staleTime: 30_000,
      },
      // Мутации по умолчанию не повторяются (retry: 0) — и правильно: POST /bookings
      // не идемпотентен, повтор после таймаута может создать вторую бронь.
    },
  });
}
