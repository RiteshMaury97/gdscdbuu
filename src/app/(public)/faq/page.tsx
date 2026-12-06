import type { Metadata } from "next";
import PageHead from "@/components/PageHead";
import { faqs } from "@/lib/data";
export const metadata: Metadata = { title: "FAQ" };

export default function FAQ() {
  return (
    <>
      <PageHead
        title="Frequently asked questions"
        sub="Can’t find your answer? Ask us at any event."
      />
      <div className="mx-auto max-w-3xl space-y-3 px-5 py-16">
        {faqs.map((f) => (
          <details
            key={f.q}
            className="group rounded-2xl border border-black/10 p-5 open:bg-wash"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between font-medium">
              {f.q}
              <span
                className="text-2xl text-gblue transition-transform group-open:rotate-45"
                aria-hidden
              >
                +
              </span>
            </summary>
            <p className="mt-3 text-mute">{f.a}</p>
          </details>
        ))}
      </div>
    </>
  );
}
