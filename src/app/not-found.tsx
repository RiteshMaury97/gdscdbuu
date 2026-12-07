import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-5 py-16">
      <section className="w-full max-w-lg rounded-2xl border border-line bg-card p-8 text-center shadow-sm">
        <p className="text-sm font-semibold text-gblue">GDG on Campus DBUU</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">
          Page not found
        </h1>
        <p className="mt-3 text-mute">
          That page may have moved or no longer exists.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-full bg-gblue px-6 py-3 font-medium text-on-blue hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
        >
          Go to home
        </Link>
      </section>
    </main>
  );
}
