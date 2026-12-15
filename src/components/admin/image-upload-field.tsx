"use client";

import { useRef, useState } from "react";
import { ImagePlus, Link2, Loader2, X } from "lucide-react";

export function ImageUploadField({
  value,
  onChange,
  label = "Photo",
  hint = "JPG, PNG ou WebP · 6 Mo maximum. Format paysage conseillé.",
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(file: File) {
    setError("");
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/admin/upload", { method: "POST", body });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        throw new Error(data.error ?? "L'envoi de l'image a échoué.");
      }
      onChange(data.url);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "L'envoi de l'image a échoué.",
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <span className="mb-1.5 block text-xs font-bold">{label}</span>
      <div className="flex gap-3">
        <div
          role="img"
          aria-label={value ? "Aperçu de l'image" : "Aucune image sélectionnée"}
          className="relative size-24 shrink-0 overflow-hidden rounded-xl border border-line bg-cream-deep bg-cover bg-center"
          style={value ? { backgroundImage: `url("${value}")` } : undefined}
        >
          {!value ? (
            <span className="grid size-full place-items-center text-muted/60">
              <ImagePlus className="size-6" />
            </span>
          ) : null}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3 text-[11px] font-bold text-cream transition hover:bg-orange disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <ImagePlus className="size-3.5" />
              )}
              {uploading ? "Envoi…" : "Téléverser"}
            </button>
            {value ? (
              <button
                type="button"
                onClick={() => onChange("")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[11px] font-bold text-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              >
                <X className="size-3.5" /> Retirer
              </button>
            ) : null}
          </div>
          <div className="relative">
            <Link2 className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <input
              type="url"
              value={value}
              onChange={(event) => onChange(event.target.value)}
              placeholder="ou collez une URL d'image"
              className="h-9 w-full rounded-lg border border-line bg-white pl-8 pr-2.5 text-[11px] outline-none focus:border-orange/50 focus:ring-4 focus:ring-orange/10"
            />
          </div>
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      {error ? <p className="mt-1.5 text-[11px] font-semibold text-red-600">{error}</p> : null}
      <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">{hint}</p>
    </div>
  );
}
