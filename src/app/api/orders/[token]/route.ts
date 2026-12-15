import { NextResponse } from "next/server";
import { getOrderByToken } from "@/lib/data/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const order = await getOrderByToken(token, { includeEvents: true });
  if (!order) {
    return NextResponse.json({ error: "Commande introuvable." }, { status: 404 });
  }
  return NextResponse.json(order, { headers: { "cache-control": "no-store" } });
}
