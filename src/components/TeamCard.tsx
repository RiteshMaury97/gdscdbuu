import Link from "next/link";
import ImageKitImage from "@/components/ImageKitImage";
import CurvedLabel from "@/components/CurvedLabel";
import type { TeamColor, TeamLabelPosition } from "@/lib/team";

const colorStyles: Record<TeamColor, { background: string; initial: string }> =
  {
    blue: { background: "bg-gblue", initial: "text-on-blue" },
    red: { background: "bg-gred", initial: "text-on-red" },
    yellow: { background: "bg-gyellow", initial: "text-on-yellow" },
    green: { background: "bg-ggreen", initial: "text-on-ink" },
    pink: { background: "bg-gpink", initial: "text-ink" },
    deep: { background: "bg-gdeep", initial: "text-on-ink" },
  };

const blurPlaceholder =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8'%3E%3Crect width='8' height='8' fill='%23dfe3e7'/%3E%3C/svg%3E";

export type TeamCardProps = {
  name: string;
  role: string;
  color: TeamColor;
  labelPosition?: TeamLabelPosition;
  labelIndex?: number;
  photoUrl?: string | null;
  photoFocus?: { x: number; y: number };
  href?: string;
  priority?: boolean;
  lead?: boolean;
  showSrOnly?: boolean;
};

const fallbackPositions: TeamLabelPosition[] = [
  "top-left",
  "top-right",
  "left",
  "right",
  "bottom-left",
  "bottom-right",
];

export default function TeamCard({
  name,
  role,
  color,
  labelPosition,
  labelIndex = 0,
  photoUrl,
  photoFocus = { x: 50, y: 50 },
  href,
  priority = false,
  lead = false,
  showSrOnly = true,
}: TeamCardProps) {
  const colors = colorStyles[color];
  const customColor = /^#[\da-f]{6}$/i.test(color);
  const hex = customColor ? color : undefined;
  const foreground = hex
    ? (() => {
        const channels = hex.slice(1).match(/.{2}/g)?.map((part) => parseInt(part, 16)) ?? [0, 0, 0];
        const luminance = channels
          .map((channel) => {
            const value = channel / 255;
            return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
          })
          .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
        return luminance > 0.179 ? "#202124" : "#ffffff";
      })()
    : undefined;
  const resolvedLabelPosition =
    labelPosition ?? fallbackPositions[labelIndex % fallbackPositions.length];
  const content = (
    <>
      <div
        className={`team-card-canvas ${lead ? "team-card-canvas-lead" : ""}`}
      >
        <div
          style={hex ? { backgroundColor: hex } : undefined}
          className={`team-card-frame rounded-full ${customColor ? "" : colors.background} transition-transform duration-200 group-hover:scale-[1.04] group-focus-visible:scale-[1.04] motion-reduce:group-hover:scale-100 motion-reduce:group-focus-visible:scale-100`}
        >
          {photoUrl ? (
            <div className="absolute inset-[6%] overflow-hidden rounded-full">
              <ImageKitImage
                src={photoUrl}
                alt={`Portrait of ${name}`}
                fill
                sizes={
                  lead
                    ? "(max-width: 640px) 140px, (max-width: 1023px) 172px, (max-width: 1279px) 185px, 204px"
                    : "(max-width: 640px) 123px, (max-width: 1023px) 160px, (max-width: 1279px) 169px, 183px"
                }
                priority={priority}
                placeholder="blur"
                blurDataURL={blurPlaceholder}
                style={{ objectPosition: `${photoFocus.x}% ${photoFocus.y}%` }}
                className="object-cover grayscale contrast-105 transition-[filter] duration-200 group-hover:grayscale-[.6] group-focus-visible:grayscale-[.6] motion-reduce:transition-none"
              />
            </div>
          ) : (
            <span
              aria-hidden="true"
              style={foreground ? { color: foreground } : undefined}
              className={`flex size-full items-center justify-center text-6xl font-semibold ${customColor ? "" : colors.initial}`}
            >
              {name.trim().charAt(0).toUpperCase() || "?"}
            </span>
          )}
        </div>
        <div className="team-card-label-layer transition-transform duration-200 group-hover:rotate-[4deg] group-focus-visible:rotate-[4deg] motion-reduce:group-hover:rotate-0 motion-reduce:group-focus-visible:rotate-0">
          <CurvedLabel
            name={name}
            position={resolvedLabelPosition}
            lead={lead}
          />
        </div>
      </div>
      <span
        className="team-card-mobile-copy mt-2 text-center text-[15px] font-medium text-ink"
        aria-hidden="true"
      >
        <span className="team-card-mobile-name">{name}</span>
        <span className="team-card-mobile-role block text-[13px] font-normal text-mute">
          {role}
        </span>
      </span>
      {showSrOnly && (
        <span className="sr-only">
          {name}, {role}
        </span>
      )}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        aria-label={`View ${name}'s profile, ${role}`}
        className="group block rounded-2xl p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
      >
        {content}
      </Link>
    );
  }

  return <div className="group block rounded-2xl p-1">{content}</div>;
}
