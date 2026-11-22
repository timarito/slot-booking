import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '../api';

/** Как показать ошибку с конкретным `code`: на поле или общей ошибкой формы. */
export interface CodeMapping<Values extends FieldValues> {
  field?: Path<Values>;
  message: string;
}

export interface ServerErrorOptions<Values extends FieldValues> {
  /** Поля формы. Ошибка validation-error по полю не из списка уходит в общую ошибку формы. */
  fields: readonly Path<Values>[];
  /** Сообщения для известных кодов ошибок (spec.md, раздел 7). */
  codes?: Partial<Record<string, CodeMapping<Values>>>;
}

// Ключ общей ошибки формы. В RHF ошибки `root.*` не привязаны к полю и сбрасываются при
// следующей отправке — то, что нужно для «неверный email или пароль».
// https://react-hook-form.com/docs/useform/seterror
export const FORM_ERROR = 'root.server';

const FALLBACK_MESSAGE = 'Something went wrong. Please try again.';
const NETWORK_MESSAGE = 'Could not reach the server. Check your connection and try again.';

/**
 * Переводит ошибку запроса (Problem Details, RFC 9457) в ошибки React Hook Form.
 * Решение принимается по `code`, а не по тексту или статусу: текст может поменяться,
 * а один статус (409) значит разное в разных эндпоинтах.
 *
 * - `validation-error` → каждая запись `errors[]` на своё поле;
 * - код из `codes` → на указанное поле или общей ошибкой;
 * - всё остальное → общая ошибка формы с нейтральным текстом.
 */
export function setServerErrors<Values extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<Values>,
  { fields, codes = {} }: ServerErrorOptions<Values>,
): void {
  if (!(error instanceof ApiError)) {
    // fetch отклоняется с TypeError, когда ответа нет вовсе: сеть, CORS, сервер лежит.
    setError(FORM_ERROR, {
      type: 'network',
      message: error instanceof TypeError ? NETWORK_MESSAGE : FALLBACK_MESSAGE,
    });
    return;
  }

  if (error.code === 'validation-error' && error.problem?.errors?.length) {
    const unmatched: string[] = [];
    const seen = new Set<string>();
    for (const { field, message } of error.problem.errors) {
      // Сравнение со списком — заодно сужение типа: строка с сервера становится Path<Values>.
      const known = fields.find((name) => name === field);
      if (known) {
        // У поля может быть несколько ошибок, RHF хранит одну на поле — показываем первую.
        if (!seen.has(known)) {
          seen.add(known);
          setError(known, { type: 'server', message });
        }
      } else {
        unmatched.push(message);
      }
    }
    if (unmatched.length > 0) {
      setError(FORM_ERROR, { type: 'server', message: unmatched.join(' ') });
    }
    return;
  }

  const mapping = codes[error.code];
  if (mapping?.field) {
    // Фокус на поле с ошибкой: пользователь сразу может исправить, диктор прочитает ошибку.
    setError(mapping.field, { type: 'server', message: mapping.message }, { shouldFocus: true });
    return;
  }
  setError(FORM_ERROR, { type: 'server', message: mapping?.message ?? FALLBACK_MESSAGE });
}
