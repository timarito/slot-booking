import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

type Router = ReturnType<typeof createBrowserRouter>;

interface AppProps {
  router: Router;
  queryClient: QueryClient;
}

// Роутер и QueryClient приходят снаружи, а не создаются здесь. Оба — долгоживущие объекты
// с собственным состоянием (история, кеш): созданные внутри компонента, они пересоздавались бы
// при каждом монтировании (а StrictMode монтирует дважды). Заодно тесты подставляют свои экземпляры.
// QueryClientProvider снаружи RouterProvider: loader'ы (подзадача 3) и страницы работают с одним кешем.
export function App({ router, queryClient }: AppProps) {
  return (
    <QueryClientProvider client={queryClient}>
      {/* RouterProvider из react-router/dom: он подключает flushSync из react-dom для синхронных обновлений. */}
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
