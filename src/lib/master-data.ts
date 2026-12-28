import { EVENT_MODES } from "@/lib/events";

export type MasterDataCategory =
  | "event-types"
  | "event-modes"
  | "team-groups"
  | "team-sessions"
  | "profile-interests"
  | "study-years";

export type MasterDataItem = { value: string; label: string; on?: boolean };

export const masterDataCategories: Record<
  MasterDataCategory,
  { title: string; description: string; defaults: MasterDataItem[] }
> = {
  "event-types": {
    title: "Event types",
    description: "Options used when creating and filtering events.",
    defaults: [
      { value: "Workshop", label: "Workshop" },
      { value: "Hackathon", label: "Hackathon" },
      { value: "Talk", label: "Talk" },
      { value: "Study jam", label: "Study jam" },
      { value: "Meetup", label: "Meetup" },
      { value: "Contest", label: "Contest" },
      { value: "Other", label: "Other" },
    ],
  },
  "event-modes": {
    title: "Event modes",
    description: "Delivery modes used by the event editor.",
    defaults: EVENT_MODES.map((value) => ({
      value,
      label: value[0].toUpperCase() + value.slice(1),
    })),
  },
  "team-groups": {
    title: "Team groups",
    description: "Groups used by public team profiles and the team directory.",
    defaults: [
      { value: "lead", label: "President" },
      { value: "faculty", label: "Faculty" },
      { value: "core", label: "Core team" },
      { value: "volunteer", label: "Volunteers" },
      { value: "alumni", label: "Alumni" },
    ],
  },
  "team-sessions": {
    title: "Team sessions",
    description: "Academic sessions available for team records.",
    defaults: [{ value: "2026-2027", label: "2026-2027" }],
  },
  "profile-interests": {
    title: "Profile interests",
    description: "Interest choices members can add to their profile.",
    defaults: [
      { value: "Web", label: "Web" },
      { value: "Android", label: "Android" },
      { value: "Flutter", label: "Flutter" },
      { value: "Cloud", label: "Cloud" },
      { value: "AI/ML", label: "AI/ML" },
      { value: "Firebase", label: "Firebase" },
      { value: "Design", label: "Design" },
      { value: "DSA", label: "DSA" },
      { value: "Open Source", label: "Open Source" },
    ],
  },
  "study-years": {
    title: "Study years",
    description: "Study year choices used in member profiles.",
    defaults: [1, 2, 3, 4].map((year) => ({
      value: String(year),
      label: `Year ${year}`,
    })),
  },
};

export const masterDataCategoryIds = Object.keys(
  masterDataCategories,
) as MasterDataCategory[];

export function isMasterDataCategory(
  value: string,
): value is MasterDataCategory {
  return Object.prototype.hasOwnProperty.call(masterDataCategories, value);
}
