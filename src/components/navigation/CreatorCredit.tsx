/** Project credit, shown on every page. Please keep it when you fork CommitVerse. */
export const CREATOR = {
  name: 'Joseph Muvevi',
  github: 'https://github.com/mutua-muvevi',
  repository: 'https://github.com/mutua-muvevi/CommitVerse',
} as const;

export const CreatorCredit = ({ className = '' }: { className?: string }) => (
  <a
    href={CREATOR.github}
    target="_blank"
    rel="noopener noreferrer"
    className={`text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white ${className}`}
  >
    Created by <span className="font-semibold">{CREATOR.name}</span>
  </a>
);
