"use client";

export interface SelectOption {
  key: string;
  value: string;
}

interface SelectProps {
  label?: string;
  value: string;
  options: SelectOption[];
  onSelect: (value: string) => void;
  disabled?: boolean;
}

export function Select({
  label,
  value,
  options,
  onSelect,
  disabled = false,
}: SelectProps) {
  return (
    <div className="space-y-1.5">
      {label ? (
        <label className="block text-xs font-medium tracking-wide text-slate-600 uppercase">
          {label}
        </label>
      ) : null}
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onSelect(e.target.value)}
        className="block w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-slate-900 focus:ring-4 focus:ring-slate-900/10 disabled:bg-slate-50"
      >
        {options.map((option) => (
          <option key={option.key} value={option.key}>
            {option.value}
          </option>
        ))}
      </select>
    </div>
  );
}
