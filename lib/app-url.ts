/** APP_URL without a trailing slash (so `${appUrl()}/path` never has `//`), or undefined when unset. */
export function appUrl(): string | undefined {
  return process.env.APP_URL?.replace(/\/+$/, "") || undefined;
}
