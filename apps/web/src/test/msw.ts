import { setupServer } from 'msw/node';

// Один MSW-сервер на все тесты. Хендлеры задаёт каждый тест через server.use(): так видно,
// какой «бэкенд» у конкретного сценария. MSW перехватывает запросы на сетевом уровне,
// поэтому код приложения работает с настоящим fetch, а не с моком.
// https://mswjs.io/docs/integrations/node
export const server = setupServer();
