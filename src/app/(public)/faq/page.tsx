import type { Metadata } from "next";
import Link from "next/link";
import FaqList from "@/components/FaqList";
import { faqCategories, faqs } from "@/lib/data";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Quick answers about GDG on Campus DBUU.",
};

export default function FAQPage() {
  return (
    <>
      <FaqList items={faqs} categories={faqCategories} />

      <section className="mx-auto max-w-6xl px-5 pb-8 sm:px-6 sm:pb-12">
        <div className="overflow-hidden rounded-3xl border border-line bg-card">
          <div className="grid h-1.5 grid-cols-4" aria-hidden="true">
            <span className="bg-gblue" />
            <span className="bg-gred" />
            <span className="bg-gyellow" />
            <span className="bg-ggreen" />
          </div>
          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div>
              <h2 className="text-lg font-semibold text-ink">
                Still have a question?
              </h2>
              <p className="mt-1 text-mute">
                Ask the team at an event, or get in touch with a team member.
              </p>
            </div>
            <Link
              href="/team"
              className="inline-flex shrink-0 items-center justify-center rounded-full bg-gblue px-6 py-3 font-medium text-on-blue hover:bg-gblue/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
            >
              Contact the team
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
