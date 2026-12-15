import { Loader2 } from "lucide-react";

export default function AdminLoading() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="flex flex-col items-center gap-3 text-muted">
        <Loader2 className="size-6 animate-spin text-orange" />
        <p className="text-xs font-semibold">Chargement de l&apos;espace admin…</p>
      </div>
    </div>
  );
}
