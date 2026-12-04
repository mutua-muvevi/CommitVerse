import Link from 'next/link';

/** Signed-in controls: manage repository access and disconnect (revokes the token). */
export const AccountControls = ({ manageUrl }: { manageUrl: string }) => (
  <div className="flex items-center gap-1.5">
    <a
      href={manageUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded-lg px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10"
      title="Choose which repositories CommitVerse can read"
    >
      Repository access ↗
    </a>
    <form action="/api/auth/github/logout" method="post">
      <button
        type="submit"
        className="rounded-lg px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
      >
        Disconnect
      </button>
    </form>
  </div>
);

/** Call to action shown next to public data. */
export const ConnectPrivateLink = ({ className = '' }: { className?: string }) => (
  <Link
    href="/connect"
    className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-amber-700 hover:bg-amber-400/10 dark:text-amber-300 ${className}`}
  >
    <svg viewBox="0 0 20 20" className="size-3.5" fill="currentColor" aria-hidden>
      <path d="M10 2a4 4 0 0 0-4 4v2H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-1V6a4 4 0 0 0-4-4Zm-2 6V6a2 2 0 1 1 4 0v2H8Z" />
    </svg>
    Connect private repositories
  </Link>
);
