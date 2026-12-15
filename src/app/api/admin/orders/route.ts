import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getAdminOrders } from "@/lib/data/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  const orders = await getAdminOrders();
  return NextResponse.json({ orders }, { headers: { "cache-control": "no-store" } });
}
