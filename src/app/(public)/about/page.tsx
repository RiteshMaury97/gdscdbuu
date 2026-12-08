import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Code2, Mic, Trophy, UsersRound, Wrench } from "lucide-react";
import Brackets from "@/components/Brackets";
import FeatureTile from "@/components/FeatureTile";
import {
  aboutFeatures,
  aboutPath,
  aboutReasons,
  aboutValues,
} from "@/lib/data";

export const metadata: Metadata = {
  title: "About",
  description:
    "GDG on Campus DBUU is a student-led community where developers, designers and beginners learn by building.",
};

const featureIcons = {
  workshop: Wrench,
  book: BookOpen,
  mic: Mic,
  trophy: Trophy,
  people: UsersRound,
  code: Code2,
} as const;

const valueTones = {
  blue: "bg-gblue/10 text-gblue",
  red: "bg-gred/10 text-gred",
  yellow: "bg-gyellow/15 text-ink",
  green: "bg-ggreen/10 text-ggreen",
} as const;

const pathTones = {
  blue: "border-gblue",
  red: "border-gred",
  yellow: "border-gyellow",
  green: "border-ggreen",
} as const;

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-12 px-5 py-8 sm:space-y-16 sm:px-6 sm:py-12">
      <header className="flex items-center justify-between gap-6 rounded-3xl border border-line bg-card px-6 py-9 sm:px-10 sm:py-12">
        <div>
          <p className="text-sm text-mute">About GDG on Campus DBUU</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">
            A community for students who learn by building.
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-mute">
            Developers, designers and curious beginners, learning Google
            technologies together.
          </p>
        </div>
        <Brackets className="hidden h-16 shrink-0 sm:block md:h-20" />
      </header>

      <section className="grid gap-3 md:grid-cols-[200px_minmax(0,1fr)] md:gap-8">
        <h2 className="pt-1 text-sm font-medium text-mute">Who we are</h2>
        <p className="max-w-4xl text-xl leading-relaxed text-ink sm:text-2xl">
          A student-led chapter of Google Developer Groups on Campus at DBUU. We
          are developers, designers and curious beginners learning together.
        </p>
      </section>

      <section aria-labelledby="what-we-do">
        <h2 id="what-we-do" className="mb-4 text-2xl font-semibold text-ink">
          What we do
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {aboutFeatures.map((feature) => {
            const Icon = featureIcons[feature.icon];
            return (
              <FeatureTile
                key={feature.title}
                title={feature.title}
                text={feature.text}
                tone={feature.tone}
                icon={<Icon className="size-5" strokeWidth={1.9} />}
              />
            );
          })}
        </div>
      </section>

      <section aria-labelledby="why-join">
        <h2 id="why-join" className="mb-4 text-2xl font-semibold text-ink">
          Why join
        </h2>
        <ul className="grid gap-6 md:grid-cols-3 md:gap-8">
          {aboutReasons.map((reason) => (
            <li key={reason.number}>
              <span
                className={`block text-4xl font-semibold ${reason.color}`}
                aria-hidden="true"
              >
                {reason.number}
              </span>
              <h3 className="mt-2 font-semibold text-ink">{reason.title}</h3>
              <p className="mt-1 text-mute">{reason.description}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="our-values">
        <h2 id="our-values" className="mb-4 text-2xl font-semibold text-ink">
          Our values
        </h2>
        <ul className="flex flex-wrap gap-3">
          {aboutValues.map((value) => (
            <li
              key={value.label}
              className={`rounded-full px-5 py-2.5 text-sm font-medium ${valueTones[value.tone]}`}
            >
              {value.label}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-mute">
          Whatever your branch or skill level.
        </p>
      </section>

      <section aria-labelledby="your-path">
        <h2 id="your-path" className="mb-4 text-2xl font-semibold text-ink">
          Your path here
        </h2>
        <ol className="grid gap-5 sm:grid-cols-2 md:grid-cols-4">
          {aboutPath.map((step, index) => (
            <li
              key={step.title}
              className={`border-t-4 pt-3 ${pathTones[step.tone]}`}
            >
              <span className="text-xs text-mute">Step {index + 1}</span>
              <h3 className="font-semibold text-ink">{step.title}</h3>
              <p className="mt-1 text-sm text-mute">{step.description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-3xl border border-line bg-wash p-6 sm:p-8 md:p-10">
        <h2 className="text-2xl font-semibold text-ink md:text-3xl">
          Ready to build with us?
        </h2>
        <p className="mt-1 text-mute">It&apos;s free for every DBUU student.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href="/login"
            className="rounded-full bg-gyellow px-6 py-2.5 font-medium text-on-yellow hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
          >
            Join the community
          </Link>
          <Link
            href="/events"
            className="rounded-full border border-line px-6 py-2.5 font-medium text-ink hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
          >
            See upcoming events
          </Link>
        </div>
      </section>
    </div>
  );
}
