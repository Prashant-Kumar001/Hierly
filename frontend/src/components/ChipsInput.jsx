import { useState } from "react";
import { X } from "lucide-react";

// Tag input: Enter or comma adds a chip, Backspace on empty removes the last one.
export default function ChipsInput({
  label,
  value = [],
  onChange,
  placeholder = "Type and press Enter",
  max = 30,
  suggestions = [],
}) {
  const [text, setText] = useState("");
  const add = (raw) => {
    const t = raw.trim();
    if (
      !t ||
      value.some((v) => v.toLowerCase() === t.toLowerCase()) ||
      value.length >= max
    )
      return setText("");
    onChange([...value, t]);
    setText("");
  };
  return (
    <div>
      {label && <span className="mb-1 block text-sm font-medium">{label}</span>}
      <div className="input flex min-h-10.5 flex-wrap items-center gap-1.5 py-1.5!">
        {value.map((v) => (
          <span key={v} className="chip">
            {v}
            <button
              type="button"
              onClick={() => onChange(value.filter((x) => x !== v))}
              aria-label={`Remove ${v}`}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          className="min-w-32 flex-1 bg-transparent py-1 text-sm outline-none"
          value={text}
          placeholder={value.length ? "" : placeholder}
          onChange={(e) =>
            e.target.value.endsWith(",")
              ? add(e.target.value.slice(0, -1))
              : setText(e.target.value)
          }
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(text);
            }
            if (e.key === "Backspace" && !text && value.length)
              onChange(value.slice(0, -1));
          }}
          onBlur={() => text && add(text)}
          list={suggestions.length ? "chip-suggestions" : undefined}
        />
        {suggestions.length > 0 && (
          <datalist id="chip-suggestions">
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        )}
      </div>
    </div>
  );
}
