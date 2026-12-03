import crypto from "crypto";

const TELEGRAM_API_BASE = "https://api.telegram.org";

// Cache throttle in-memory agar error yang sama tidak membanjiri Telegram (cooldown 5 menit)
const recentErrorAlertMap = new Map<string, number>();
const ERROR_ALERT_COOLDOWN_MS = 5 * 60 * 1000;

export function escapeTelegramHtml(value: string | null | undefined): string {
  if (!value) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeHtml(value: string | null | undefined): string {
  return escapeTelegramHtml(value);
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

export function formatTelegramRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatRupiah(amount: number): string {
  return formatTelegramRupiah(amount);
}

export function getTelegramAppBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    "https://bimbelsync.web.id"
  ).replace(/\/+$/, "");
}

function getAppBaseUrl(): string {
  return getTelegramAppBaseUrl();
}

export function getAuthorizedTelegramChatIds(): string[] {
  const rawChats = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim() || "";
  return rawChats
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

export function isAuthorizedTelegramChat(chatId: string | number | null | undefined): boolean {
  if (chatId === null || chatId === undefined) return false;
  const normalized = String(chatId).trim();
  if (!normalized) return false;
  return getAuthorizedTelegramChatIds().includes(normalized);
}

/**
 * Menghasilkan secret token verifikasi header X-Telegram-Bot-Api-Secret-Token.
 * Mengutamakan TELEGRAM_WEBHOOK_SECRET jika diatur di .env, atau HMAC deterministik dari token + JWT_SECRET.
 */
export function getTelegramWebhookSecret(): string | null {
  const explicit = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (explicit) return explicit;

  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return null;

  const salt = process.env.JWT_SECRET?.trim() || "bimbelsync-telegram-webhook";
  return crypto.createHmac("sha256", salt).update(token).digest("hex");
}

export function isTelegramConfigured(): {
  configured: boolean;
  hasToken: boolean;
  chatCount: number;
} {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() || "";
  const chatIds = getAuthorizedTelegramChatIds();

  return {
    configured: Boolean(token && chatIds.length > 0),
    hasToken: Boolean(token),
    chatCount: chatIds.length,
  };
}

/**
 * Mengirim pesan HTML ke satu chatId Telegram spesifik.
 */
export async function sendTelegramMessageToChat(
  chatId: string | number,
  htmlMessage: string
): Promise<{ sent: boolean; error?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    return { sent: false, error: "TELEGRAM_BOT_TOKEN belum diatur di .env." };
  }

  const endpoint = `${TELEGRAM_API_BASE}/bot${token}/sendMessage`;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(6000),
      body: JSON.stringify({
        chat_id: String(chatId),
        text: htmlMessage.slice(0, 4096),
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return { sent: false, error: `HTTP ${res.status}: ${body}` };
    }
    return { sent: true };
  } catch (err: any) {
    return { sent: false, error: err?.message || "Gagal menghubungi Telegram API." };
  }
}

/**
 * Mengirim pesan HTML ke seluruh chat ID Telegram Superadmin.
 * Selalu fail-safe (tidak pernah melempar exception ke proses bisnis utama).
 */
export async function sendTelegramAlert(htmlMessage: string): Promise<{
  sent: boolean;
  skipped?: boolean;
  error?: string;
}> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatIds = getAuthorizedTelegramChatIds();

  if (!token || chatIds.length === 0) {
    return {
      sent: false,
      skipped: true,
      error: "TELEGRAM_BOT_TOKEN atau TELEGRAM_ADMIN_CHAT_ID belum diatur di .env.",
    };
  }

  try {
    const results = await Promise.all(
      chatIds.map((chatId) => sendTelegramMessageToChat(chatId, htmlMessage))
    );

    const anySucceeded = results.some((r) => r.sent);
    if (!anySucceeded) {
      const firstErr = results.find((r) => r.error)?.error || "Gagal mengirim pesan Telegram.";
      console.error("[Telegram Alert Error]:", firstErr);
      return { sent: false, error: firstErr };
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

export const TELEGRAM_BOT_COMMANDS = [
  { command: "stats", description: "Ringkasan KPI platform & MRR" },
  { command: "trial", description: "Daftar akun Trial aktif & hampir habis" },
  { command: "pending", description: "Bukti bayar menunggu verifikasi" },
  { command: "overdue", description: "Tagihan platform lewat jatuh tempo" },
  { command: "omzet", description: "Pendapatan bulan ini vs bulan lalu" },
  { command: "ai", description: "Pemakaian credit AI Generator bulan ini" },
  { command: "audit", description: "5 aktivitas audit terbaru" },
  { command: "cek", description: "Cek detail 1 bimbel (/cek nama)" },
  { command: "ringkasan", description: "Kirim laporan Daily Digest sekarang" },
  { command: "help", description: "Lihat daftar perintah bot" },
];

export interface TelegramWebhookStatus {
  url: string;
  pendingUpdateCount: number;
  lastErrorMessage?: string;
}

/**
 * Mengambil status webhook aktif dari Telegram Bot API (getWebhookInfo).
 */
export async function getTelegramWebhookStatus(): Promise<TelegramWebhookStatus | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return null;

  try {
    const res = await fetch(`${TELEGRAM_API_BASE}/bot${token}/getWebhookInfo`, {
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.ok || !data?.result) return null;
    return {
      url: String(data.result.url || ""),
      pendingUpdateCount: Number(data.result.pending_update_count || 0),
      lastErrorMessage: data.result.last_error_message
        ? String(data.result.last_error_message)
        : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Mendaftarkan URL webhook HTTPS + daftar slash command ke Telegram Bot API.
 */
export async function registerTelegramBotWebhook(webhookUrl: string): Promise<{
  success: boolean;
  webhookUrl?: string;
  error?: string;
}> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const secret = getTelegramWebhookSecret();

  if (!token || !secret) {
    return {
      success: false,
      error: "TELEGRAM_BOT_TOKEN belum diatur di .env.",
    };
  }

  if (!webhookUrl.startsWith("https://")) {
    return {
      success: false,
      error:
        "Webhook Telegram mewajibkan URL HTTPS publik (misal domain Vercel/production, bukan http://localhost).",
    };
  }

  try {
    const [whRes, cmdRes] = await Promise.all([
      fetch(`${TELEGRAM_API_BASE}/bot${token}/setWebhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          url: webhookUrl,
          secret_token: secret,
          allowed_updates: ["message"],
          drop_pending_updates: false,
        }),
      }),
      fetch(`${TELEGRAM_API_BASE}/bot${token}/setMyCommands`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          commands: TELEGRAM_BOT_COMMANDS,
        }),
      }),
    ]);

    const whJson = await whRes.json().catch(() => ({}));
    if (!whRes.ok || !whJson?.ok) {
      return {
        success: false,
        error: whJson?.description || `Gagal mengatur webhook (HTTP ${whRes.status}).`,
      };
    }

    if (!cmdRes.ok) {
      console.warn("[Telegram setMyCommands warning]: HTTP", cmdRes.status);
    }

    return { success: true, webhookUrl };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "Gagal menghubungi Telegram API untuk mendaftarkan webhook.",
    };
  }
}

/**
 * Menyinkronkan daftar slash command bot Telegram (/stats, /trial, dll) tanpa mengubah webhook.
 */
export async function syncTelegramBotCommands(): Promise<{ success: boolean; error?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    return { success: false, error: "TELEGRAM_BOT_TOKEN belum diatur di .env." };
  }

  try {
    const res = await fetch(`${TELEGRAM_API_BASE}/bot${token}/setMyCommands`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(6000),
      body: JSON.stringify({ commands: TELEGRAM_BOT_COMMANDS }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.ok) {
      return { success: false, error: json?.description || `HTTP ${res.status}` };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Gagal menyinkronkan menu command." };
  }
}

/**
 * Menarik update pesan masuk Telegram sekali (mode pengujian lokal sebelum webhook HTTPS aktif).
 */
export async function pollTelegramUpdatesOnce(
  onCommand: (text: string) => Promise<{ replyHtml: string | null }>
): Promise<{
  success: boolean;
  processedCount: number;
  error?: string;
}> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    return { success: false, processedCount: 0, error: "TELEGRAM_BOT_TOKEN belum diatur." };
  }

  try {
    const webhookInfo = await getTelegramWebhookStatus();
    if (webhookInfo?.url) {
      return {
        success: false,
        processedCount: 0,
        error: `Webhook sudah aktif di ${webhookInfo.url}. Chat ke bot akan dibalas otomatis tanpa polling manual.`,
      };
    }

    const res = await fetch(`${TELEGRAM_API_BASE}/bot${token}/getUpdates?timeout=0`, {
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) {
      return {
        success: false,
        processedCount: 0,
        error: data?.description || `HTTP ${res.status}`,
      };
    }

    const updates = Array.isArray(data.result) ? data.result : [];
    if (updates.length === 0) {
      return { success: true, processedCount: 0 };
    }

    let maxUpdateId = 0;
    let processedCount = 0;

    for (const upd of updates) {
      if (typeof upd.update_id === "number" && upd.update_id > maxUpdateId) {
        maxUpdateId = upd.update_id;
      }

      const msg = upd.message || upd.edited_message;
      const chatId = msg?.chat?.id;
      const text = typeof msg?.text === "string" ? msg.text : "";
      if (!chatId || !text || !isAuthorizedTelegramChat(chatId)) continue;

      const result = await onCommand(text);
      if (result.replyHtml) {
        await sendTelegramMessageToChat(chatId, result.replyHtml);
      }
      processedCount++;
    }

    if (maxUpdateId > 0) {
      await fetch(`${TELEGRAM_API_BASE}/bot${token}/getUpdates?offset=${maxUpdateId + 1}&timeout=0`, {
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      }).catch(() => {});
    }

    return { success: true, processedCount };
  } catch (err: any) {
    return {
      success: false,
      processedCount: 0,
      error: err?.message || "Gagal mengambil pesan masuk Telegram.",
    };
  }
}
