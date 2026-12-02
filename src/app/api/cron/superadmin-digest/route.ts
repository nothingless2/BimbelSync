export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { gatherAndSendDailyDigest } from "@/lib/superadmin-digest";
import { notifyCriticalSystemError } from "@/lib/telegram";

const CRON_SECRET = process.env.CRON_SECRET;

/**
 * Cron Job Ringkasan Harian Superadmin via Telegram.
 * Dilindungi oleh Authorization: Bearer CRON_SECRET.
 */
export async function POST(request: Request) {
  if (!CRON_SECRET) {
    return NextResponse.json(
      { error: "CRON_SECRET belum dikonfigurasi di server." },
      { status: 500 }
    );
  }

  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await gatherAndSendDailyDigest();
    return NextResponse.json({
      success: result.telegramResult.sent,
      skipped: result.telegramResult.skipped || false,
      error: result.telegramResult.error,
      stats: result.stats,
    });
  } catch (err: any) {
    console.error("Superadmin digest cron error:", err);
    await notifyCriticalSystemError({
      source: "Cron: /api/cron/superadmin-digest",
      message: err?.message || "Gagal memproses ringkasan harian.",
      severity: "CRITICAL",
    });
    return NextResponse.json(
      { error: err?.message || "Gagal memproses ringkasan harian." },
      { status: 500 }
    );
  }
}
