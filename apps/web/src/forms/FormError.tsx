// Общая ошибка формы (не привязанная к полю). role="alert": появление текста диктор
// объявляет сразу, без перевода фокуса.
export function FormError({ message }: { message: string | undefined }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
      {message}
    </p>
  );
}
