// The four-colour bracket mark: our one signature element.
export default function Brackets({
  className = "h-10",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 60"
      className={className}
      aria-hidden="true"
      fill="none"
      strokeWidth="9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M28 8 8 30l20 22" stroke="var(--color-gblue)" />
      <path d="M46 8 38 52" stroke="var(--color-gred)" />
      <path d="M74 8 82 52" stroke="var(--color-gyellow)" />
      <path d="M92 8l20 22-20 22" stroke="var(--color-ggreen)" />
    </svg>
  );
}
