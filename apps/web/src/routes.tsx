import type { RouteObject } from 'react-router';
import { RootErrorBoundary } from './layouts/RootErrorBoundary';
import { RootLayout } from './layouts/RootLayout';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RegisterPage } from './pages/RegisterPage';

// Дерево маршрутов отдельно от createBrowserRouter: приложение оборачивает его в browser router,
// а тесты — в memory router с нужным начальным URL. Сам роутер в модуле не создаётся: иначе
// импорт этого файла в тесте трогал бы window.history.
// https://reactrouter.com/start/data/routing
export const routes: RouteObject[] = [
  {
    // Layout-маршрут: компонент-обёртка рендерит детей в <Outlet>.
    path: '/',
    Component: RootLayout,
    ErrorBoundary: RootErrorBoundary,
    children: [
      { index: true, Component: HomePage },
      { path: 'login', Component: LoginPage },
      { path: 'register', Component: RegisterPage },
      // Внутри layout, а не на верхнем уровне: на странице 404 остаётся шапка с навигацией.
      { path: '*', Component: NotFoundPage },
    ],
  },
];
