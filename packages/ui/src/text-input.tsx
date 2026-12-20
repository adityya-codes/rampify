"use client";

interface TextInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: "text" | "password" | "email" | "number" | "tel";
  prefix?: string;
  error?: string;
  disabled?: boolean;
  required?: boolean;
}

export function TextInput({
  label,
  value,
  onChange,
  placeholder = "",
  type = "text",
  prefix,
  error,
  disabled = false,
  required = false,
}: TextInputProps) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium tracking-wide text-slate-600 uppercase">
        {label}
      </label>
      <div
        className={`flex items-center overflow-hidden rounded-xl border bg-white transition focus-within:ring-4 ${
          error
            ? "border-rose-400 focus-within:border-rose-500 focus-within:ring-rose-100"
            : "border-slate-200 focus-within:border-slate-900 focus-within:ring-slate-900/10"
        } ${disabled ? "bg-slate-50" : ""}`}
      >
        {prefix ? (
          <span className="border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-500 select-none">
            {prefix}
          </span>
        ) : null}
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          className="w-full bg-transparent px-3.5 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 disabled:text-slate-500"
        />
      </div>
      {error ? <p className="text-xs text-rose-600">{error}</p> : null}
    </div>
  );
}
