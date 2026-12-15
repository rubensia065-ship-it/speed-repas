import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getAdminNotifications } from "@/lib/data/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  try {
    const notifications = await getAdminNotifications(50);
    return NextResponse.json(
      { notifications },
      { headers: { "cache-control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { notifications: [], error: "Notifications indisponibles." },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  }
}
