import type { Metadata } from "next";
import PageHead from "@/components/PageHead";
import { team, dot } from "@/lib/data";
export const metadata: Metadata = { title: "Team" };

export default function Team() {
  return (
    <>
      <PageHead
        title="Meet the team"
        sub="Students who run the chapter, led by our GDG on Campus Lead."
      />
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-16 sm:grid-cols-2 lg:grid-cols-3">
        {team.map((m, i) => (
          <article key={i} className="rounded-2xl border border-black/10 p-6">
            <div
              className={`flex size-20 items-center justify-center rounded-full text-3xl font-semibold text-white ${dot[m.color]}`}
            >
              {m.name[0]}
            </div>
            <h2 className="mt-5 text-xl font-semibold">{m.name}</h2>
            <p className="text-mute">{m.role}</p>
          </article>
        ))}
      </div>
    </>
  );
}
