export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type ApiResultOk<T> = { ok: true; data: T };
export type ApiResultErr = { ok: false; error: string };
