"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { MasterDataCategory, MasterDataItem } from "@/lib/master-data";
import { EVENT_MODES } from "@/lib/events";
import { saveMasterData } from "../actions";

type EditableItem = MasterDataItem & { used?: boolean; fresh?: boolean };
type Filter = "all" | "visible" | "hidden" | "used";

const ACCENTS = [
  "border-l-gblue",
  "border-l-gred",
  "border-l-gyellow",
  "border-l-ggreen",
];
const normalized = (value: string) => value.trim().toLocaleLowerCase();
const slugify = (value: string) =>
  value
    .trim()
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");

export default function MasterDataEditor({
  category,
  initialItems,
}: {
  category: MasterDataCategory;
  initialItems: EditableItem[];
}) {
  const router = useRouter();
  const isStudyYears = category === "study-years";
  const isInterests = category === "profile-interests";
  const isTeamGroups = category === "team-groups";
  const isEventModes = category === "event-modes";
  const isEventTypes = category === "event-types";
  const isCatalog = isInterests || isTeamGroups || isEventModes || isEventTypes;
  const optionName = isTeamGroups
    ? "group"
    : isEventModes
      ? "mode"
      : isEventTypes
        ? "event type"
        : "interest";
  const [items, setItems] = useState<EditableItem[]>(initialItems);
  const [savedItems, setSavedItems] = useState<EditableItem[]>(initialItems);
  const [history, setHistory] = useState<EditableItem[][]>([]);
  const [bulkText, setBulkText] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const isDirty = JSON.stringify(items) !== JSON.stringify(savedItems);
  const errors = useMemo(() => {
    const messages = items.map((item, index) => {
      if (!item.value.trim()) return "Value is required.";
      if (!item.label.trim()) return "Display label is required.";
      if (
        items.some(
          (other, otherIndex) =>
            otherIndex !== index &&
            normalized(other.value) === normalized(item.value),
        )
      )
        return "Duplicate value.";
      if (
        isCatalog &&
        items.some(
          (other, otherIndex) =>
            otherIndex !== index &&
            normalized(other.label) === normalized(item.label),
        )
      )
        return "Duplicate display label.";
      if (isInterests && items.length > 9)
        return "Profile interests support up to 9 options.";
      if (isStudyYears && !["1", "2", "3", "4"].includes(item.value.trim()))
        return "Study years must stay within the supported range 1 to 4.";
      if (
        isEventModes &&
        !EVENT_MODES.includes(item.value as (typeof EVENT_MODES)[number])
      )
        return "Use only offline, online or hybrid event modes.";
      return "";
    });
    if (
      isEventModes &&
      (items.length !== EVENT_MODES.length ||
        EVENT_MODES.some((mode) => !items.some((item) => item.value === mode)))
    )
      return [
        ...messages,
        "Keep all three supported event modes: offline, online and hybrid.",
      ];
    if (isEventModes && items.every((item) => item.on === false))
      return [
        ...messages,
        "Keep at least one event mode visible in the event editor.",
      ];
    return messages;
  }, [isCatalog, isEventModes, isInterests, isStudyYears, items]);
  const errorCount = errors.filter(Boolean).length;
  const isFiltered = Boolean(search.trim()) || filter !== "all";
  const visibleRows = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => {
      const query = normalized(search);
      const matchesSearch =
        !query ||
        normalized(item.value).includes(query) ||
        normalized(item.label).includes(query);
      const matchesFilter =
        filter === "all" ||
        (filter === "visible" && item.on !== false) ||
        (filter === "hidden" && item.on === false) ||
        (filter === "used" && item.used);
      return matchesSearch && matchesFilter;
    });

  useEffect(() => {
    if (!isDirty) return;
    const warnOnLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnOnLeave);
    return () => window.removeEventListener("beforeunload", warnOnLeave);
  }, [isDirty]);

  useEffect(() => {
    function shortcuts(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const editingText = target?.matches(
        "input, textarea, select, [contenteditable=true]",
      );
      if (event.key === "/" && !editingText) {
        event.preventDefault();
        document.getElementById("master-data-search")?.focus();
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (isDirty && !errorCount && !busy)
          document.getElementById("master-data-save")?.click();
      }
    }
    document.addEventListener("keydown", shortcuts);
    return () => document.removeEventListener("keydown", shortcuts);
  }, [busy, errorCount, isDirty]);

  function update(next: EditableItem[]) {
    setHistory((current) => [...current.slice(-49), items]);
    setItems(next);
    setMessage("");
    setError(false);
  }

  function move(from: number, to: number) {
    if (isFiltered || to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    [next[from], next[to]] = [next[to], next[from]];
    update(next);
  }

  async function save() {
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      const result = await saveMasterData(
        category,
        items.map(({ value, label, on }) => ({
          value: value.trim(),
          label: label.trim(),
          ...(isCatalog ? { on: on !== false } : {}),
        })),
      );
      if (!result.success) {
        setMessage(result.error);
        setError(true);
        return;
      }
      const cleaned = items.map((item) => ({
        ...item,
        value: item.value.trim(),
        label: item.label.trim(),
        fresh: false,
      }));
      setItems(cleaned);
      setSavedItems(cleaned);
      setHistory([]);
      setMessage("Changes saved.");
      router.refresh();
    } catch (saveError) {
      setMessage(
        saveError instanceof Error
          ? saveError.message
          : "Could not save master data.",
      );
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    setItems(previous);
    setHistory((current) => current.slice(0, -1));
    setMessage("");
    setError(false);
  }

  function discard() {
    setItems(savedItems);
    setHistory([]);
    setMessage("Unsaved changes discarded.");
    setError(false);
  }

  function download(name: string, content: string, type: string) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportJson() {
    download(
      `${category}.json`,
      JSON.stringify(
        items.map(({ value, label, used, on }) => ({
          value,
          label,
          used: Boolean(used),
          on: on !== false,
        })),
        null,
        2,
      ),
      "application/json",
    );
  }

  function exportCsv() {
    const cell = (value: unknown) => {
      let text = String(value);
      if (/^[=+\-@]/.test(text)) text = `'${text}`;
      return `"${text.replaceAll('"', '""')}"`;
    };
    const lines = [
      "value,label,used,visible",
      ...items.map((item) =>
        [item.value, item.label, Boolean(item.used), item.on !== false]
          .map(cell)
          .join(","),
      ),
    ];
    download(`${category}.csv`, lines.join("\n"), "text/csv");
  }

  async function importJson(file: File | undefined) {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!Array.isArray(parsed))
        throw new Error("The file must contain a JSON list.");
      const imported: EditableItem[] = parsed.map((entry: unknown) => {
        if (!entry || typeof entry !== "object")
          throw new Error(`Each ${optionName} needs a value and label.`);
        const record = entry as Record<string, unknown>;
        if (typeof record.value !== "string")
          throw new Error(`Each ${optionName} needs a text value.`);
        const existing = items.find((item) => item.value === record.value);
        return {
          value: record.value,
          label: typeof record.label === "string" ? record.label : record.value,
          used: Boolean(existing?.used),
          on:
            typeof record.on === "boolean" ? record.on : existing?.on !== false,
        };
      });
      const keptValues = new Set(imported.map((item) => item.value));
      const omitted = items.filter(
        (item) => item.used && !keptValues.has(item.value),
      );
      if (omitted.length) imported.push(...omitted);
      update(imported);
      setMessage(
        omitted.length
          ? `Imported. In-use ${optionName}s were kept; review and save.`
          : "Imported. Review and save when ready.",
      );
      setError(false);
    } catch (importError) {
      setMessage(
        importError instanceof Error
          ? importError.message
          : "Could not import this JSON file.",
      );
      setError(true);
    }
  }

  function addBulk() {
    const existing = new Set(
      items.flatMap((item) => [normalized(item.value), normalized(item.label)]),
    );
    const additions: EditableItem[] = [];
    for (const raw of bulkText.split(/\r?\n/)) {
      const label = raw.trim();
      const value = isTeamGroups ? slugify(label) : label;
      const keys = [normalized(label), normalized(value)];
      if (
        !label ||
        keys.some((key) => !key || existing.has(key)) ||
        items.length + additions.length >= (isInterests ? 9 : 100)
      )
        continue;
      keys.forEach((key) => existing.add(key));
      additions.push({ value, label, used: false, on: true });
    }
    if (additions.length) update([...items, ...additions]);
    setBulkText("");
    setMessage(
      `Added ${additions.length} new ${optionName}${additions.length === 1 ? "" : "s"}; blanks and duplicates were skipped.`,
    );
    setError(false);
  }

  function updateField(index: number, field: "value" | "label", value: string) {
    update(
      items.map((item, itemIndex) => {
        if (itemIndex !== index) return item;
        if (field === "value") return { ...item, value, fresh: false };
        return item.fresh && !item.used
          ? {
              ...item,
              value: isTeamGroups ? slugify(value) : value,
              label: value,
            }
          : { ...item, label: value };
      }),
    );
  }

  return (
    <div className={`space-y-5 ${isCatalog ? "pb-24" : ""}`}>
      {isCatalog && (
        <section
          aria-label={`${isTeamGroups ? "Team group" : isEventModes ? "Event mode" : isEventTypes ? "Event type" : "Interest"} option statistics`}
          className="grid grid-cols-2 gap-3 sm:grid-cols-4"
        >
          <Stat label="Total" value={items.length} accent="blue" />
          <Stat
            label="Visible"
            value={items.filter((item) => item.on !== false).length}
            accent="green"
          />
          <Stat
            label="In use"
            value={items.filter((item) => item.used).length}
            accent="yellow"
          />
          <Stat
            label="Errors"
            value={errorCount}
            accent={errorCount ? "red" : "green"}
          />
        </section>
      )}

      <section className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
        <div>
          <h2 className="text-lg font-semibold text-ink">Dropdown options</h2>
          <p className="mt-1 text-sm text-mute">
            {isCatalog
              ? `Manage ${isTeamGroups ? "groups used in the public team directory" : isEventModes || isEventTypes ? "choices shown in the event editor and filters" : "interest choices shown to members on their profiles"}.`
              : "Edit the values and labels shown in member profile forms."}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-48 flex-1 text-sm font-medium text-ink">
            Search {isCatalog ? `${optionName}s` : "options"}
            <input
              id="master-data-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={
                isCatalog
                  ? "Search by value or label (press /)"
                  : "Search options (press /)"
              }
              className="mt-1.5 h-11 w-full rounded-full border border-line bg-paper px-4 text-ink placeholder:text-mute"
            />
          </label>
          {isCatalog && (
            <label className="text-sm font-medium text-ink">
              Show
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value as Filter)}
                className="mt-1.5 h-11 rounded-full border border-line bg-paper px-4 text-ink"
              >
                <option value="all">All</option>
                <option value="visible">Visible</option>
                <option value="hidden">Hidden</option>
                <option value="used">In use</option>
              </select>
            </label>
          )}
          {isCatalog && (
            <button
              type="button"
              disabled={isFiltered || items.length < 2}
              onClick={() =>
                update(
                  [...items].sort((first, second) =>
                    first.label.localeCompare(second.label),
                  ),
                )
              }
              className="min-h-11 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-wash disabled:opacity-40"
            >
              Sort A–Z
            </button>
          )}
          {!isEventModes && (
            <button
              type="button"
              onClick={() =>
                update([
                  ...items,
                  { value: "", label: "", used: false, on: true, fresh: true },
                ])
              }
              disabled={
                items.length >=
                  (isInterests
                    ? 9
                    : isStudyYears
                      ? 4
                      : isEventModes
                        ? 3
                        : 100) || busy
              }
              className="min-h-11 rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue hover:opacity-90 disabled:opacity-50"
            >
              Add option
            </button>
          )}
          {isCatalog && !isEventModes && (
            <>
              <button
                type="button"
                onClick={() =>
                  document.getElementById("interest-bulk-input")?.focus()
                }
                className="min-h-11 rounded-full border border-line px-3.5 text-sm font-semibold text-ink hover:bg-wash"
                title={`Bulk add one ${optionName} per line`}
              >
                Bulk add
              </button>
              <button
                type="button"
                onClick={exportJson}
                className="min-h-11 rounded-full border border-line px-3.5 text-sm font-semibold text-ink hover:bg-wash"
              >
                Export JSON
              </button>
              <button
                type="button"
                onClick={exportCsv}
                className="min-h-11 rounded-full border border-line px-3.5 text-sm font-semibold text-ink hover:bg-wash"
              >
                Export CSV
              </button>
              <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line px-3.5 text-sm font-semibold text-ink hover:bg-wash">
                Import JSON
                <input
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={(event) => {
                    void importJson(event.target.files?.[0]);
                    event.currentTarget.value = "";
                  }}
                />
              </label>
            </>
          )}
        </div>

        {isCatalog && !isEventModes && (
          <div className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-wash/40 p-3">
            <label className="min-w-48 flex-1 text-sm font-medium text-ink">
              Add {optionName}s in bulk
              <textarea
                value={bulkText}
                id="interest-bulk-input"
                onChange={(event) => setBulkText(event.target.value)}
                rows={2}
                placeholder={`One ${optionName} per line`}
                className="mt-1.5 block w-full rounded-xl border border-line bg-paper p-3 text-ink"
              />
            </label>
            <button
              type="button"
              onClick={addBulk}
              disabled={
                !bulkText.trim() || items.length >= (isInterests ? 9 : 100)
              }
              className="min-h-11 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-wash disabled:opacity-40"
            >
              Add lines
            </button>
          </div>
        )}

        <div className="space-y-3">
          {visibleRows.map(({ item, index }) => (
            <div
              key={`${index}-${item.value}`}
              className={`grid gap-3 rounded-2xl border border-line border-l-4 p-3 ${ACCENTS[index % ACCENTS.length]} ${item.on === false ? "opacity-70" : ""} ${errors[index] ? "border-gred" : ""} sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end`}
            >
              <div className="flex gap-1 sm:flex-col">
                <button
                  type="button"
                  aria-label="Move up"
                  disabled={isFiltered || index === 0 || busy}
                  onClick={() => move(index, index - 1)}
                  className="min-h-10 min-w-10 rounded-full border border-line text-sm text-ink hover:bg-wash disabled:opacity-40"
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label="Move down"
                  disabled={isFiltered || index === items.length - 1 || busy}
                  onClick={() => move(index, index + 1)}
                  className="min-h-10 min-w-10 rounded-full border border-line text-sm text-ink hover:bg-wash disabled:opacity-40"
                >
                  ↓
                </button>
              </div>
              <label className="text-xs font-medium text-mute">
                Value
                {(item.used || isEventModes) && (
                  <span className="ml-2 rounded-full bg-gyellow/20 px-2 py-0.5 font-semibold text-ink">
                    {isEventModes ? "Core mode · locked" : "In use · locked"}
                  </span>
                )}
                <input
                  value={item.value}
                  readOnly={Boolean(item.used) || isEventModes}
                  maxLength={80}
                  onChange={(event) =>
                    updateField(index, "value", event.target.value)
                  }
                  className="mt-1.5 h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink read-only:bg-wash"
                />
              </label>
              <label className="text-xs font-medium text-mute">
                Display label
                <input
                  value={item.label}
                  maxLength={80}
                  onChange={(event) =>
                    updateField(index, "label", event.target.value)
                  }
                  className="mt-1.5 h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink"
                />
              </label>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {isCatalog && (
                  <button
                    type="button"
                    onClick={() =>
                      update(
                        items.map((candidate, candidateIndex) =>
                          candidateIndex === index
                            ? { ...candidate, on: candidate.on === false }
                            : candidate,
                        ),
                      )
                    }
                    className="min-h-10 rounded-full border border-line px-3 text-sm font-semibold text-ink hover:bg-wash"
                  >
                    {item.on === false ? "Show" : "Hide"}
                  </button>
                )}
                <button
                  type="button"
                  disabled={
                    Boolean(item.used) ||
                    isEventModes ||
                    items.length <= 1 ||
                    busy
                  }
                  onClick={() =>
                    update(
                      items.filter(
                        (_, candidateIndex) => candidateIndex !== index,
                      ),
                    )
                  }
                  className="min-h-10 rounded-full border border-gred/30 px-3 text-sm font-semibold text-gred hover:bg-gred/5 disabled:opacity-40"
                >
                  Remove
                </button>
              </div>
              {errors[index] && (
                <p
                  role="alert"
                  className="text-xs font-medium text-gred sm:col-start-2 sm:col-end-5"
                >
                  {errors[index]}
                </p>
              )}
            </div>
          ))}
          {!visibleRows.length && (
            <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-mute">
              No matching{" "}
              {isTeamGroups ? "groups" : isEventModes ? "modes" : "interests"}.
            </p>
          )}
        </div>
        {isInterests && (
          <p className="text-xs leading-5 text-mute">
            Values used by saved profiles can’t be renamed or removed. You can
            change their display label or hide them from new profile previews.
          </p>
        )}
        {isTeamGroups && (
          <p className="text-xs leading-5 text-mute">
            Values used by team members can’t be renamed or removed. You can
            change their display label or hide their section in the public
            directory.
          </p>
        )}
        {isEventTypes && (
          <p className="text-xs leading-5 text-mute">
            Values already used by events can’t be renamed or removed. You can
            update display labels or hide types from new event forms.
          </p>
        )}
        {isEventModes && (
          <p className="text-xs leading-5 text-mute">
            The app supports offline, online and hybrid modes. Their values stay
            fixed; you can change their labels, order and availability.
          </p>
        )}
        {isStudyYears && (
          <p className="text-xs leading-5 text-mute">
            Values already used in member records stay locked and can’t be
            removed. Their display labels and order can still be updated.
          </p>
        )}
      </section>

      {(isInterests || isEventTypes) && (
        <section className="rounded-2xl border border-line bg-card p-4 sm:p-6">
          <h2 className="font-semibold text-ink">
            {isEventTypes ? "Event filter preview" : "Member preview"}
          </h2>
          <p className="mt-1 text-sm text-mute">
            {isEventTypes
              ? "Preview visible types as selectable event filters."
              : "Preview visible choices as selectable profile chips."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {items.map((item, index) =>
              item.on !== false && item.label.trim() ? (
                <button
                  key={`${item.value}-${index}`}
                  type="button"
                  aria-pressed={picked.has(item.value)}
                  onClick={() =>
                    setPicked((current) => {
                      const next = new Set(current);
                      if (next.has(item.value)) next.delete(item.value);
                      else next.add(item.value);
                      return next;
                    })
                  }
                  className={`min-h-10 rounded-full border px-4 py-2 text-sm font-medium ${picked.has(item.value) ? "border-gblue bg-gblue/10 text-gblue" : "border-line text-ink hover:bg-wash"}`}
                >
                  {item.label}
                </button>
              ) : null,
            )}
            {!items.some((item) => item.on !== false && item.label.trim()) && (
              <p className="text-sm text-mute">
                No visible {isEventTypes ? "event types" : "choices"}. Show an
                option to preview it here.
              </p>
            )}
          </div>
        </section>
      )}

      {isTeamGroups && (
        <section className="rounded-2xl border border-line bg-card p-4 sm:p-6">
          <h2 className="font-semibold text-ink">Team directory preview</h2>
          <p className="mt-1 text-sm text-mute">
            Visible groups appear as directory sections in this order.
          </p>
          <div className="mt-4 space-y-2">
            {items.map((item, index) =>
              item.on !== false && item.label.trim() ? (
                <div
                  key={`${item.value}-${index}`}
                  className={`rounded-xl border border-line border-l-4 px-4 py-3 font-medium text-ink ${ACCENTS[index % ACCENTS.length]}`}
                >
                  {item.label}
                </div>
              ) : null,
            )}
            {!items.some((item) => item.on !== false && item.label.trim()) && (
              <p className="text-sm text-mute">
                No visible groups. Show a group to preview it here.
              </p>
            )}
          </div>
          <p className="mt-3 text-xs leading-5 text-mute">
            People already assigned to a hidden group remain listed under “Other
            team members”.
          </p>
        </section>
      )}

      {isEventModes && (
        <section className="rounded-2xl border border-line bg-card p-4 sm:p-6">
          <label className="block text-sm font-semibold text-ink">
            Event editor preview
            <select className="mt-2 h-11 w-full rounded-xl border border-line bg-paper px-3 text-ink sm:max-w-sm">
              {items
                .filter((item) => item.on !== false)
                .map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label || "Untitled option"}
                  </option>
                ))}
            </select>
          </label>
          <p className="mt-2 text-xs text-mute">
            Hidden modes remain available for existing events that already use
            them.
          </p>
        </section>
      )}

      {isStudyYears && (
        <section className="rounded-2xl border border-line bg-card p-4 sm:p-6">
          <label className="block text-sm font-semibold text-ink">
            Member profile preview
            <select className="mt-2 h-11 w-full rounded-xl border border-line bg-paper px-3 text-ink sm:max-w-sm">
              {items.map((item, index) => (
                <option key={`${item.value}-${index}`} value={item.value}>
                  {item.label || "Untitled option"}
                </option>
              ))}
            </select>
          </label>
        </section>
      )}

      {isCatalog ? (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-card/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <p
              role={error || errorCount ? "alert" : "status"}
              className={`min-h-6 text-sm ${error || errorCount ? "text-gred" : "text-mute"}`}
            >
              {message ||
                (errorCount
                  ? `Fix ${errorCount} error${errorCount === 1 ? "" : "s"} before saving.`
                  : isDirty
                    ? "Unsaved changes"
                    : "All changes saved")}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={undo}
                disabled={!history.length || busy}
                className="min-h-10 rounded-full border border-line px-4 text-sm font-semibold text-ink hover:bg-wash disabled:opacity-40"
              >
                Undo
              </button>
              <button
                type="button"
                onClick={discard}
                disabled={!isDirty || busy}
                className="min-h-10 rounded-full border border-line px-4 text-sm font-semibold text-ink hover:bg-wash disabled:opacity-40"
              >
                Discard
              </button>
              <button
                id="master-data-save"
                type="button"
                onClick={() => void save()}
                disabled={!isDirty || errorCount > 0 || busy}
                className="min-h-10 rounded-full bg-gblue px-5 text-sm font-semibold text-on-blue hover:opacity-90 disabled:opacity-50"
              >
                {busy ? "Saving..." : "Save changes"}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {message && (
            <p
              role={error ? "alert" : "status"}
              className={`rounded-xl p-3 text-sm ${error ? "bg-gred/10 text-gred" : "bg-wash text-ink"}`}
            >
              {message}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            <p className="text-sm text-mute">
              {isDirty ? "Unsaved changes" : "All changes saved"}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={undo}
                disabled={!history.length || busy}
                className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold text-ink hover:bg-wash disabled:opacity-40"
              >
                Undo
              </button>
              <button
                type="button"
                onClick={discard}
                disabled={!isDirty || busy}
                className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold text-ink hover:bg-wash disabled:opacity-40"
              >
                Discard changes
              </button>
              <button
                id="master-data-save"
                type="button"
                onClick={() => void save()}
                disabled={!isDirty || errorCount > 0 || busy}
                className="min-h-11 rounded-full bg-gblue px-5 text-sm font-semibold text-on-blue hover:opacity-90 disabled:opacity-50"
              >
                {busy ? "Saving..." : "Save changes"}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent: "blue" | "green" | "yellow" | "red";
}) {
  const color = {
    blue: "border-t-gblue text-gblue",
    green: "border-t-ggreen text-ggreen",
    yellow: "border-t-gyellow text-ink",
    red: "border-t-gred text-gred",
  }[accent];
  return (
    <div
      className={`rounded-2xl border border-line border-t-4 bg-card p-4 ${color}`}
    >
      <p className="text-sm text-mute">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}
