"use client";

export default function AutoFitControl({
  enabled,
  onChange,
}: {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm">
      <span>
        <span className="block font-medium">Auto-fit</span>
        <span className="block text-xs text-mute">
          Shrink text to fit its box
        </span>
      </span>
      <input
        type="checkbox"
        checked={enabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}
