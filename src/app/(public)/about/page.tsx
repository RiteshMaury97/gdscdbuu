import type { Metadata } from "next";
import PageHead from "@/components/PageHead";
export const metadata: Metadata = { title: "About" };

const blocks = [
  {
    t: "Who we are",
    d: "A student-led chapter of Google Developer Groups on Campus at DBUU. We are developers, designers and curious beginners learning together.",
    c: "border-gblue",
  },
  {
    t: "What we do",
    d: "Workshops, study jams, speaker sessions, hackathons and peer-led project groups across web, mobile, cloud and AI.",
    c: "border-gred",
  },
  {
    t: "Why join",
    d: "You get hands-on experience, a network of builders, and a team that helps you ship projects you can show to recruiters.",
    c: "border-gyellow",
  },
  {
    t: "Our values",
    d: "Be open, be kind, share what you learn. Everyone is welcome, whatever their branch or skill level.",
    c: "border-ggreen",
  },
];

export default function About() {
  return (
    <>
      <PageHead
        title="About us"
        sub="A community for students who want to learn by building."
      />
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-16 md:grid-cols-2">
        {blocks.map((b) => (
          <article
            key={b.t}
            className={`rounded-2xl border-l-8 bg-wash p-8 ${b.c}`}
          >
            <h2 className="text-2xl font-semibold">{b.t}</h2>
            <p className="mt-3 text-mute">{b.d}</p>
          </article>
        ))}
      </div>
    </>
  );
}
