import type { QueryClient } from '@tanstack/react-query';
import type { RouteObject } from 'react-router';
import { AppLoading } from './layouts/AppLoading';
import { RootErrorBoundary } from './layouts/RootErrorBoundary';
import { RootLayout } from './layouts/RootLayout';
import { HomePage, homeLoader } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RegisterPage } from './pages/RegisterPage';
import { requireGuest, requireUser } from './session/guards';

// Дерево маршрутов отдельно от createBrowserRouter: приложение оборачивает его в browser router,
// а тесты — в memory router с нужным начальным URL. Фабрика, а не константа: middleware и
// loader'ам нужен QueryClient, а он у приложения и у каждого теста свой.
// https://reactrouter.com/start/data/routing
export function createRoutes(queryClient: QueryClient): RouteObject[] {
  return [
    {
      // Layout-маршрут: компонент-обёртка рендерит детей в <Outlet>.
      path: '/',
      Component: RootLayout,
      ErrorBoundary: RootErrorBoundary,
      // Первая загрузка: пока middleware и loader'ы выполняются (refresh сессии), маршруты
      // рендерить нечем — показываем это.
      HydrateFallback: AppLoading,
      children: [
        {
          // Pathless-маршрут без компонента: не добавляет сегмент в URL и сразу рендерит
          // <Outlet>. Нужен только чтобы повесить одну защиту на группу страниц.
          middleware: [requireUser(queryClient)],
          children: [{ index: true, Component: HomePage, loader: homeLoader }],
        },
        {
          middleware: [requireGuest(queryClient)],
          children: [
            { path: 'login', Component: LoginPage },
            { path: 'register', Component: RegisterPage },
          ],
        },
        // Внутри layout, а не на верхнем уровне: на странице 404 остаётся шапка с навигацией.
        { path: '*', Component: NotFoundPage },
      ],
    },
  ];
}
