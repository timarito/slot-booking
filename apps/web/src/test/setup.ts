import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach } from 'vitest';
import { server } from './msw';

// На верхнем уровне, а не в beforeAll: openapi-fetch запоминает globalThis.fetch в момент
// createClient, а клиент приложения (api/index.ts) создаётся при импорте модуля. Импорты
// тестового файла выполняются раньше beforeAll — клиент запомнил бы fetch без перехвата MSW
// и пошёл в настоящую сеть. Setup-файл выполняется до импортов теста.
// onUnhandledFrame: 'error' (в MSW 2 — onUnhandledRequest) — запрос без хендлера валит тест,
// а не уходит в реальную сеть незамеченным.
server.listen({ onUnhandledFrame: 'error' });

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
