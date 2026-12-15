import { NextResponse } from "next/server";
import { getOrdersByTokens } from "@/lib/data/orders";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = rateLimit(`history:${clientIp(request)}`, 30, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "Trop de requêtes." }, { status: 429 });
  }

  const tokens = new URL(request.url).searchParams.get("tokens")?.split(",") ?? [];
  const orders = await getOrdersByTokens(tokens.slice(0, 20));
  return NextResponse.json(
    { orders },
    { headers: { "cache-control": "no-store" } },
  );
}
