export default function TeamLoading() {
  return (
    <div
      aria-label="Loading team"
      className="mx-auto grid max-w-6xl grid-cols-2 justify-items-center gap-6 px-4 py-12 lg:grid-cols-3 lg:gap-10"
      role="status"
    >
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          className="size-36 animate-pulse rounded-full bg-wash sm:size-56"
        />
      ))}
      <span className="sr-only">Loading team members…</span>
    </div>
  );
}
