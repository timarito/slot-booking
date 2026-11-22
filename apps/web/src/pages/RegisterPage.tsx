import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button } from '../components/ui/Button';
import { FormField } from '../components/ui/FormField';
import { Input } from '../components/ui/Input';
import { FormError } from '../forms/FormError';
import { setServerErrors } from '../forms/server-errors';
import { useRegister } from '../session/auth-mutations';
import { type RegisterValues, registerSchema } from '../session/auth-schemas';
import { safeRedirectTarget } from '../session/redirect-target';

// Устройство то же, что у LoginPage (комментарии там); здесь — только отличия.
export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirectTo');
  const navigate = useNavigate();
  const registerMutation = useRegister();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await registerMutation.mutateAsync(values);
    } catch (error) {
      setServerErrors(error, setError, {
        fields: ['name', 'email', 'password'],
        // На поле, а не общей ошибкой: исправить нужно именно email.
        codes: {
          'email-taken': {
            field: 'email',
            message: 'This email is already registered. Try logging in.',
          },
        },
      });
      return;
    }
    await navigate(safeRedirectTarget(redirectTo), { replace: true });
  });

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6">
      <h1 className="text-2xl font-semibold">Sign up</h1>
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-col gap-4">
        <FormError message={errors.root?.server?.message} />
        <FormField label="Name" error={errors.name?.message}>
          {(control) => <Input autoComplete="name" {...control} {...register('name')} />}
        </FormField>
        <FormField label="Email" error={errors.email?.message}>
          {(control) => (
            <Input type="email" autoComplete="email" {...control} {...register('email')} />
          )}
        </FormField>
        <FormField label="Password" error={errors.password?.message}>
          {(control) => (
            <Input
              type="password"
              // new-password: менеджер паролей предложит сгенерировать пароль, а не подставит старый.
              autoComplete="new-password"
              {...control}
              {...register('password')}
            />
          )}
        </FormField>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Signing up…' : 'Sign up'}
        </Button>
      </form>
      <p className="text-sm text-slate-600">
        Already have an account?{' '}
        <Link to={{ pathname: '/login', search: searchParams.toString() }} className="underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
