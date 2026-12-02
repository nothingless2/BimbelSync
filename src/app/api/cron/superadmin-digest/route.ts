export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { addDays, endOfDay, startOfDay } from "date-fns";
import { notifyDailyPlatformDigest, notifyCriticalSystemError } from "@/lib/telegram";

const CRON_SECRET = process.env.CRON_SECRET;

export async function gatherAndSendDailyDigest() {
  const now = new Date();
  const startToday = startOfDay(now);
  const endH3 = endOfDay(addDays(now, 3));
  const newTrialThreshold = startOfDay(addDays(now, 13));

  const [
    activeTrialCount,
    newTrialsRecent,
    expiringTrialAcademies,
    pendingProofCount,
    unpaidCount,
    overdueCount,
  ] = await Promise.all([
    prisma.academy.count({
      where: {
        deleted_at: null,
        subscription_status: "TRIAL",
        subscription_due_date: { gte: startToday },
      },
    }),
    prisma.academy.count({
      where: {
        deleted_at: null,
        subscription_status: "TRIAL",
        subscription_due_date: { gte: newTrialThreshold },
      },
    }),
    prisma.academy.findMany({
      where: {
        deleted_at: null,
        subscription_status: "TRIAL",
        subscription_due_date: {
          gte: startToday,
          lte: endH3,
        },
      },
      select: {
        name: true,
        path_url: true,
        subscription_due_date: true,
        phone: true,
        staff: {
          where: { role: "ADMIN", deleted_at: null },
          select: { phone: true },
          take: 1,
        },
      },
      orderBy: { subscription_due_date: "asc" },
    }),
    prisma.platformInvoice.count({
      where: {
        payment_status: { in: ["UNPAID", "OVERDUE"] },
        proof_of_payment_url: { not: null },
      },
    }),
    prisma.platformInvoice.count({
      where: { payment_status: "UNPAID" },
    }),
    prisma.platformInvoice.count({
      where: { payment_status: "OVERDUE" },
    }),
  ]);

  const expiringTrials = expiringTrialAcademies
    .filter((a) => a.subscription_due_date !== null)
    .map((a) => ({
      name: a.name,
      pathUrl: a.path_url,
      dueDate: a.subscription_due_date as Date,
      adminPhone: a.staff[0]?.phone || a.phone || null,
    }));

  const telegramResult = await notifyDailyPlatformDigest({
    activeTrialCount,
    newTrialsRecent,
    expiringTrials,
    pendingProofCount,
    unpaidCount,
    overdueCount,
  });

  return {
    telegramResult,
    stats: {
      activeTrialCount,
      newTrialsRecent,
      expiringTrialCount: expiringTrials.length,
      pendingProofCount,
      unpaidCount,
      overdueCount,
    },
  };
}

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
