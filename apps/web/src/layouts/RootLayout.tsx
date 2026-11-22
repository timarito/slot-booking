import { Link, Outlet } from 'react-router';

// Общий каркас всех страниц. <Outlet> — место, куда рендерится дочерний маршрут
// (аналог <router-view> во Vue). Ссылки на вход/регистрацию — временные: в подзадаче 5
// шапка будет показывать пользователя и кнопку выхода.
export function RootLayout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-semibold">
            Slot Booking
          </Link>
          <nav className="flex gap-4 text-sm">
            <Link to="/login">Log in</Link>
            <Link to="/register">Sign up</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
