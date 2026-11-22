import type { ComponentProps } from 'react';

type ButtonProps = ComponentProps<'button'>;

// Базовая кнопка. Пропсы — те же, что у <button>: компонент только добавляет стили и не прячет
// нативное поведение (disabled, onClick, aria-*). Вариант пока один; новые — когда понадобятся.
export function Button({ type = 'button', className = '', ...props }: ButtonProps) {
  return (
    <button
      // type="button" по умолчанию: у <button> внутри <form> нативный дефолт — submit, и любая
      // вспомогательная кнопка («показать пароль») отправляла бы форму. Submit указывается явно.
      type={type}
      className={`inline-flex items-center justify-center rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}
