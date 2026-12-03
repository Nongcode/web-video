import { NextResponse } from "next/server";
import { commentSummary } from "@/lib/db";

export const dynamic = "force-dynamic";

// Trả về { [videoId]: { open, done } } để hiện nhãn trên thẻ video
export async function GET() {
  try {
    return NextResponse.json(await commentSummary());
  } catch {
    return NextResponse.json({});
  }
}
