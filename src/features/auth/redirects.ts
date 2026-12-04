/** Only same-site paths are allowed as post-login destinations (no open redirects). */
export const safeReturnTo = (value: string | null | undefined, fallback = '/me'): string =>
  value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : fallback;
