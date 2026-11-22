import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { createQueryClient } from './query-client';
import { routes } from './routes';

// Memory router: история в памяти, а не в window.location — каждый тест стартует с нужного URL.
function renderApp(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<App router={router} queryClient={createQueryClient()} />);
  return router;
}

describe('App routing', () => {
  it.each([
    ['/', 'Home'],
    ['/login', 'Log in'],
    ['/register', 'Sign up'],
    ['/no-such-page', 'Page not found'],
  ])('renders %s', async (path, heading) => {
    renderApp(path);

    // findBy*, а не getBy*: data router рендерит маршрут асинхронно (после loader'ов).
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
  });

  it('keeps the layout on the 404 page', async () => {
    renderApp('/no-such-page');

    expect(await screen.findByRole('link', { name: 'Slot Booking' })).toBeInTheDocument();
  });

  it('navigates between pages without a full reload', async () => {
    const router = renderApp('/');

    // fireEvent достаточно для клика по ссылке; user-event (эмуляция ввода как у человека)
    // понадобится для форм в подзадаче 4.
    fireEvent.click(await screen.findByRole('link', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });
});
