export default function PageHead({
  title,
  sub,
}: {
  title: string;
  sub: string;
}) {
  return (
    <section className="border-b border-black/10 bg-wash">
      <div className="mx-auto max-w-6xl px-5 py-16">
        <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
          {title}
        </h1>
        <p className="mt-3 max-w-xl text-lg text-mute">{sub}</p>
      </div>
    </section>
  );
}
