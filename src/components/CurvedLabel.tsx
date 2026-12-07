import { useId } from "react";
import type { TeamLabelPosition } from "@/lib/team";

type Direction = "clockwise" | "counterclockwise";

export function arcPath(
  cx: number,
  cy: number,
  radius: number,
  centerAngleDeg: number,
  spanDeg: number,
  direction: Direction,
) {
  const halfSpan = spanDeg / 2;
  const startAngle =
    centerAngleDeg +
    (direction === "clockwise" ? -halfSpan : halfSpan);
  const endAngle =
    centerAngleDeg +
    (direction === "clockwise" ? halfSpan : -halfSpan);
  const point = (angle: number) => {
    const radians = (angle * Math.PI) / 180;
    return {
      x: cx + radius * Math.sin(radians),
      y: cy - radius * Math.cos(radians),
    };
  };
  const start = point(startAngle);
  const end = point(endAngle);
  const sweepFlag = direction === "clockwise" ? 1 : 0;
  const largeArcFlag = spanDeg > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArcFlag} ${sweepFlag} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

const positions: Record<
  TeamLabelPosition,
  { angle: number; direction: Direction; span: number; bottom?: boolean }
> = {
  "top-right": { angle: 35, direction: "clockwise", span: 70 },
  "top-left": { angle: -35, direction: "clockwise", span: 70 },
  right: { angle: 90, direction: "clockwise", span: 60 },
  left: { angle: -90, direction: "clockwise", span: 60 },
  "bottom-right": {
    angle: 145,
    direction: "counterclockwise",
    span: 70,
    bottom: true,
  },
  "bottom-left": {
    angle: -145,
    direction: "counterclockwise",
    span: 70,
    bottom: true,
  },
};

const center = 160;
const circleRadius = 112;
const gap = 2;
const baseFontSize = 17;

function fittedText(name: string, radius: number, minimumSpan: number) {
  const textWidth = name.length * baseFontSize * 0.62;
  const span = Math.max(
    minimumSpan,
    (textWidth / radius) * (180 / Math.PI) * 1.12,
  );
  return { label: name, fontSize: baseFontSize, span };
}

export default function CurvedLabel({
  name,
  position,
  lead = false,
}: {
  name: string;
  position: TeamLabelPosition;
  lead?: boolean;
}) {
  const id = `team-label-${useId().replace(/:/g, "")}`;
  const { angle, direction, span, bottom } = positions[position];
  const radius =
    circleRadius + 4 * Number(lead) +
    gap +
    baseFontSize * 0.8 +
    (bottom ? baseFontSize * 0.9 : 0);
  const { label, fontSize, span: labelSpan } = fittedText(name, radius, span);
  const path = arcPath(center, center, radius, angle, labelSpan, direction);

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 320 320"
      preserveAspectRatio="xMidYMid meet"
      className="team-curved-label pointer-events-none absolute inset-0 h-full w-full overflow-visible text-ink"
    >
      <title>{name}</title>
      <defs>
        <path id={id} d={path} />
      </defs>
      <text
        fill="currentColor"
        fontSize={fontSize}
        fontWeight="500"
        letterSpacing="0.06em"
        textAnchor="middle"
        textRendering="geometricPrecision"
        style={{
          paintOrder: "stroke",
          stroke: "var(--paper)",
          strokeWidth: 3,
          strokeLinejoin: "round",
        }}
      >
        <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
          {label}
        </textPath>
      </text>
    </svg>
  );
}
