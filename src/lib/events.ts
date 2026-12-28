import type { StoredImage } from "@/lib/imagekit/types";
import { formatDateTime } from "@/lib/date";

export type EventStatus = "draft" | "published" | "cancelled" | "completed";
export type EventColor = "blue" | "red" | "yellow" | "green";
export const EVENT_MODE = {
  offline: "offline",
  online: "online",
  hybrid: "hybrid",
} as const;
export const EVENT_MODES = [
  EVENT_MODE.offline,
  EVENT_MODE.online,
  EVENT_MODE.hybrid,
] as const;
export type EventMode = (typeof EVENT_MODES)[number];
export type EventRecord = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  registrationLink?: string;
  type: string;
  tags: string[];
  color: EventColor;
  accent?: string;
  startAt: string;
  endAt: string;
  timeZone: string;
  mode: EventMode;
  venue?: { name: string; address: string; mapUrl?: string };
  online?: { platform: string; url: string };
  agenda?: Array<{ time: string; title: string; description?: string }>;
  speakers?: Array<{ name: string; role: string }>;
  cover?: StoredImage;
  status: EventStatus;
  featured: boolean;
  counts?: { registered: number; waitlisted: number; attended: number };
  registration?: {
    open: boolean;
    capacity?: number | null;
    waitlist: boolean;
    requireApproval: boolean;
    closesAt?: string;
  };
  createdAt?: unknown;
};

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function eventDate(value: string, timeZone = "Asia/Kolkata") {
  if (!value) return "Date to be announced";
  return formatDateTime(value, timeZone);
}
