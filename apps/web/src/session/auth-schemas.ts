import { z } from 'zod';

// Схемы повторяют правила DTO бэкенда (apps/api/src/auth/dto). Клиентская валидация — это UX:
// мгновенная ошибка без запроса к серверу. Защиту даёт только сервер: запрос можно отправить
// мимо формы (curl, DevTools), поэтому DTO проверяет всё заново.
// Разошлись правила — не страшно: сервер вернёт validation-error, и форма покажет его на поле.

// Email обрезаем до проверки формата, как @Transform(toNormalizedEmail) на сервере: пробел,
// попавший при копировании, не должен давать «неверный email». pipe запускает z.email(),
// только если предыдущие проверки прошли, — пользователь видит одну ошибку, а не три.
const email = z
  .string()
  .trim()
  .min(1, 'Enter your email')
  .max(254, 'Email must be at most 254 characters');

/** Вход: правила мягче, чем у регистрации, — как LoginDto (см. комментарий там). */
export const loginSchema = z.object({
  // Без проверки формата: кривой адрес просто не найдётся, сервер ответит invalid-credentials.
  email,
  // Без минимальной длины: правила сложности могут ужесточиться, а старые пароли — остаться.
  password: z
    .string()
    .min(1, 'Enter your password')
    .max(128, 'Password must be at most 128 characters'),
});

export const registerSchema = z.object({
  email: email.pipe(z.email({ error: 'Enter a valid email' })),
  // Пароль не обрезаем: пробелы по краям — часть пароля (RegisterDto тоже их сохраняет).
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
  name: z.string().trim().min(1, 'Enter your name').max(100, 'Name must be at most 100 characters'),
});

// input — то, что в полях формы, output — то, что уходит на сервер (после trim).
// Здесь они совпадают по форме, но zodResolver различает их, и это правильно.
export type LoginValues = z.input<typeof loginSchema>;
export type RegisterValues = z.input<typeof registerSchema>;
