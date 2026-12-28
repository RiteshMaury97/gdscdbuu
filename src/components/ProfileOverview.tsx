import Link from "next/link";
import type { ReactNode } from "react";
import ImageKitImage from "@/components/ImageKitImage";
import type { UserProfile } from "@/lib/profile";
import type { MasterDataItem } from "@/lib/master-data";

type EventInfo = { id: string; title: string; date: string; tag: string };
type ChecklistItem = { label: string; done: boolean };

type ProfileOverviewProps = {
  profile: UserProfile;
  roleLabel: string;
  memberSince: string;
  events: EventInfo[];
  interestOptions: MasterDataItem[];
  completion: number;
  checklist: ChecklistItem[];
  shareMessage: string;
  deleting: boolean;
  onEdit: () => void;
  onShare: () => void;
  onLogout: () => void;
  onDelete: () => void;
};

const statColors = [
  "border-gblue",
  "border-gred",
  "border-gyellow",
  "border-ggreen",
];
const checklistColors = [
  { border: "border-gblue", fill: "bg-gblue" },
  { border: "border-gred", fill: "bg-gred" },
  { border: "border-gyellow", fill: "bg-gyellow" },
  { border: "border-ggreen", fill: "bg-ggreen" },
];

function Card({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-card p-5 sm:p-6">
      <h2 className="mb-4 flex items-center justify-between text-lg font-semibold text-ink">
        {title}
        {action}
      </h2>
      {children}
    </section>
  );
}

function AddButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-sm font-medium text-gblue hover:underline focus-visible:rounded-sm"
    >
      Add
    </button>
  );
}

function DetailRow({
  label,
  value,
  onEdit,
}: {
  label: string;
  value?: string;
  onEdit: () => void;
}) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 border-t border-line py-3 first:border-t-0">
      <span className="text-sm text-mute">{label}</span>
      {value ? (
        <span
          className="max-w-[65%] truncate text-right text-sm text-ink"
          title={value}
        >
          {value}
        </span>
      ) : (
        <AddButton onClick={onEdit} />
      )}
    </div>
  );
}

export default function ProfileOverview({
  profile,
  roleLabel,
  memberSince,
  events,
  interestOptions,
  completion,
  checklist,
  shareMessage,
  deleting,
  onEdit,
  onShare,
  onLogout,
  onDelete,
}: ProfileOverviewProps) {
  const radius = 29;
  const circumference = 2 * Math.PI * radius;
  const courseLine = [
    profile.course,
    profile.branch,
    profile.year ? `Year ${profile.year}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <section className="overflow-hidden rounded-3xl border border-line bg-card">
        <div className="flex h-24 sm:h-32" aria-hidden="true">
          <span className="flex-1 bg-gblue" />
          <span className="flex-1 bg-gred" />
          <span className="flex-1 bg-gyellow" />
          <span className="flex-1 bg-ggreen" />
        </div>
        <div className="flex flex-col gap-4 px-5 pb-6 sm:flex-row sm:items-end sm:px-8">
          <div className="-mt-12 flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-card bg-gblue text-3xl font-semibold text-on-blue sm:size-28">
            {profile.photoURL ? (
              <ImageKitImage
                src={profile.photoURL}
                alt={`Profile photo of ${profile.displayName}`}
                width={112}
                height={112}
                className="size-full object-cover"
              />
            ) : (
              profile.displayName.trim().slice(0, 1).toUpperCase() || "?"
            )}
          </div>
          <div className="min-w-0 flex-1 sm:pb-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="break-words text-2xl font-semibold text-ink sm:text-3xl">
                {profile.displayName || "Add your name"}
              </h1>
              <span className="rounded-full bg-gblue/10 px-3 py-1 text-xs font-semibold text-gblue">
                {roleLabel}
              </span>
            </div>
            <p className="mt-1 text-sm text-mute">
              GDG on Campus DBUU member since {memberSince}
            </p>
            {courseLine ? (
              <p className="mt-1 text-sm text-ink">{courseLine}</p>
            ) : (
              <button
                type="button"
                onClick={onEdit}
                className="mt-1 text-sm font-medium text-gblue hover:underline"
              >
                + Add your course and year
              </button>
            )}
          </div>
          <div className="flex shrink-0 gap-2 sm:pb-1">
            <button
              type="button"
              onClick={onShare}
              className="rounded-full border border-line px-4 py-2.5 text-sm font-medium text-ink hover:bg-wash"
            >
              Share
            </button>
            <button
              type="button"
              onClick={onEdit}
              className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue hover:opacity-90"
            >
              Edit profile
            </button>
          </div>
        </div>
      </section>

      {shareMessage && (
        <p role="status" className="text-sm text-ggreen">
          {shareMessage}
        </p>
      )}

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [String(profile.eventsAttended.length), "Events attended"],
          [String(profile.certificates.length), "Certificates"],
          ["0", "Projects"],
          [memberSince, "Member since"],
        ].map(([value, label], index) => (
          <div
            key={label}
            className={`rounded-2xl border border-line border-t-4 bg-card p-4 ${statColors[index]}`}
          >
            <dd className="truncate text-xl font-semibold text-ink sm:text-2xl">
              {value}
            </dd>
            <dt className="mt-1 text-sm text-mute">{label}</dt>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="flex flex-col gap-4">
          <Card
            title="About"
            action={
              <button
                type="button"
                onClick={onEdit}
                className="text-sm font-medium text-gblue hover:underline"
              >
                Edit
              </button>
            }
          >
            {profile.bio ? (
              <p className="whitespace-pre-wrap text-sm leading-6 text-ink/85">
                {profile.bio}
              </p>
            ) : (
              <button
                type="button"
                onClick={onEdit}
                className="w-full rounded-xl border border-dashed border-line p-4 text-left text-sm leading-6 text-mute hover:bg-wash"
              >
                Tell the chapter who you are. A short bio helps teammates find
                you.
                <span className="mt-2 block font-medium text-gblue">
                  Add a bio
                </span>
              </button>
            )}
            <h3 className="mb-2 mt-5 text-sm font-medium text-mute">Skills</h3>
            <ul className="flex flex-wrap gap-2">
              {profile.skills.map((skill) => (
                <li
                  key={skill}
                  className="rounded-full bg-gblue/10 px-3 py-1 text-sm text-gblue"
                >
                  {skill}
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={onEdit}
                  className="rounded-full border border-line px-3 py-1 text-sm text-mute hover:bg-wash"
                >
                  + Add skill
                </button>
              </li>
            </ul>
            <h3 className="mb-2 mt-5 text-sm font-medium text-mute">
              Interests
            </h3>
            <ul className="flex flex-wrap gap-2">
              {(profile.interests.length
                ? profile.interests
                : interestOptions
                    .filter((item) => item.on !== false)
                    .map((item) => item.value)
              ).map((interest) => (
                <li
                  key={interest}
                  className={`rounded-full border px-3 py-1 text-sm ${profile.interests.includes(interest) ? "border-ggreen/40 bg-ggreen/10 text-ggreen" : "border-line text-mute"}`}
                >
                  {interestOptions.find((item) => item.value === interest)
                    ?.label ?? interest}
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={onEdit}
                  className="rounded-full border border-line px-3 py-1 text-sm text-gblue hover:bg-wash"
                >
                  + Choose interests
                </button>
              </li>
            </ul>
          </Card>

          <Card
            title="Education"
            action={
              <button
                type="button"
                onClick={onEdit}
                className="text-sm font-medium text-gblue hover:underline"
              >
                Edit
              </button>
            }
          >
            <div className="grid gap-x-6 sm:grid-cols-2">
              <DetailRow
                label="Course"
                value={profile.course}
                onEdit={onEdit}
              />
              <DetailRow
                label="Branch"
                value={profile.branch}
                onEdit={onEdit}
              />
              <DetailRow
                label="Year"
                value={profile.year ? `Year ${profile.year}` : ""}
                onEdit={onEdit}
              />
              <DetailRow
                label="Section"
                value={profile.section}
                onEdit={onEdit}
              />
            </div>
            <DetailRow
              label="Enrollment number"
              value={profile.enrollmentNo}
              onEdit={onEdit}
            />
          </Card>

          <Card title="Activity">
            <div className="grid gap-3 sm:grid-cols-2">
              <Link
                href="/my-events"
                className="rounded-xl border border-dashed border-line p-4 hover:bg-wash"
              >
                <h3 className="text-sm font-medium text-ink">
                  Events attended
                </h3>
                {events.length ? (
                  <ul className="mt-3 space-y-3">
                    {events.slice(0, 3).map((event) => (
                      <li key={event.id}>
                        <p className="text-sm text-ink">{event.title}</p>
                        <p className="mt-1 text-xs text-mute">
                          {event.date || event.tag}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-mute">
                    Events you attend will appear here.
                  </p>
                )}
              </Link>
              <Link
                href="/my-certificates"
                className="rounded-xl border border-dashed border-line p-4 hover:bg-wash"
              >
                <h3 className="text-sm font-medium text-ink">Certificates</h3>
                {profile.certificates.length ? (
                  <ul className="mt-3 space-y-3">
                    {profile.certificates
                      .slice(0, 3)
                      .map((certificate, index) => (
                        <li key={`${certificate.title}-${index}`}>
                          <p className="text-sm text-ink">
                            {certificate.title}
                          </p>
                          <p className="mt-1 text-xs text-mute">
                            {certificate.date}
                          </p>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-mute">
                    Your certificates will appear here.
                  </p>
                )}
              </Link>
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card title="Profile strength">
            <div className="flex items-center gap-4">
              <svg
                className="size-20 shrink-0 -rotate-90"
                viewBox="0 0 72 72"
                role="img"
                aria-label={`Profile strength ${completion}%`}
              >
                <circle
                  cx="36"
                  cy="36"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  className="text-line"
                />
                <circle
                  cx="36"
                  cy="36"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={`${(circumference * completion) / 100} ${circumference}`}
                  className={
                    completion < 40
                      ? "text-gred"
                      : completion < 80
                        ? "text-gyellow"
                        : "text-ggreen"
                  }
                />
              </svg>
              <div>
                <p className="text-2xl font-semibold text-ink">{completion}%</p>
                <p className="text-sm text-mute">
                  {completion === 100
                    ? "Your profile is complete"
                    : "Complete the steps to finish"}
                </p>
              </div>
            </div>
            <ul className="mt-4 divide-y divide-line">
              {checklist.map((item, index) => (
                <li
                  key={item.label}
                  className="flex items-center gap-3 py-3 text-sm"
                >
                  <span
                    aria-hidden="true"
                    className={`size-3.5 shrink-0 rounded-full border-2 ${checklistColors[index % checklistColors.length].border} ${item.done ? checklistColors[index % checklistColors.length].fill : ""}`}
                  />
                  <span
                    className={
                      item.done ? "text-mute line-through" : "text-ink"
                    }
                  >
                    {item.label}
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Contact">
            <DetailRow label="Email" value={profile.email} onEdit={onEdit} />
            <DetailRow label="Phone" value={profile.phone} onEdit={onEdit} />
          </Card>

          <Card title="Links">
            {(
              [
                ["GitHub", profile.github],
                ["LinkedIn", profile.linkedin],
                ["Portfolio", profile.portfolio],
              ] as const
            ).map(([label, value]) => (
              <div
                key={label}
                className="flex min-w-0 items-center justify-between gap-3 border-t border-line py-3 first:border-t-0"
              >
                <span className="text-sm text-mute">{label}</span>
                {value ? (
                  <a
                    href={value}
                    target="_blank"
                    rel="noreferrer"
                    className="max-w-[65%] truncate text-right text-sm text-gblue hover:underline"
                  >
                    {value.replace(/^https?:\/\//, "")}
                  </a>
                ) : (
                  <AddButton onClick={onEdit} />
                )}
              </div>
            ))}
          </Card>

          <Card title="Account">
            <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
              <div>
                <p className="text-sm font-medium text-ink">Newsletter</p>
                <p className="text-sm text-mute">
                  {profile.newsletter ? "Subscribed" : "Turned off"}
                </p>
              </div>
              <Link
                href="/settings#notifications"
                className="text-sm font-medium text-gblue hover:underline"
              >
                Manage
              </Link>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onLogout}
                className="text-sm font-medium text-gblue hover:underline"
              >
                Log out
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={onDelete}
                className="text-sm font-medium text-gred hover:underline disabled:opacity-50"
              >
                {deleting ? "Deleting…" : "Delete account"}
              </button>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
