import { useId } from "react";
import type { TeamLabelPosition } from "@/lib/team";

const paths: Record<TeamLabelPosition, string> = {
  "top-left": "M 30 45 A 117 117 0 0 1 120 3",
  "top-right": "M 120 3 A 117 117 0 0 1 210 45",
  left: "M 20 196 A 117 117 0 0 1 20 104",
  right: "M 220 104 A 117 117 0 0 1 220 196",
  "bottom-left": "M 36 203 A 117 117 0 0 0 120 237",
  "bottom-right": "M 120 237 A 117 117 0 0 0 204 203",
};

export default function CurvedLabel({
  name,
  position,
}: {
  name: string;
  position: TeamLabelPosition;
}) {
  const id = `team-label-${useId().replace(/:/g, "")}`;
  const textLength = Math.max(54, Math.min(122, name.length * 7.1));

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 240"
      className="pointer-events-none absolute inset-0 hidden h-full w-full text-ink sm:block"
    >
      <defs>
        <path id={id} d={paths[position]} />
      </defs>
      <text
        fill="currentColor"
        fontSize="13"
        fontWeight="500"
        letterSpacing="0.06em"
        textAnchor="middle"
        textLength={textLength}
        lengthAdjust="spacingAndGlyphs"
      >
        <textPath href={`#${id}`} startOffset="50%">
          {name}
        </textPath>
      </text>
    </svg>
  );
}
