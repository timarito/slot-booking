import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { api } from './api';
import { App } from './App';
import { createQueryClient } from './query-client';
import { createRoutes } from './routes';
import { redirectOnSessionExpiry } from './session/session-expiry';
import { clearAccessToken } from './session/token';
import { API_URL, problem, refreshHandler, user } from './test/auth-fixtures';
import { server } from './test/msw';

const cleanups: (() => void)[] = [];

afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => {
    cleanup();
  });
  // Токен — состояние модуля, оно переживает тест.
  clearAccessToken();
});

// Memory router: история в памяти, а не в window.location — каждый тест стартует с нужного URL.
// Собирается так же, как в main.tsx.
function renderApp(path: string) {
  const queryClient = createQueryClient();
  const router = createMemoryRouter(createRoutes(queryClient), { initialEntries: [path] });
  cleanups.push(redirectOnSessionExpiry(queryClient, router));
  render(<App router={router} queryClient={queryClient} />);
  return router;
}

const signedIn = () => server.use(refreshHandler().handler);
const guest = () => server.use(refreshHandler(() => problem(401, 'refresh-token-invalid')).handler);

const location = (router: ReturnType<typeof renderApp>) =>
  router.state.location.pathname + router.state.location.search;

describe('App routing', () => {
  it.each([
    ['/login', 'Log in'],
    ['/register', 'Sign up'],
    ['/no-such-page', 'Page not found'],
  ])('renders %s for a guest', async (path, heading) => {
    guest();
    renderApp(path);

    // findBy*, а не getBy*: data router рендерит маршрут асинхронно (после middleware и loader'ов).
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
  });

  it('keeps the layout on the 404 page', async () => {
    guest();
    renderApp('/no-such-page');

    expect(await screen.findByRole('link', { name: 'Slot Booking' })).toBeInTheDocument();
  });

  it('navigates between pages without a full reload', async () => {
    guest();
    const router = renderApp('/login');

    // fireEvent достаточно для клика по ссылке; user-event (эмуляция ввода как у человека)
    // понадобится для форм в подзадаче 4.
    fireEvent.click(await screen.findByRole('link', { name: 'Sign up' }));

    expect(await screen.findByRole('heading', { name: 'Sign up' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/register');
  });
});

describe('session and protected routes', () => {
  it('shows a loading state while the session is being restored', () => {
    signedIn();
    renderApp('/');

    expect(screen.getByRole('status')).toHaveTextContent('Loading');
  });

  it('restores the session on start and opens a protected page', async () => {
    const refresh = refreshHandler();
    server.use(refresh.handler);
    renderApp('/');

    expect(await screen.findByText(`Signed in as ${user.name}`)).toBeInTheDocument();
    expect(refresh.stats.calls).toBe(1);
  });

  it('redirects a guest from a protected page to login', async () => {
    guest();
    const router = renderApp('/');

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    // С главной redirectTo не нужен — после входа и так попадём туда.
    expect(location(router)).toBe('/login');
  });

  it('keeps the requested path in redirectTo', async () => {
    guest();
    // Пока защищённая страница одна — проверяем через query-строку на главной.
    const router = renderApp('/?date=2026-12-01');

    await screen.findByRole('heading', { name: 'Log in' });
    expect(location(router)).toBe(`/login?redirectTo=${encodeURIComponent('/?date=2026-12-01')}`);
  });

  it('redirects a signed-in user away from guest pages', async () => {
    signedIn();
    const router = renderApp('/login');

    expect(await screen.findByRole('heading', { name: 'Home' })).toBeInTheDocument();
    expect(location(router)).toBe('/');
  });

  it('calls refresh once when navigating between pages', async () => {
    const refresh = refreshHandler();
    server.use(refresh.handler);
    const router = renderApp('/');
    await screen.findByRole('heading', { name: 'Home' });

    await router.navigate('/no-such-page');
    await router.navigate('/');

    // Сессия в кеше со staleTime: Infinity — middleware не дёргает refresh на каждом переходе.
    await screen.findByRole('heading', { name: 'Home' });
    expect(refresh.stats.calls).toBe(1);
  });

  it('sends the user to login when the session expires mid-use', async () => {
    signedIn();
    const router = renderApp('/');
    await screen.findByRole('heading', { name: 'Home' });

    // Сессию отозвали на сервере (выход в другой вкладке, истёк срок): токен больше не
    // принимается, refresh тоже.
    server.use(
      http.get(`${API_URL}/me`, () => problem(401, 'unauthorized')),
      refreshHandler(() => problem(401, 'refresh-token-invalid')).handler,
    );
    await api.GET('/me');

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(location(router)).toBe('/login');
  });
});

// Ответ сервера 503 при старте: refresh не удался, но и «гостем» пользователя считать нельзя.
describe('session restore failure', () => {
  it('shows the error page instead of logging the user out', async () => {
    server.use(http.post(`${API_URL}/auth/refresh`, () => new HttpResponse(null, { status: 503 })));
    const queryClient = createQueryClient();
    // Без повторов, чтобы тест не ждал экспоненциальную задержку shouldRetry.
    queryClient.setDefaultOptions({
      queries: { ...queryClient.getDefaultOptions().queries, retry: false },
    });
    const router = createMemoryRouter(createRoutes(queryClient), { initialEntries: ['/'] });
    render(<App router={router} queryClient={queryClient} />);

    expect(
      await screen.findByRole('heading', { name: 'Something went wrong' }),
    ).toBeInTheDocument();
  });
});
