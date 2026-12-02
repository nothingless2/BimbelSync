const TELEGRAM_API_BASE = "https://api.telegram.org";

// Cache throttle in-memory agar error yang sama tidak membanjiri Telegram (cooldown 5 menit)
const recentErrorAlertMap = new Map<string, number>();
const ERROR_ALERT_COOLDOWN_MS = 5 * 60 * 1000;

function escapeHtml(value: string | null | undefined): string {
  if (!value) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function formatWhatsAppUrl(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) {
    return `https://wa.me/62${digits.slice(1)}`;
  }
  if (digits.startsWith("62")) {
    return `https://wa.me/${digits}`;
  }
  return `https://wa.me/${digits}`;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function getAppBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    "https://bimbelsync.web.id"
  ).replace(/\/+$/, "");
}

export function isTelegramConfigured(): {
  configured: boolean;
  hasToken: boolean;
  chatCount: number;
} {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() || "";
  const rawChats = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim() || "";
  const chatIds = rawChats
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  return {
    configured: Boolean(token && chatIds.length > 0),
    hasToken: Boolean(token),
    chatCount: chatIds.length,
  };
}

/**
 * Mengirim pesan HTML ke chat ID Telegram Superadmin.
 * Selalu fail-safe (tidak pernah melempar exception ke proses bisnis utama).
 */
export async function sendTelegramAlert(htmlMessage: string): Promise<{
  sent: boolean;
  skipped?: boolean;
  error?: string;
}> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const rawChats = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();

  if (!token || !rawChats) {
    return {
      sent: false,
      skipped: true,
      error: "TELEGRAM_BOT_TOKEN atau TELEGRAM_ADMIN_CHAT_ID belum diatur di .env.",
    };
  }

  const chatIds = rawChats
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  if (chatIds.length === 0) {
    return {
      sent: false,
      skipped: true,
      error: "TELEGRAM_ADMIN_CHAT_ID kosong.",
    };
  }

  const endpoint = `${TELEGRAM_API_BASE}/bot${token}/sendMessage`;

  try {
    const results = await Promise.allSettled(
      chatIds.map(async (chatId) => {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(5000),
          body: JSON.stringify({
            chat_id: chatId,
            text: htmlMessage,
            parse_mode: "HTML",
            disable_web_page_preview: true,
          }),
        });

        if (!res.ok) {
          const body = await res.text().catch(() => "");
          throw new Error(`HTTP ${res.status}: ${body}`);
        }
        return true;
      })
    );

    const anySucceeded = results.some((r) => r.status === "fulfilled");
    if (!anySucceeded) {
      const firstRejected = results.find(
        (r): r is PromiseRejectedResult => r.status === "rejected"
      );
      const errMsg = firstRejected?.reason?.message || "Gagal mengirim pesan Telegram.";
      console.error("[Telegram Alert Error]:", errMsg);
      return { sent: false, error: errMsg };
    }

    return { sent: true };
  } catch (err: any) {
    console.error("[Telegram Alert Exception]:", err?.message || err);
    return { sent: false, error: err?.message || "Gagal menghubungi Telegram API." };
  }
}

export async function notifyNewTrialAcademy(params: {
  academyName: string;
  pathUrl: string;
  adminName: string;
  adminEmail: string;
  adminPhone?: string | null;
  planName: string;
  trialDueDate: Date;
}): Promise<void> {
  const baseUrl = getAppBaseUrl();
  const waUrl = formatWhatsAppUrl(params.adminPhone);
  const dueStr = params.trialDueDate.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const lines = [
    "🎉 <b>Pendaftar Trial Baru — BimbelSync</b>",
    "",
    `🏫 <b>Bimbel:</b> ${escapeHtml(params.academyName)}`,
    `🔗 <b>Slug:</b> <code>/${escapeHtml(params.pathUrl)}</code>`,
    `👤 <b>Admin:</b> ${escapeHtml(params.adminName)}`,
    `📧 <b>Email:</b> ${escapeHtml(params.adminEmail)}`,
    `📱 <b>No. WA:</b> ${escapeHtml(params.adminPhone || "-")}${
      waUrl ? ` (<a href="${waUrl}">Chat WA</a>)` : ""
    }`,
    `📦 <b>Paket Trial:</b> ${escapeHtml(params.planName)} (s.d. ${escapeHtml(dueStr)})`,
    "",
    `👉 <a href="${baseUrl}/superadmin/academies">Buka Portal Tenant Superadmin</a>`,
  ];

  await sendTelegramAlert(lines.join("\n"));
}

export async function notifyPlatformPaymentProof(params: {
  academyName: string;
  pathUrl: string;
  invoiceNumber: string;
  amount: number;
  billingPeriod: string;
  planName: string;
}): Promise<void> {
  const baseUrl = getAppBaseUrl();
  const lines = [
    "💸 <b>Bukti Transfer Langganan Masuk</b>",
    "",
    `🏫 <b>Bimbel:</b> ${escapeHtml(params.academyName)} (<code>/${escapeHtml(
      params.pathUrl
    )}</code>)`,
    `🧾 <b>Invoice:</b> <code>${escapeHtml(params.invoiceNumber)}</code>`,
    `📦 <b>Paket:</b> ${escapeHtml(params.planName)} (${escapeHtml(params.billingPeriod)})`,
    `💰 <b>Nominal:</b> <b>${escapeHtml(formatRupiah(params.amount))}</b>`,
    "",
    `✅ <a href="${baseUrl}/superadmin/billing">Verifikasi Sekarang di Billing</a>`,
  ];

  await sendTelegramAlert(lines.join("\n"));
}

export async function notifyDailyPlatformDigest(params: {
  activeTrialCount: number;
  newTrialsRecent: number;
  expiringTrials: Array<{
    name: string;
    pathUrl: string;
    dueDate: Date;
    adminPhone: string | null;
  }>;
  pendingProofCount: number;
  unpaidCount: number;
  overdueCount: number;
}): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const baseUrl = getAppBaseUrl();
  const todayStr = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const lines: string[] = [
    `📊 <b>Ringkasan Harian BimbelSync</b>`,
    `<i>${escapeHtml(todayStr)}</i>`,
    "",
    `🆕 <b>Trial Baru (~24–48 jam):</b> ${params.newTrialsRecent} bimbel (Total Trial aktif: ${params.activeTrialCount})`,
    `⏳ <b>Menunggu Verifikasi Bukti Bayar:</b> ${params.pendingProofCount} invoice`,
    `🧾 <b>Invoice Unpaid / Overdue:</b> ${params.unpaidCount} unpaid • ${params.overdueCount} overdue`,
  ];

  if (params.expiringTrials.length > 0) {
    lines.push("", "⚠️ <b>Trial Berakhir dalam 1–3 Hari (Follow-Up):</b>");
    for (const item of params.expiringTrials.slice(0, 10)) {
      const dueStr = item.dueDate.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
      });
      const wa = formatWhatsAppUrl(item.adminPhone);
      lines.push(
        `• <b>${escapeHtml(item.name)}</b> (exp ${escapeHtml(dueStr)})${
          wa ? ` — <a href="${wa}">Chat WA</a>` : ""
        }`
      );
    }
    if (params.expiringTrials.length > 10) {
      lines.push(`• ...dan ${params.expiringTrials.length - 10} lainnya`);
    }
  } else {
    lines.push("", "✅ Tidak ada akun Trial yang akan kedaluwarsa 3 hari ke depan.");
  }

  lines.push(
    "",
    `👉 <a href="${baseUrl}/superadmin/dashboard">Buka Dashboard Superadmin</a>`
  );

  return sendTelegramAlert(lines.join("\n"));
}

/**
 * Mengirim notifikasi alert error kritis ke Telegram Superadmin dengan cooldown 5 menit per jenis error.
 * Selalu fail-safe dan tidak pernah melempar exception.
 */
export async function notifyCriticalSystemError(params: {
  source: string;
  message: string;
  details?: string;
  severity?: "CRITICAL" | "WARNING";
}): Promise<void> {
  try {
    const cleanSource = params.source.trim().slice(0, 120);
    const cleanMessage = params.message.trim().slice(0, 400);
    const dedupKey = `${cleanSource}::${cleanMessage.slice(0, 120)}`;
    const now = Date.now();
    const lastSentAt = recentErrorAlertMap.get(dedupKey);

    if (lastSentAt && now - lastSentAt < ERROR_ALERT_COOLDOWN_MS) {
      return;
    }
    recentErrorAlertMap.set(dedupKey, now);

    // Bersihkan cache lama bila terlalu besar
    if (recentErrorAlertMap.size > 100) {
      for (const [key, ts] of recentErrorAlertMap.entries()) {
        if (now - ts >= ERROR_ALERT_COOLDOWN_MS) {
          recentErrorAlertMap.delete(key);
        }
      }
    }

    const severity = params.severity || "CRITICAL";
    const icon = severity === "WARNING" ? "⚠️" : "🚨";
    const timeStr = new Date().toLocaleString("id-ID", {
      dateStyle: "medium",
      timeStyle: "medium",
    });

    const lines = [
      `${icon} <b>[${severity}] Alert Sistem BimbelSync</b>`,
      "",
      `📍 <b>Sumber:</b> <code>${escapeHtml(cleanSource)}</code>`,
      `❌ <b>Error:</b> ${escapeHtml(cleanMessage)}`,
    ];

    if (params.details?.trim()) {
      lines.push(
        `🔎 <b>Detail:</b> <code>${escapeHtml(params.details.trim().slice(0, 350))}</code>`
      );
    }

    lines.push(`🕒 <b>Waktu:</b> ${escapeHtml(timeStr)}`);

    await sendTelegramAlert(lines.join("\n"));
  } catch (err) {
    console.error("[Telegram Error Alert Exception]:", err);
  }
}
