import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button } from '../components/ui/Button';
import { FormField } from '../components/ui/FormField';
import { Input } from '../components/ui/Input';
import { FormError } from '../forms/FormError';
import { setServerErrors } from '../forms/server-errors';
import { useLogin } from '../session/auth-mutations';
import { type LoginValues, loginSchema } from '../session/auth-schemas';
import { safeRedirectTarget } from '../session/redirect-target';

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirectTo');
  const navigate = useNavigate();
  const loginMutation = useLogin();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  // handleSubmit вызывает onSubmit только после успешной валидации схемой. Пока промис не
  // завершён, isSubmitting = true — кнопка заблокирована, двойной клик не шлёт два запроса.
  const onSubmit = handleSubmit(async (values) => {
    try {
      await loginMutation.mutateAsync(values);
    } catch (error) {
      setServerErrors(error, setError, {
        fields: ['email', 'password'],
        // Одна общая ошибка, а не «неверный пароль» на поле: сервер намеренно не говорит,
        // что именно не так, чтобы по ответу нельзя было перебором искать существующие email.
        codes: { 'invalid-credentials': { message: 'Invalid email or password.' } },
      });
      return;
    }
    // replace: страница входа не остаётся в истории — «Назад» не вернёт на форму.
    // Проверка redirectTo здесь, а не там, где он записан в URL: параметр мог подделать кто угодно.
    await navigate(safeRedirectTarget(redirectTo), { replace: true });
  });

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6">
      <h1 className="text-2xl font-semibold">Log in</h1>
      {/* noValidate: проверки делает схема — сообщения одинаковые во всех браузерах и совпадают
          с серверными правилами, а не со встроенными подсказками браузера. */}
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-col gap-4">
        <FormError message={errors.root?.server?.message} />
        <FormField label="Email" error={errors.email?.message}>
          {(control) => (
            <Input type="email" autoComplete="email" {...control} {...register('email')} />
          )}
        </FormField>
        <FormField label="Password" error={errors.password?.message}>
          {(control) => (
            <Input
              type="password"
              autoComplete="current-password"
              {...control}
              {...register('password')}
            />
          )}
        </FormField>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
      <p className="text-sm text-slate-600">
        No account? {/* redirectTo едет дальше: после регистрации пользователь попадёт туда же. */}
        <Link to={{ pathname: '/register', search: searchParams.toString() }} className="underline">
          Sign up
        </Link>
      </p>
    </div>
  );
}
