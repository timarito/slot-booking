import { type ReactNode, useId } from 'react';

/** Атрибуты, которые FormField передаёт полю ввода, чтобы связать его с подписью и ошибкой. */
export interface FieldControlProps {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

interface FormFieldProps {
  label: string;
  error?: string | undefined;
  /** Render prop: FormField знает id и состояние ошибки, а какое поле рендерить — решает вызывающий. */
  children: (control: FieldControlProps) => ReactNode;
}

// Подпись + поле + текст ошибки, связанные для скринридеров:
// - <label htmlFor> — клик по подписи фокусирует поле, диктор читает подпись;
// - aria-invalid — диктор объявляет поле невалидным;
// - aria-describedby — после подписи диктор читает текст ошибки.
// Render prop, а не cloneElement: связь явная и типизированная, а cloneElement неявно
// подменяет пропсы ребёнка (react.dev считает его legacy API).
// https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-invalid
export function FormField({ label, error, children }: FormFieldProps) {
  // useId: стабильный уникальный id, одинаковый на сервере и клиенте; две формы на странице
  // не получат одинаковых id, как было бы с id="email".
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': error ? errorId : undefined,
      })}
      {error && (
        <p id={errorId} className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
