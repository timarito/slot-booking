import type { ComponentProps } from 'react';

type InputProps = ComponentProps<'input'>;

// Базовое поле ввода. В React 19 ref — обычный проп функционального компонента, forwardRef
// больше не нужен: `{...register('email')}` из React Hook Form передаёт ref, и он доходит
// до <input> через `...props`. RHF через этот ref читает значение и ставит фокус на ошибку.
// https://react.dev/blog/2024/12/05/react-19#ref-as-a-prop
export function Input({ className = '', ...props }: InputProps) {
  return (
    <input
      // aria-invalid ставит FormField; стиль ошибки привязан к нему же, а не к отдельному пропу:
      // один источник правды и для экранного диктора, и для внешнего вида.
      className={`block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 aria-[invalid=true]:border-red-600 aria-[invalid=true]:focus:ring-red-600 disabled:bg-slate-100 ${className}`}
      {...props}
    />
  );
}
