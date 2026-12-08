"use client";

import { useId, useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Faq, FaqCategory } from "@/lib/data";

const accents: Record<FaqCategory, { border: string; text: string }> = {
  General: { border: "border-l-gblue", text: "text-gblue" },
  Joining: { border: "border-l-gred", text: "text-gred" },
  Events: { border: "border-l-gyellow", text: "text-gyellow" },
  Certificates: { border: "border-l-ggreen", text: "text-ggreen" },
};

export default function FaqList({
  items,
  categories,
}: {
  items: Faq[];
  categories: FaqCategory[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FaqCategory | "All">("All");
  const [openQuestion, setOpenQuestion] = useState<string | null>(null);
  const id = useId();

  const visibleItems = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return items.filter((item) => {
      const matchesCategory = category === "All" || item.category === category;
      const matchesQuery =
        !normalizedQuery ||
        `${item.q} ${item.a} ${item.category}`
          .toLocaleLowerCase()
          .includes(normalizedQuery);
      return matchesCategory && matchesQuery;
    });
  }, [category, items, query]);

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-6 sm:py-12">
      <header className="rounded-3xl border border-line bg-card px-6 py-9 sm:px-10 sm:py-12">
        <h1 className="text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
          How can we help?
        </h1>
        <p className="mt-2 text-lg text-mute">
          Quick answers about GDG on Campus DBUU.
        </p>
        <label htmlFor={`${id}-search`} className="sr-only">
          Search questions
        </label>
        <div className="relative mt-6">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-mute"
          />
          <input
            id={`${id}-search`}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpenQuestion(null);
            }}
            placeholder="Search questions"
            className="w-full rounded-xl border border-line bg-paper py-3 pl-12 pr-4 text-ink outline-none placeholder:text-mute focus-visible:border-gblue focus-visible:ring-2 focus-visible:ring-gblue/20"
          />
        </div>
      </header>

      <div
        role="group"
        aria-label="Filter questions by topic"
        className="mt-6 flex gap-2 overflow-x-auto pb-1"
      >
        {(["All", ...categories] as const).map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={category === item}
            onClick={() => {
              setCategory(item);
              setOpenQuestion(null);
            }}
            className={`shrink-0 rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${category === item ? "border-gblue bg-gblue/10 text-gblue" : "border-line text-ink hover:bg-wash"}`}
          >
            {item}
          </button>
        ))}
      </div>

      <ul className="mt-6 space-y-3">
        {visibleItems.map((item, index) => {
          const questionId = `${id}-question-${index}`;
          const answerId = `${id}-answer-${index}`;
          const expanded = openQuestion === questionId;
          const accent = accents[item.category];

          return (
            <li
              key={`${item.category}-${item.q}`}
              className={`overflow-hidden rounded-2xl border border-line border-l-4 bg-card ${accent.border}`}
            >
              <h2>
                <button
                  id={questionId}
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={answerId}
                  onClick={() => setOpenQuestion(expanded ? null : questionId)}
                  className="flex min-h-16 w-full items-center justify-between gap-4 px-4 py-4 text-left sm:px-6"
                >
                  <span className="flex min-w-0 items-baseline gap-x-3 gap-y-1 max-sm:flex-wrap">
                    <span className="text-sm text-mute">{item.category}</span>
                    <span className="text-base font-semibold text-ink sm:text-lg">
                      {item.q}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`shrink-0 text-2xl font-medium leading-none transition-transform motion-reduce:transition-none ${accent.text} ${expanded ? "rotate-45" : ""}`}
                  >
                    +
                  </span>
                </button>
              </h2>
              <div
                id={answerId}
                role="region"
                aria-labelledby={questionId}
                hidden={!expanded}
                className="px-4 pb-5 text-sm leading-relaxed text-mute sm:px-6 sm:pl-[6.5rem] sm:text-base"
              >
                {item.a}
              </div>
            </li>
          );
        })}
      </ul>

      {visibleItems.length === 0 && (
        <p
          role="status"
          className="rounded-2xl border border-line bg-card px-5 py-10 text-center text-mute"
        >
          No answers found. Try different words or ask us below.
        </p>
      )}
    </div>
  );
}
