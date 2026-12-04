/** GitHub usernames: alphanumeric and single hyphens, 1–39 characters, no leading or trailing hyphen. */
export const GITHUB_LOGIN_PATTERN = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

export const isValidLogin = (login: string): boolean => GITHUB_LOGIN_PATTERN.test(login);

/** Accepts "octocat", "@octocat" or a profile URL and returns the bare login, or null. */
export const parseLogin = (input: string): string | null => {
  const trimmed = input.trim().replace(/^@/, '');
  const fromUrl = trimmed.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#]+)/i);
  const login = fromUrl ? fromUrl[1]! : trimmed;
  return isValidLogin(login) ? login : null;
};
