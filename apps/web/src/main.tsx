import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { App } from './App';
import { createQueryClient } from './query-client';
import { routes } from './routes';
import './index.css';

const container = document.getElementById('root');
// Явная ошибка вместо `!`: если index.html и код разъедутся, причина будет видна сразу.
if (!container) {
  throw new Error('Root element #root not found');
}

// Создаются один раз, вне дерева React (так требует React Router для data router).
const queryClient = createQueryClient();
const router = createBrowserRouter(routes);

// StrictMode в dev намеренно рендерит компоненты и запускает эффекты дважды, чтобы выявить
// побочные эффекты в рендере и эффекты без cleanup. В продакшен-сборке не влияет ни на что.
createRoot(container).render(
  <StrictMode>
    <App router={router} queryClient={queryClient} />
  </StrictMode>,
);
