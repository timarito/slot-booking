import { isRouteErrorResponse, useRouteError } from 'react-router';

// Ловит ошибки рендера, loader'ов и action'ов любого маршрута ниже корня. Без него React Router
// показывает свою dev-заглушку. Рендерится вместо RootLayout, поэтому разметка самодостаточная.
// https://reactrouter.com/start/data/route-object#errorboundary
export function RootErrorBoundary() {
  const error = useRouteError();
  // Response, брошенный из loader (`throw data(..., { status })`), приходит как route error response.
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : 'Something went wrong';

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50">
      <h1 className="text-2xl font-semibold text-slate-900">{message}</h1>
      {/* <a>, а не <Link>: после ошибки состояние приложения могло испортиться — полная перезагрузка надёжнее. */}
      <a href="/" className="text-sm text-slate-600 underline">
        Go to home page
      </a>
    </main>
  );
}
