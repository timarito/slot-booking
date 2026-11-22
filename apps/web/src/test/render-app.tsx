import { render } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { afterEach } from 'vitest';
import { App } from '../App';
import { createQueryClient } from '../query-client';
import { createRoutes } from '../routes';
import { redirectOnSessionExpiry } from '../session/session-expiry';
import { clearAccessToken } from '../session/token';
import { problem, refreshHandler } from './auth-fixtures';
import { server } from './msw';

// Всё приложение с memory router: история в памяти, а не в window.location — каждый тест
// стартует с нужного URL. Собирается так же, как в main.tsx.

const cleanups: (() => void)[] = [];

afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => {
    cleanup();
  });
  // Токен — состояние модуля, оно переживает тест.
  clearAccessToken();
});

export function renderApp(path: string) {
  const queryClient = createQueryClient();
  const router = createMemoryRouter(createRoutes(queryClient), { initialEntries: [path] });
  cleanups.push(redirectOnSessionExpiry(queryClient, router));
  render(<App router={router} queryClient={queryClient} />);
  return router;
}

export type TestRouter = ReturnType<typeof renderApp>;

export const location = (router: TestRouter) =>
  router.state.location.pathname + router.state.location.search;

export const signedIn = () => server.use(refreshHandler().handler);
export const guest = () =>
  server.use(refreshHandler(() => problem(401, 'refresh-token-invalid')).handler);
