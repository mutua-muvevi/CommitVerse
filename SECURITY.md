# Security policy

CommitVerse handles GitHub data and, in future releases, temporary GitHub
authorisation. Security reports are taken seriously.

## Reporting a vulnerability

Please **do not open a public issue**. Use GitHub's private vulnerability
reporting on this repository (Security → Report a vulnerability). You will get
an acknowledgement within a few days.

## Principles the code follows

- GitHub tokens are only ever used on the server; they are never sent to the browser.
- Secrets live in environment variables and are never committed.
- Only the minimum, read-only GitHub permissions are requested.
- Temporary session data is not persisted longer than necessary.
- External data is validated (Zod) before use.
