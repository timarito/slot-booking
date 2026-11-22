/**
 * Куда вести после входа: значение `redirectTo`, если это путь внутри приложения, иначе `/`.
 *
 * Зачем: `redirectTo` приходит из адресной строки, а её может составить кто угодно. Без проверки
 * ссылка `/login?redirectTo=https://evil.example` после настоящего входа на настоящем сайте
 * уводит пользователя на фишинговую копию — open redirect (CWE-601).
 *
 * Проверка через URL, а не через startsWith('/'): браузер считает `//evil.example` и
 * `/\evil.example` ссылками на другой хост, хотя обе начинаются с `/`. Пусть адрес разберёт
 * тот же парсер, что и браузер, а мы сравним origin.
 * https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html
 */
export function safeRedirectTarget(
  redirectTo: string | null,
  origin: string = window.location.origin,
): string {
  if (!redirectTo) {
    return '/';
  }
  let url: URL;
  try {
    url = new URL(redirectTo, origin);
  } catch {
    return '/';
  }
  if (url.origin !== origin) {
    return '/';
  }
  // Из разобранного URL, а не исходную строку: в navigate уходит нормализованный путь.
  return url.pathname + url.search + url.hash;
}
