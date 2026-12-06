export default function MyCertificatesLoading() {
  return (
    <section aria-busy="true" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <p role="status" className="sr-only">Loading your certificates…</p>
      <div className="h-9 w-64 animate-pulse rounded-lg bg-wash" />
      <div className="mt-3 h-5 w-96 max-w-full animate-pulse rounded-lg bg-wash" />
      <div className="mt-7 h-28 animate-pulse rounded-2xl bg-wash" />
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((item) => <div key={item} className="overflow-hidden rounded-2xl border border-border bg-white">
          <div className="aspect-[1.4] animate-pulse bg-wash" />
          <div className="space-y-3 p-4"><div className="h-5 w-2/3 animate-pulse rounded bg-wash" /><div className="h-4 w-1/2 animate-pulse rounded bg-wash" /></div>
        </div>)}
      </div>
    </section>
  );
}
