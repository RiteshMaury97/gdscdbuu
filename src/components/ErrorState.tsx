"use client";

type ErrorStateProps = {
  onRetry: () => void;
};

export default function ErrorState({ onRetry }: ErrorStateProps) {
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-5 py-16">
      <section className="w-full max-w-lg rounded-2xl border border-line bg-card p-8 text-center shadow-sm">
        <p className="text-sm font-semibold text-gblue">GDG on Campus DBUU</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">
          Something went wrong
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-mute">
          We couldn’t load this page. Try again in a moment.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 rounded-full bg-gblue px-6 py-3 font-medium text-on-blue hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
        >
          Try again
        </button>
      </section>
    </main>
  );
}
