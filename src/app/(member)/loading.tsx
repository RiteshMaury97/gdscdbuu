export default function MemberLoading() {
  return (
    <div
      className="min-h-screen bg-wash"
      role="status"
      aria-label="Loading member area"
    >
      <div className="h-16 animate-pulse border-b border-border bg-card" />
      <div className="mx-auto max-w-6xl space-y-4 px-5 py-10">
        <div className="h-9 w-56 animate-pulse rounded-xl bg-card" />
        <div className="h-48 animate-pulse rounded-2xl bg-card" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="h-36 animate-pulse rounded-2xl bg-card" />
          <div className="h-36 animate-pulse rounded-2xl bg-card" />
        </div>
      </div>
    </div>
  );
}
