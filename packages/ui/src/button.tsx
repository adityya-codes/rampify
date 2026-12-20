"use client";

import type { ReactNode } from "react";

interface ButtonProps {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  variant?: "primary" | "secondary" | "emerald" | "danger";
  disabled?: boolean;
  fullWidth?: boolean;
}

const VARIANT_STYLES = {
  primary:
    "bg-slate-900 text-white hover:bg-slate-800 focus:ring-slate-900/15",
  secondary:
    "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus:ring-slate-200",
  emerald:
    "bg-emerald-600 text-white hover:bg-emerald-700 focus:ring-emerald-600/20",
  danger:
    "bg-rose-600 text-white hover:bg-rose-700 focus:ring-rose-600/20",
};

export function Button({
  children,
  onClick,
  type = "button",
  variant = "primary",
  disabled = false,
  fullWidth = false,
}: ButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition active:scale-[0.99] focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-50 ${
        VARIANT_STYLES[variant]
      } ${fullWidth ? "w-full" : ""}`}
    >
      {children}
    </button>
  );
}
