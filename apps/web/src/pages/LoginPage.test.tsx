import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { getAccessToken } from '../session/token';
import { API_URL, FRESH_TOKEN, problem, user } from '../test/auth-fixtures';
import { server } from '../test/msw';
import { guest, location, renderApp } from '../test/render-app';

/** POST /auth/login: запоминает тела запросов, отвечает тем, что вернёт respond. */
function loginHandler(
  respond: () => Response = () => HttpResponse.json({ accessToken: FRESH_TOKEN, user }),
) {
  const bodies: unknown[] = [];
  server.use(
    http.post(`${API_URL}/auth/login`, async ({ request }) => {
      bodies.push(await request.json());
      return respond();
    }),
  );
  return bodies;
}

// user-event, а не fireEvent: печатает посимвольно и генерирует ту же цепочку событий,
// что настоящий пользователь (focus, keydown, input, keyup, blur) — RHF подписан именно на них.
// https://testing-library.com/docs/user-event/intro
async function fillAndSubmit(email: string, password: string) {
  const ui = userEvent.setup();
  await ui.type(await screen.findByLabelText('Email'), email);
  await ui.type(screen.getByLabelText('Password'), password);
  await ui.click(screen.getByRole('button', { name: 'Log in' }));
}

describe('LoginPage', () => {
  it('logs in and opens the page from redirectTo', async () => {
    guest();
    const bodies = loginHandler();
    const router = renderApp(`/login?redirectTo=${encodeURIComponent('/?date=2026-12-01')}`);

    await fillAndSubmit('  bob@example.com ', 'password1');

    expect(await screen.findByText(`Signed in as ${user.name}`)).toBeInTheDocument();
    expect(location(router)).toBe('/?date=2026-12-01');
    // Email уходит обрезанным — это output схемы, а не сырое значение поля.
    expect(bodies).toEqual([{ email: 'bob@example.com', password: 'password1' }]);
    expect(getAccessToken()).toBe(FRESH_TOKEN);
  });

  it('ignores a redirectTo pointing to another site', async () => {
    guest();
    loginHandler();
    const router = renderApp(`/login?redirectTo=${encodeURIComponent('//evil.example')}`);

    await fillAndSubmit('bob@example.com', 'password1');

    await screen.findByRole('heading', { name: 'Home' });
    expect(location(router)).toBe('/');
  });

  it('shows a form error for invalid credentials', async () => {
    guest();
    loginHandler(() => problem(401, 'invalid-credentials'));
    const router = renderApp('/login');

    await fillAndSubmit('bob@example.com', 'wrong-password');

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(location(router)).toBe('/login');
    expect(getAccessToken()).toBeNull();
  });

  it('validates fields without sending a request', async () => {
    guest();
    const bodies = loginHandler();
    renderApp('/login');
    const ui = userEvent.setup();

    await ui.click(await screen.findByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Enter your email')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    // Ошибка связана с полем: диктор прочитает её вместе с подписью.
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter your email');
    expect(bodies).toEqual([]);
  });

  it('keeps redirectTo on the link to the sign-up page', async () => {
    guest();
    renderApp(`/login?redirectTo=${encodeURIComponent('/bookings')}`);

    const links = await screen.findAllByRole('link', { name: 'Sign up' });

    // Вторая ссылка — под формой (первая — в шапке).
    expect(links[1]).toHaveAttribute(
      'href',
      `/register?redirectTo=${encodeURIComponent('/bookings')}`,
    );
  });
});
