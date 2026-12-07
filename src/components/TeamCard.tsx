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
  labelPosition: TeamLabelPosition;
  photoUrl?: string | null;
  photoFocus?: { x: number; y: number };
  href?: string;
  priority?: boolean;
  lead?: boolean;
  showSrOnly?: boolean;
};

export default function TeamCard({
  name,
  role,
  color,
  labelPosition,
  photoUrl,
  photoFocus = { x: 50, y: 50 },
  href,
  priority = false,
  lead = false,
  showSrOnly = true,
}: TeamCardProps) {
  const colors = colorStyles[color];
  const content = (
    <>
      <div
        className={`relative mx-auto aspect-square ${lead ? "w-40 sm:w-64" : "w-36 sm:w-56"}`}
      >
        <div
          className={`absolute inset-[6%] overflow-hidden rounded-full ${colors.background} transition-transform duration-200 group-hover:scale-[1.04] group-focus-visible:scale-[1.04] motion-reduce:group-hover:scale-100 motion-reduce:group-focus-visible:scale-100`}
        >
          {photoUrl ? (
            <ImageKitImage
              src={photoUrl}
              alt={`Portrait of ${name}`}
              fill
              sizes={
                lead
                  ? "(max-width: 639px) 150px, 240px"
                  : "(max-width: 639px) 130px, 210px"
              }
              priority={priority}
              placeholder="blur"
              blurDataURL={blurPlaceholder}
              style={{ objectPosition: `${photoFocus.x}% ${photoFocus.y}%` }}
              className="object-cover grayscale contrast-105 transition-[filter] duration-200 group-hover:grayscale-[.6] group-focus-visible:grayscale-[.6] motion-reduce:transition-none"
            />
          ) : (
            <span
              aria-hidden="true"
              className={`flex size-full items-center justify-center text-6xl font-semibold ${colors.initial}`}
            >
              {name.trim().charAt(0).toUpperCase() || "?"}
            </span>
          )}
        </div>
        <div className="absolute inset-0 transition-transform duration-200 group-hover:rotate-[4deg] group-focus-visible:rotate-[4deg] motion-reduce:group-hover:rotate-0 motion-reduce:group-focus-visible:rotate-0">
          <CurvedLabel name={name} position={labelPosition} />
        </div>
      </div>
      <span
        className="mt-2 block text-center text-sm font-medium text-ink sm:hidden"
        aria-hidden="true"
      >
        {name}
        <span className="block text-xs font-normal text-mute">{role}</span>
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
