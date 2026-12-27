/** The clinic's sign: a cross in a square, with a small light. */
export function Logo() {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
      className="size-7 shrink-0"
    >
      <rect x="1" y="1" width="26" height="26" rx="4" strokeWidth="1.5" />
      <path d="M14 7V21M7 14H21" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="20.5" cy="7.5" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}
