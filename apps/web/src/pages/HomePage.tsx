import { type LoaderFunctionArgs, useLoaderData } from 'react-router';
import { userContext } from '../session/guards';

// Пользователь приходит из context, который заполнил requireUser: loader выполняется
// после middleware, поэтому здесь он гарантированно есть.
// eslint-disable-next-line react-refresh/only-export-components -- loader живёт рядом со своей страницей
export function homeLoader({ context }: LoaderFunctionArgs) {
  return { user: context.get(userContext) };
}

// Заглушка: настоящая главная страница — список ресурсов (M3).
export function HomePage() {
  const { user } = useLoaderData<typeof homeLoader>();
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold">Home</h1>
      <p className="text-slate-600">Signed in as {user.name}</p>
    </div>
  );
}
