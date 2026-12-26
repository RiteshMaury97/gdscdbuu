"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { MasterDataCategory, MasterDataItem } from "@/lib/master-data";
import { saveMasterData } from "../actions";

export default function MasterDataEditor({
  category,
  initialItems,
}: {
  category: MasterDataCategory;
  initialItems: MasterDataItem[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const result = await saveMasterData(category, items);
      if (!result.success) {
        setMessage(result.error);
        return;
      }
      setMessage("Master data saved.");
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not save master data.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-7">
      <div className="space-y-4">
        {items.map((item, index) => (
          <div
            key={`${index}-${item.value}`}
            className="grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          >
            <label className="text-sm font-medium">
              Value
              <input
                value={item.value}
                maxLength={80}
                onChange={(event) =>
                  setItems((current) =>
                    current.map((candidate, candidateIndex) =>
                      candidateIndex === index
                        ? { ...candidate, value: event.target.value }
                        : candidate,
                    ),
                  )
                }
                className="mt-1 block w-full rounded-lg border border-border bg-card px-3 py-2.5"
              />
            </label>
            <label className="text-sm font-medium">
              Display label
              <input
                value={item.label}
                maxLength={80}
                onChange={(event) =>
                  setItems((current) =>
                    current.map((candidate, candidateIndex) =>
                      candidateIndex === index
                        ? { ...candidate, label: event.target.value }
                        : candidate,
                    ),
                  )
                }
                className="mt-1 block w-full rounded-lg border border-border bg-card px-3 py-2.5"
              />
            </label>
            <button
              type="button"
              onClick={() =>
                setItems((current) =>
                  current.filter(
                    (_, candidateIndex) => candidateIndex !== index,
                  ),
                )
              }
              className="rounded-lg border border-gred/30 px-3 py-2.5 text-sm text-gred hover:bg-gred/5"
            >
              Remove
            </button>
          </div>
        ))}
        {!items.length && (
          <p className="rounded-xl bg-wash p-4 text-sm text-mute">
            This list is empty. Add an option before saving if the list is used
            by a form.
          </p>
        )}
      </div>
      {message && (
        <p role="status" className="mt-4 rounded-xl bg-wash p-3 text-sm">
          {message}
        </p>
      )}
      <div className="mt-5 flex flex-wrap justify-between gap-3">
        <button
          type="button"
          onClick={() =>
            setItems((current) => [...current, { value: "", label: "" }])
          }
          disabled={items.length >= 100 || busy}
          className="rounded-full border border-border px-4 py-2.5 text-sm font-medium disabled:opacity-50"
        >
          Add option
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={busy}
          className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save changes"}
        </button>
      </div>
      <p className="mt-4 text-xs text-mute">
        Values already used by saved records can’t be removed. Edit their
        display labels to change how they appear everywhere.
      </p>
    </section>
  );
}
