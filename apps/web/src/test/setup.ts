import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './msw';

// onUnhandledFrame: 'error' (в MSW 2 — onUnhandledRequest) — запрос без хендлера валит тест, а не уходит в реальную сеть
// и не проходит незамеченным.
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

// RTL размонтирует компоненты автоматически, только если afterEach глобальный (globals: true).
// У нас globals выключены, поэтому чистим DOM явно — иначе разметка одного теста видна в следующем.
afterEach(() => {
  cleanup();
  // Хендлеры, добавленные тестом через server.use(), не должны протечь в следующий тест.
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});
