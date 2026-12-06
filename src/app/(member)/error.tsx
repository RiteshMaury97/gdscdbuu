"use client";
export default function MemberError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl px-5 py-24 text-center">
      <h1 className="text-2xl font-semibold">We couldn’t load this page</h1>
      <p className="mt-2 text-mute">Try again in a moment.</p>
      <button
        onClick={reset}
        className="mt-6 rounded-full bg-gblue px-5 py-2 text-on-blue"
      >
        Try again
      </button>
    </div>
  );
}
