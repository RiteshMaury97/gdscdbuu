"use client";

import { useState } from "react";
import FileDropzone from "@/components/FileDropzone";
import ImageKitImage from "@/components/ImageKitImage";
import type { StoredImage } from "@/lib/imagekit/types";
import { slugify } from "@/lib/events";
import { saveEvent } from "../actions";
import type { MasterDataItem } from "@/lib/master-data";

type Values = Record<string, unknown> & { cover?: StoredImage };
const presets = [
  { name: "Blue", value: "#4285f4", className: "bg-gblue" },
  { name: "Red", value: "#ea4335", className: "bg-gred" },
  { name: "Yellow", value: "#fbbc04", className: "bg-gyellow" },
  { name: "Green", value: "#34a853", className: "bg-ggreen" },
];
const colorForLegacy = (value: string) =>
  ({ blue: "#4285f4", red: "#ea4335", yellow: "#fbbc04", green: "#34a853" })[
    value as "blue" | "red" | "yellow" | "green"
  ] ?? "#4285f4";

export default function EventForm({
  id,
  initial = {},
  eventTypes,
  eventModes,
}: {
  id?: string;
  initial?: Values;
  eventTypes: MasterDataItem[];
  eventModes: MasterDataItem[];
}) {
  const [title, setTitle] = useState(String(initial.title ?? ""));
  const [slug, setSlug] = useState(String(initial.slug ?? ""));
  const [editedSlug, setEditedSlug] = useState(Boolean(initial.slug));
  const [summary, setSummary] = useState(String(initial.summary ?? ""));
  const [description, setDescription] = useState(
    String(initial.description ?? ""),
  );
  const [tags, setTags] = useState(
    Array.isArray(initial.tags) ? initial.tags.map(String).join(", ") : "",
  );
  const [type, setType] = useState(
    String(initial.type ?? eventTypes[0]?.value ?? ""),
  );
  const [mode, setMode] = useState(
    String(initial.mode ?? eventModes[0]?.value ?? "offline"),
  );
  const [startAt, setStartAt] = useState(String(initial.startAt ?? ""));
  const [accent, setAccent] = useState(
    String(initial.accent ?? colorForLegacy(String(initial.color ?? "blue"))),
  );
  const [cover, setCover] = useState<StoredImage | undefined>(initial.cover);
  const [registrationLink, setRegistrationLink] = useState(
    String(initial.registrationLink ?? ""),
  );
  const [error, setError] = useState("");
  const tagCount = tags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean).length;
  const onlineVisible = mode === "online" || mode === "hybrid";
  const venueVisible = mode !== "online";
  const summaryLimitReached = summary.length > 160;
  const formClass =
    "mt-1.5 w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-sm text-ink outline-none focus-visible:outline-2 focus-visible:outline-gblue";
  const sectionClass =
    "rounded-2xl border border-line bg-card p-5 shadow-sm sm:p-6";
  const sectionTitle =
    "mb-5 flex items-center gap-2.5 text-lg font-semibold text-ink";

  return (
    <form
      action={async (form) => {
        setError("");
        try {
          await saveEvent(form);
        } catch (cause) {
          if (
            cause &&
            typeof cause === "object" &&
            "digest" in cause &&
            String(cause.digest).startsWith("NEXT_REDIRECT")
          )
            throw cause;
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not save this event.",
          );
        }
      }}
      className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]"
    >
      <div
        aria-hidden="true"
        className="col-span-full grid h-1 grid-cols-4 overflow-hidden rounded-full"
      >
        <span className="bg-gblue" />
        <span className="bg-gred" />
        <span className="bg-gyellow" />
        <span className="bg-ggreen" />
      </div>
      <input type="hidden" name="id" value={id ?? ""} />
      <input
        type="hidden"
        name="cover"
        value={cover ? JSON.stringify(cover) : ""}
      />
      <div className="space-y-4">
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-gred/10 p-4 text-sm text-gred"
          >
            {error}
          </p>
        )}

        <section className={sectionClass}>
          <h2 className={sectionTitle}>
            <span className="size-2.5 rounded-full bg-gblue" />
            Basic information
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-ink">
              Title <span className="text-gred">*</span>
              <input
                required
                minLength={3}
                maxLength={100}
                name="title"
                value={title}
                onChange={(event) => {
                  const next = event.target.value;
                  setTitle(next);
                  if (!editedSlug) setSlug(slugify(next));
                }}
                className={formClass}
              />
            </label>
            <label className="text-sm font-medium text-ink">
              Slug{" "}
              <span className="block text-xs font-normal text-mute">
                /events/{slug || "event-name"}
              </span>
              <input
                name="slug"
                value={slug}
                onChange={(event) => {
                  const next = event.target.value;
                  setEditedSlug(Boolean(next));
                  setSlug(slugify(next));
                }}
                className={formClass}
              />
            </label>
            <label className="text-sm font-medium text-ink sm:col-span-2">
              Short summary{" "}
              <span
                className={`float-right text-xs font-normal ${summaryLimitReached ? "text-gred" : "text-mute"}`}
              >
                {summary.length}/160
              </span>
              <textarea
                name="summary"
                maxLength={160}
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                rows={2}
                className={formClass}
              />
            </label>
            <label className="text-sm font-medium text-ink sm:col-span-2">
              Description{" "}
              <span className="block text-xs font-normal text-mute">
                Markdown is supported
              </span>
              <textarea
                name="description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={6}
                placeholder="Tell people what they will learn or do."
                className={formClass}
              />
            </label>
            <label className="text-sm font-medium text-ink">
              Event type
              <select
                name="type"
                value={type}
                onChange={(event) => setType(event.target.value)}
                className={formClass}
              >
                {eventTypes.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-ink">
              Tags{" "}
              <span className="block text-xs font-normal text-mute">
                Comma separated · {tagCount}/8
              </span>
              <input
                name="tags"
                value={tags}
                onChange={(event) => setTags(event.target.value)}
                aria-invalid={tagCount > 8}
                className={formClass}
              />
              {tagCount > 8 && (
                <span role="alert" className="mt-1 block text-xs text-gred">
                  Remove {tagCount - 8} tag{tagCount - 8 === 1 ? "" : "s"}{" "}
                  before saving.
                </span>
              )}
            </label>
            <div className="sm:col-span-2">
              <span className="text-sm font-medium text-ink">Card accent</span>
              <div className="mt-2 flex flex-wrap items-center gap-2.5">
                {presets.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    aria-label={`${preset.name} card accent`}
                    aria-pressed={accent.toLowerCase() === preset.value}
                    onClick={() => setAccent(preset.value)}
                    className={`size-8 rounded-full ${preset.className} ring-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gblue ${accent.toLowerCase() === preset.value ? "ring-2 ring-ink" : ""}`}
                  />
                ))}
                <label className="flex items-center gap-2 text-xs text-mute">
                  Custom color
                  <input
                    type="color"
                    name="accent"
                    value={accent}
                    onChange={(event) => setAccent(event.target.value)}
                    aria-label="Choose custom card accent"
                    className="size-10 cursor-pointer rounded-lg border border-line bg-card p-1"
                  />
                </label>
                <code className="text-xs uppercase text-mute">{accent}</code>
              </div>
            </div>
          </div>
        </section>

        <section className={sectionClass}>
          <h2 className={sectionTitle}>
            <span className="size-2.5 rounded-full bg-gred" />
            Date and place
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-ink">
              Starts
              <input
                type="datetime-local"
                name="startAt"
                value={startAt}
                onChange={(event) => setStartAt(event.target.value)}
                className={formClass}
              />
            </label>
            <label className="text-sm font-medium text-ink">
              Ends
              <input
                type="datetime-local"
                name="endAt"
                defaultValue={String(initial.endAt ?? "")}
                className={formClass}
              />
            </label>
            <label className="text-sm font-medium text-ink">
              Time zone
              <input
                name="timeZone"
                defaultValue={String(initial.timeZone ?? "Asia/Kolkata")}
                className={formClass}
              />
            </label>
            <label className="text-sm font-medium text-ink">
              Mode
              <select
                name="mode"
                value={mode}
                onChange={(event) => setMode(event.target.value)}
                className={formClass}
              >
                {eventModes.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            {venueVisible && (
              <>
                <label className="text-sm font-medium text-ink">
                  Venue name
                  <input
                    name="venueName"
                    defaultValue={String(
                      (initial.venue as { name?: string })?.name ?? "",
                    )}
                    className={formClass}
                  />
                </label>
                <label className="text-sm font-medium text-ink">
                  Venue address
                  <input
                    name="venueAddress"
                    defaultValue={String(
                      (initial.venue as { address?: string })?.address ?? "",
                    )}
                    className={formClass}
                  />
                </label>
                <label className="text-sm font-medium text-ink sm:col-span-2">
                  Map link
                  <input
                    name="mapUrl"
                    type="url"
                    defaultValue={String(
                      (initial.venue as { mapUrl?: string })?.mapUrl ?? "",
                    )}
                    placeholder="https://maps.google.com/…"
                    className={formClass}
                  />
                </label>
              </>
            )}
            {onlineVisible && (
              <>
                <label className="text-sm font-medium text-ink">
                  Online platform
                  <input
                    name="platform"
                    defaultValue={String(
                      (initial.online as { platform?: string })?.platform ?? "",
                    )}
                    placeholder="Google Meet, Zoom…"
                    className={formClass}
                  />
                </label>
                <label className="text-sm font-medium text-ink">
                  Online event link
                  <input
                    name="onlineUrl"
                    type="url"
                    defaultValue={String(
                      (initial.online as { url?: string })?.url ?? "",
                    )}
                    placeholder="https://"
                    className={formClass}
                  />
                </label>
              </>
            )}
          </div>
        </section>

        <section className={sectionClass}>
          <h2 className={sectionTitle}>
            <span className="size-2.5 rounded-full bg-gyellow" />
            Cover image
          </h2>
          <p className="mb-4 -mt-3 text-sm text-mute">
            Required before publishing. Recommended aspect ratio: 16:9.
          </p>
          <FileDropzone
            folder="/gdg-dbuu/events"
            fileName={`${slug || "event"}-cover`}
            label="Upload cover image"
            value={cover}
            onUploaded={setCover}
          />
          {cover && (
            <button
              type="button"
              onClick={() => setCover(undefined)}
              className="mt-3 text-sm font-medium text-gred"
            >
              Remove cover
            </button>
          )}
        </section>

        <section className={sectionClass}>
          <h2 className={sectionTitle}>
            <span className="size-2.5 rounded-full bg-ggreen" />
            Registration and visibility
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-ink sm:col-span-2">
              Registration link{" "}
              <span className="block text-xs font-normal text-mute">
                Optional. Visitors will use this link to register.
              </span>
              <input
                type="url"
                name="registrationLink"
                value={registrationLink}
                onChange={(event) => setRegistrationLink(event.target.value)}
                placeholder="https://"
                className={formClass}
              />
            </label>
            <label className="flex items-start gap-2 text-sm text-ink">
              <input
                type="checkbox"
                name="registrationOpen"
                defaultChecked={
                  initial.registration
                    ? Boolean((initial.registration as { open?: boolean }).open)
                    : true
                }
                className="mt-0.5 accent-gblue"
              />
              Registration is open
            </label>
            <label className="flex items-start gap-2 text-sm text-ink">
              <input
                type="checkbox"
                name="waitlist"
                defaultChecked={Boolean(
                  (initial.registration as { waitlist?: boolean })?.waitlist,
                )}
                className="mt-0.5 accent-gblue"
              />
              Enable waitlist
            </label>
            <label className="flex items-start gap-2 text-sm text-ink">
              <input
                type="checkbox"
                name="requireApproval"
                defaultChecked={Boolean(
                  (initial.registration as { requireApproval?: boolean })
                    ?.requireApproval,
                )}
                className="mt-0.5 accent-gblue"
              />
              Require approval
            </label>
            <label className="flex items-start gap-2 text-sm text-ink">
              <input
                type="checkbox"
                name="featured"
                defaultChecked={Boolean(initial.featured)}
                className="mt-0.5 accent-gblue"
              />
              Feature on home page
            </label>
            <label className="text-sm font-medium text-ink">
              Capacity{" "}
              <span className="text-xs font-normal text-mute">Optional</span>
              <input
                type="number"
                min="1"
                name="capacity"
                defaultValue={String(
                  (initial.registration as { capacity?: number })?.capacity ??
                    "",
                )}
                className={formClass}
              />
            </label>
            <label className="text-sm font-medium text-ink">
              Registration closes
              <input
                type="datetime-local"
                name="closesAt"
                defaultValue={String(
                  (initial.registration as { closesAt?: string })?.closesAt ??
                    "",
                )}
                className={formClass}
              />
            </label>
          </div>
        </section>

        <div className="flex flex-wrap gap-3 pb-2">
          <button
            type="submit"
            name="intent"
            value="draft"
            className="rounded-full border border-line bg-card px-5 py-2.5 text-sm font-semibold text-ink hover:bg-wash"
          >
            Save draft
          </button>
          <button
            type="submit"
            name="intent"
            value="publish"
            className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue hover:opacity-90"
          >
            Publish event
          </button>
        </div>
      </div>

      <aside aria-label="Event card preview" className="lg:sticky lg:top-6">
        <div className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm">
          <div
            className="relative aspect-video overflow-hidden"
            style={{ backgroundColor: accent }}
          >
            {cover?.url ? (
              <ImageKitImage
                src={cover.url}
                alt="Event cover preview"
                width={1200}
                height={675}
                className="size-full object-cover"
              />
            ) : (
              <div className="grid size-full place-items-center text-sm font-medium text-on-blue">
                Cover image preview
              </div>
            )}
          </div>
          <div className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gblue">
              {(eventTypes.find((item) => item.value === type)?.label ??
                type) ||
                "Event"}{" "}
              · {mode}
            </p>
            <h2 className="mt-2 text-xl font-bold text-ink">
              {title || "Event title"}
            </h2>
            <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-sm text-mute">
              {summary || "Your short summary appears here."}
            </p>
            <p className="mt-4 text-xs text-mute">
              {startAt
                ? new Date(startAt).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })
                : "Date to be announced"}
            </p>
            <div className="mt-4 border-t border-line pt-3">
              <p className="text-xs font-medium text-mute">Public event link</p>
              <p className="mt-1 break-all text-sm text-gblue">
                /events/{slug || "event-name"}
              </p>
            </div>
          </div>
        </div>
        <p className="mt-3 text-xs leading-5 text-mute">
          This preview updates as you edit the event. Drafts are only visible to
          staff.
        </p>
      </aside>
    </form>
  );
}
