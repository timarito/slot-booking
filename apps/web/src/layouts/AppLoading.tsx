// Экран первой загрузки (HydrateFallback корневого маршрута). Рендерится вместо всего дерева,
// поэтому без шапки: какую шапку показывать, станет ясно только после refresh.
export function AppLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50">
      <p role="status" className="text-sm text-slate-600">
        Loading…
      </p>
    </main>
  );
}
