import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/utils/api-response";
import { listOrdersForActor } from "@/repositories/shop-repository";

export async function GET() {
  try {
    const actor = await requireActor();
    const orders = await listOrdersForActor(actor);
    return NextResponse.json({ orders });
  } catch (error) {
    return handleApiError(error);
  }
}
