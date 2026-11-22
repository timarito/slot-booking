import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { DataRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

interface AppProps {
  router: DataRouter;
  queryClient: QueryClient;
}

// Роутер и QueryClient приходят снаружи, а не создаются здесь. Оба — долгоживущие объекты
// с собственным состоянием (история, кеш): созданные внутри компонента, они пересоздавались бы
// при каждом монтировании (а StrictMode монтирует дважды). Заодно тесты подставляют свои экземпляры.
// QueryClientProvider снаружи RouterProvider: middleware, loader'ы и страницы работают с одним кешем.
export function App({ router, queryClient }: AppProps) {
  return (
    <QueryClientProvider client={queryClient}>
      {/* RouterProvider из react-router/dom: он подключает flushSync из react-dom для синхронных обновлений. */}
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
