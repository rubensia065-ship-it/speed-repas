"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useFormStatus } from "react-dom";

export function ConfirmSubmitButton({
  message,
  label = "Supprimer",
  iconOnly = false,
}: {
  message: string;
  label?: string;
  iconOnly?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
      aria-label={label}
      className={
        iconOnly
          ? "grid size-8 place-items-center rounded-lg text-muted transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
          : "inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[11px] font-bold text-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
      }
    >
      {pending ? (
        <Loader2 className={`${iconOnly ? "size-3.5" : "size-3.5"} animate-spin`} />
      ) : (
        <Trash2 className="size-3.5" />
      )}
      {iconOnly ? null : label}
    </button>
  );
}
