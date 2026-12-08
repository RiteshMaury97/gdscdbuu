import type { ReactNode } from "react";

const tones = {
  blue: "bg-gblue/10 text-gblue",
  red: "bg-gred/10 text-gred",
  yellow: "bg-gyellow/15 text-ink",
  green: "bg-ggreen/10 text-ggreen",
} as const;

export default function FeatureTile({
  icon,
  title,
  text,
  tone = "blue",
}: {
  icon: ReactNode;
  title: string;
  text: string;
  tone?: keyof typeof tones;
}) {
  return (
    <article className="rounded-2xl border border-line bg-card p-5">
      <span
        className={`mb-3 grid size-11 place-items-center rounded-xl ${tones[tone]}`}
        aria-hidden="true"
      >
        {icon}
      </span>
      <h3 className="font-semibold text-ink">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-mute">{text}</p>
    </article>
  );
}
