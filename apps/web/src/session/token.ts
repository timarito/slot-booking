// Access-токен живёт только в памяти вкладки — в переменной модуля, а не в localStorage или
// sessionStorage. Внедрённый через XSS скрипт прочитал бы хранилище одной строкой и унёс токен
// на свой сервер. Из памяти его тоже можно использовать, пока скрипт работает на странице,
// но не вынести и не переиспользовать после закрытия вкладки. Цена: после перезагрузки токена
// нет, и сессию восстанавливает refresh по httpOnly-cookie (подзадача 3).
//
// Обычный модуль, а не Zustand: из токена ничего не рендерится, подписки не нужны.

let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string): void {
  accessToken = token;
}

export function clearAccessToken(): void {
  accessToken = null;
}
