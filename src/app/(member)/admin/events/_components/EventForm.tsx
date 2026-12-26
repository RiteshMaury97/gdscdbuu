"use client";

import { useState } from "react";
import FileDropzone from "@/components/FileDropzone";
import type { StoredImage } from "@/lib/imagekit/types";
import { slugify } from "@/lib/events";
import { saveEvent } from "../actions";
import type { MasterDataItem } from "@/lib/master-data";

// Firestore event values include nested objects (cover, venue, registration),
// so the index signature must allow values beyond plain form fields.
type Values = Record<string, unknown> & { cover?: StoredImage };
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
  const [cover, setCover] = useState<StoredImage | undefined>(initial.cover);
  const [error, setError] = useState("");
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
      className="space-y-7"
    >
      <input type="hidden" name="id" value={id ?? ""} />
      <input
        type="hidden"
        name="cover"
        value={cover ? JSON.stringify(cover) : ""}
      />
      {error && (
        <p role="alert" className="rounded-xl bg-gred/10 p-4 text-sm text-gred">
          {error}
        </p>
      )}
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-7">
        <h2 className="text-lg font-semibold">Basic information</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <label className="grid gap-2 text-sm font-medium">
            Title <span className="text-gred">*</span>
            <input
              required
              minLength={3}
              maxLength={100}
              name="title"
              value={title}
              onChange={(e) => {
                const next = e.target.value;
                setTitle(next);
                if (!editedSlug) setSlug(slugify(next));
              }}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Slug{" "}
            <span className="text-xs font-normal text-mute">
              /events/{slug || "event-name"}
            </span>
            <input
              required
              name="slug"
              value={slug}
              onChange={(e) => {
                setEditedSlug(true);
                setSlug(slugify(e.target.value));
              }}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium sm:col-span-2">
            Short summary{" "}
            <span className="text-xs font-normal text-mute">
              {summary.length}/160
            </span>
            <textarea
              required
              maxLength={160}
              name="summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              rows={2}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium sm:col-span-2">
            Description{" "}
            <textarea
              name="description"
              defaultValue={String(initial.description ?? "")}
              rows={7}
              placeholder="Markdown is supported"
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Event type
            <select
              name="type"
              defaultValue={String(initial.type ?? eventTypes[0]?.value ?? "")}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            >
              {eventTypes.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Tags{" "}
            <span className="text-xs font-normal text-mute">
              Comma separated, up to 8
            </span>
            <input
              name="tags"
              defaultValue={
                Array.isArray(initial.tags) ? initial.tags.join(", ") : ""
              }
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Card accent
            <select
              name="color"
              defaultValue={String(initial.color ?? "blue")}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            >
              {["blue", "red", "yellow", "green"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-7">
        <h2 className="text-lg font-semibold">Date and place</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <label className="grid gap-2 text-sm font-medium">
            Starts{" "}
            <input
              required
              type="datetime-local"
              name="startAt"
              defaultValue={String(initial.startAt ?? "")}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Ends{" "}
            <input
              required
              type="datetime-local"
              name="endAt"
              defaultValue={String(initial.endAt ?? "")}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Time zone
            <input
              name="timeZone"
              defaultValue={String(initial.timeZone ?? "Asia/Kolkata")}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Mode
            <select
              name="mode"
              defaultValue={String(initial.mode ?? eventModes[0]?.value ?? "")}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            >
              {eventModes.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Venue name
            <input
              name="venueName"
              defaultValue={String(
                (initial.venue as { name?: string })?.name ?? "",
              )}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Venue address
            <input
              name="venueAddress"
              defaultValue={String(
                (initial.venue as { address?: string })?.address ?? "",
              )}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Map link
            <input
              name="mapUrl"
              type="url"
              defaultValue={String(
                (initial.venue as { mapUrl?: string })?.mapUrl ?? "",
              )}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Online platform
            <input
              name="platform"
              defaultValue={String(
                (initial.online as { platform?: string })?.platform ?? "",
              )}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium sm:col-span-2">
            Online event link
            <input
              name="onlineUrl"
              type="url"
              defaultValue={String(
                (initial.online as { url?: string })?.url ?? "",
              )}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            />
          </label>
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-7">
        <h2 className="text-lg font-semibold">Cover image</h2>
        <p className="mb-4 mt-1 text-sm text-mute">
          Required before publishing. Recommended 16:9.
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
            className="mt-3 text-sm text-gred"
          >
            Remove cover
          </button>
        )}
      </section>
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-7">
        <h2 className="text-lg font-semibold">Registration and visibility</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              name="registrationOpen"
              defaultChecked={
                initial.registration
                  ? Boolean((initial.registration as { open?: boolean }).open)
                  : true
              }
            />
            Registration is open
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              name="waitlist"
              defaultChecked={Boolean(
                (initial.registration as { waitlist?: boolean })?.waitlist,
              )}
            />
            Enable waitlist
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              name="requireApproval"
              defaultChecked={Boolean(
                (initial.registration as { requireApproval?: boolean })
                  ?.requireApproval,
              )}
            />
            Require approval
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              name="featured"
              defaultChecked={Boolean(initial.featured)}
            />
            Feature on home page
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Capacity (optional)
            <input
              type="number"
              min="1"
              name="capacity"
              defaultValue={String(
                (initial.registration as { capacity?: number })?.capacity ?? "",
              )}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Registration closes
            <input
              type="datetime-local"
              name="closesAt"
              defaultValue={String(
                (initial.registration as { closesAt?: string })?.closesAt ?? "",
              )}
              className="rounded-xl border border-border px-3 py-2.5 font-normal"
            />
          </label>
        </div>
      </section>
      <div className="flex flex-wrap gap-3">
        <button
          name="intent"
          value="draft"
          className="rounded-full border border-border px-5 py-2.5 text-sm font-medium"
        >
          Save draft
        </button>
        <button
          name="intent"
          value="publish"
          className="rounded-full bg-gblue px-5 py-2.5 text-sm font-medium text-on-blue"
        >
          Publish
        </button>
      </div>
    </form>
  );
}
