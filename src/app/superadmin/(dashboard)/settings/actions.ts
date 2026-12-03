"use server";

import prisma from "@/lib/prisma";
import { requireSuperadminSession } from "@/lib/session";
import {
  saveDataRetentionConfig,
  DataRetentionConfig,
  saveTrialAiQuizCredits,
} from "@/lib/platform-settings";
import { purgeExpiredTenantUsers, PurgeResult } from "@/lib/user-cleanup";
import { revalidatePath } from "next/cache";

export async function saveRetentionConfigAction(formData: FormData): Promise<{
  success?: boolean;
  error?: string;
  message?: string;
}> {
  const auth = await requireSuperadminSession();
  if ("error" in auth) return { error: auth.error };

  const rawDays = parseInt(formData.get("retention_days") as string, 10);
  const allowedDays = [30, 90, 180, 365];
  if (!allowedDays.includes(rawDays)) {
    return { error: "Pilihan rentang waktu retensi tidak valid." };
  }

  const autoPurgeEnabled = formData.get("auto_purge_enabled") === "true";
  const targetStaff = formData.get("target_staff") === "true";
  const targetStudent = formData.get("target_student") === "true";
  const targetAcademy = formData.get("target_academy") === "true";

  if (!targetStaff && !targetStudent && !targetAcademy) {
    return { error: "Pilih setidaknya satu jenis entitas target pembersihan." };
  }

  const config: DataRetentionConfig = {
    retentionDays: rawDays,
    autoPurgeEnabled,
    targetStaff,
    targetStudent,
    targetAcademy,
  };

  try {
    await saveDataRetentionConfig(config);

    // Catat log audit superadmin
    await prisma.auditLog.create({
      data: {
        superadmin_id: auth.session.id,
        action: "UPDATE_DATA_RETENTION_SETTINGS",
        entity_type: "PlatformSetting",
        details: {
          retention_days: rawDays,
          auto_purge_enabled: autoPurgeEnabled,
          target_staff: targetStaff,
          target_student: targetStudent,
          target_academy: targetAcademy,
          updated_at: new Date().toISOString(),
        },
      },
    });

    revalidatePath("/superadmin/settings");
    revalidatePath("/superadmin/academies");
    return {
      success: true,
      message: `Kebijakan retensi berhasil disimpan (${rawDays} hari).`,
    };
  } catch (error: any) {
    console.error("Gagal menyimpan konfigurasi retensi data:", error);
    return { error: error?.message || "Gagal menyimpan konfigurasi." };
  }
}

export async function executeManualPurgeAction(): Promise<{
  success?: boolean;
  error?: string;
  result?: PurgeResult;
}> {
  const auth = await requireSuperadminSession();
  if ("error" in auth) return { error: auth.error };

  try {
    const result = await purgeExpiredTenantUsers({ force: true });

    // Catat audit log pembersihan manual
    await prisma.auditLog.create({
      data: {
        superadmin_id: auth.session.id,
        action: "MANUAL_PURGE_EXPIRED_USERS",
        entity_type: "PlatformSetting",
        details: {
          retention_days: result.retentionDays,
          cutoff_date: result.cutoffDate,
          purged_staff_count: result.purgedStaffCount,
          purged_student_count: result.purgedStudentCount,
          purged_academy_count: result.purgedAcademyCount,
          timestamp: new Date().toISOString(),
        },
      },
    });

    revalidatePath("/superadmin/settings");
    revalidatePath("/superadmin/academies");
    revalidatePath("/superadmin/dashboard");

    return {
      success: true,
      result,
    };
  } catch (error: any) {
    console.error("Manual purge error:", error);
    return { error: error?.message || "Gagal menjalankan pembersihan data." };
  }
}

export async function saveTrialAiCreditsAction(formData: FormData): Promise<{
  success?: boolean;
  error?: string;
  message?: string;
  credits?: number;
}> {
  const auth = await requireSuperadminSession();
  if ("error" in auth) return { error: auth.error };

  const rawCredits = parseInt(formData.get("trial_ai_quiz_credits") as string, 10);
  if (isNaN(rawCredits) || rawCredits < 0 || rawCredits > 10000) {
    return { error: "Batas credit AI masa Trial harus berupa angka antara 0 hingga 10.000." };
  }

  const creditsToSave = Math.max(0, Math.floor(rawCredits));

  try {
    await saveTrialAiQuizCredits(creditsToSave);

    try {
      await prisma.auditLog.create({
        data: {
          superadmin_id: auth.session.id,
          action: "UPDATE_TRIAL_AI_CREDITS",
          entity_type: "PlatformSetting",
          details: { trial_ai_quiz_credits: creditsToSave },
        },
      });
    } catch (auditErr) {
      console.error("Audit log trial AI credits warning:", auditErr);
    }

    revalidatePath("/superadmin/settings");
    return {
      success: true,
      credits: creditsToSave,
      message: `Kuota credit AI masa Trial berhasil disimpan menjadi ${creditsToSave.toLocaleString("id-ID")} credit.`,
    };
  } catch (error: any) {
    console.error("Save trial AI credits error:", error);
    return { error: error?.message || "Gagal menyimpan pengaturan credit AI masa Trial." };
  }
}

export async function sendTestTelegramAction(): Promise<{
  success?: boolean;
  error?: string;
  message?: string;
}> {
  const auth = await requireSuperadminSession();
  if ("error" in auth) return { error: auth.error };

  const { sendTelegramAlert } = await import("@/lib/telegram");
  const nowStr = new Date().toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const res = await sendTelegramAlert(
    [
      "🔔 <b>Tes Notifikasi Telegram — BimbelSync</b>",
      "",
      "Koneksi Bot Telegram Superadmin berhasil terhubung!",
      `🕒 <i>${nowStr}</i>`,
    ].join("\n")
  );

  if (!res.sent) {
    return {
      error: res.error || "Gagal mengirim pesan tes ke Telegram.",
    };
  }

  return {
    success: true,
    message: "Pesan tes berhasil dikirim! Silakan cek Telegram di HP Anda.",
  };
}

export async function sendDailyDigestNowAction(): Promise<{
  success?: boolean;
  error?: string;
  message?: string;
}> {
  const auth = await requireSuperadminSession();
  if ("error" in auth) return { error: auth.error };

  try {
    const { gatherAndSendDailyDigest } = await import("@/lib/superadmin-digest");
    const result = await gatherAndSendDailyDigest();

    if (!result.telegramResult.sent) {
      return {
        error: result.telegramResult.error || "Gagal mengirim ringkasan harian ke Telegram.",
      };
    }

    return {
      success: true,
      message: `Ringkasan harian terkirim (${result.stats.newTrialsRecent} trial baru, ${result.stats.expiringTrialCount} trial akan berakhir, ${result.stats.pendingProofCount} menunggu verifikasi).`,
    };
  } catch (error: any) {
    console.error("Send daily digest manual error:", error);
    return { error: error?.message || "Gagal memproses ringkasan harian." };
  }
}

export async function activateTelegramWebhookAction(origin?: string): Promise<{
  success?: boolean;
  error?: string;
  message?: string;
  webhookUrl?: string;
}> {
  const auth = await requireSuperadminSession();
  if ("error" in auth) return { error: auth.error };

  const { getTelegramAppBaseUrl, registerTelegramBotWebhook } = await import("@/lib/telegram");
  const baseUrl = (origin && origin.startsWith("https://") ? origin : getTelegramAppBaseUrl()).replace(
    /\/+$/,
    ""
  );
  const webhookUrl = `${baseUrl}/api/telegram/webhook`;

  const res = await registerTelegramBotWebhook(webhookUrl);
  if (!res.success) {
    return { error: res.error || "Gagal mengaktifkan webhook 2-arah Telegram." };
  }

  revalidatePath("/superadmin/settings");
  return {
    success: true,
    webhookUrl,
    message: `Bot Telegram 2-arah & menu perintah '/' berhasil diaktifkan pada ${webhookUrl}`,
  };
}

export async function pollTelegramUpdatesAction(): Promise<{
  success?: boolean;
  error?: string;
  message?: string;
}> {
  const auth = await requireSuperadminSession();
  if ("error" in auth) return { error: auth.error };

  const { pollTelegramUpdatesOnce, syncTelegramBotCommands } = await import("@/lib/telegram");
  const { handleTelegramCommand } = await import("@/lib/telegram-commands");

  await syncTelegramBotCommands();
  const res = await pollTelegramUpdatesOnce(handleTelegramCommand);

  if (!res.success) {
    return { error: res.error || "Gagal memproses pesan masuk Telegram." };
  }

  return {
    success: true,
    message:
      res.processedCount > 0
        ? `Berhasil memproses & membalas ${res.processedCount} pesan masuk di Telegram! Menu '/' juga sudah disinkronkan.`
        : "Menu perintah '/' disinkronkan. Tidak ada pesan baru yang menunggu di Telegram.",
  };
}
