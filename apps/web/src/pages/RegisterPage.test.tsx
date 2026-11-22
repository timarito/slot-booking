import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import type { ProblemDetails } from '../api';
import { getAccessToken } from '../session/token';
import { API_URL, FRESH_TOKEN, problem, user } from '../test/auth-fixtures';
import { server } from '../test/msw';
import { guest, location, renderApp } from '../test/render-app';

const registerUrl = `${API_URL}/auth/register`;
const loginOk = http.post(`${API_URL}/auth/login`, () =>
  HttpResponse.json({ accessToken: FRESH_TOKEN, user }),
);

async function fillAndSubmit({ name = 'Bob', email = 'bob@example.com', password = 'password1' }) {
  const ui = userEvent.setup();
  await ui.type(await screen.findByLabelText('Name'), name);
  await ui.type(screen.getByLabelText('Email'), email);
  await ui.type(screen.getByLabelText('Password'), password);
  await ui.click(screen.getByRole('button', { name: 'Sign up' }));
}

describe('RegisterPage', () => {
  it('registers, logs in and opens the page from redirectTo', async () => {
    guest();
    const calls: string[] = [];
    server.use(
      http.post(registerUrl, () => {
        calls.push('register');
        return HttpResponse.json(user, { status: 201 });
      }),
      http.post(`${API_URL}/auth/login`, async ({ request }) => {
        calls.push('login');
        expect(await request.json()).toEqual({ email: 'bob@example.com', password: 'password1' });
        return HttpResponse.json({ accessToken: FRESH_TOKEN, user });
      }),
    );
    const router = renderApp(`/register?redirectTo=${encodeURIComponent('/?date=2026-12-01')}`);

    await fillAndSubmit({});

    expect(await screen.findByText(`Signed in as ${user.name}`)).toBeInTheDocument();
    expect(location(router)).toBe('/?date=2026-12-01');
    expect(calls).toEqual(['register', 'login']);
    expect(getAccessToken()).toBe(FRESH_TOKEN);
  });

  it('shows email-taken on the email field', async () => {
    guest();
    server.use(
      http.post(registerUrl, () => problem(409, 'email-taken')),
      loginOk,
    );
    const router = renderApp('/register');

    await fillAndSubmit({});

    expect(await screen.findByLabelText('Email')).toHaveAccessibleDescription(
      'This email is already registered. Try logging in.',
    );
    // Фокус на поле, которое нужно исправить.
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(location(router)).toBe('/register');
  });

  it('puts server validation errors on the fields', async () => {
    guest();
    // Правила сервера строже клиентских (например, ужесточили после релиза фронтенда):
    // ошибка всё равно попадает на своё поле.
    server.use(
      http.post(registerUrl, () =>
        HttpResponse.json(
          {
            type: '/problems/validation-error',
            title: 'Bad Request',
            status: 400,
            code: 'validation-error',
            instance: '/auth/register',
            errors: [{ field: 'name', message: 'name contains forbidden characters' }],
          } satisfies ProblemDetails,
          { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );
    renderApp('/register');

    await fillAndSubmit({});

    expect(await screen.findByLabelText('Name')).toHaveAccessibleDescription(
      'name contains forbidden characters',
    );
  });

  it('validates fields before sending a request', async () => {
    guest();
    let called = false;
    server.use(
      http.post(registerUrl, () => {
        called = true;
        return HttpResponse.json(user, { status: 201 });
      }),
    );
    renderApp('/register');

    await fillAndSubmit({ email: 'not-an-email', password: 'short' });

    expect(await screen.findByText('Enter a valid email')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it('shows a network error as a form error', async () => {
    guest();
    server.use(http.post(registerUrl, () => HttpResponse.error()));
    renderApp('/register');

    await fillAndSubmit({});

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server');
  });
});
