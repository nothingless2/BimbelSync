export const dynamic = "force-dynamic";

import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  getTelegramWebhookSecret,
  isAuthorizedTelegramChat,
  notifyCriticalSystemError,
  sendTelegramMessageToChat,
} from "@/lib/telegram";
import { handleTelegramCommand } from "@/lib/telegram-commands";

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Telegram Bot Webhook (2-Arah Read-Only untuk Superadmin).
 * Memverifikasi secret header Telegram dan Chat ID Superadmin sebelum menjalankan command.
 */
export async function POST(request: Request) {
  const expectedSecret = getTelegramWebhookSecret();
  const incomingSecret = request.headers.get("x-telegram-bot-api-secret-token") || "";

  if (!expectedSecret || !timingSafeMatch(incomingSecret, expectedSecret)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let update: any;
  try {
    update = await request.json();
  } catch {
    return NextResponse.json({ ok: true });
  }

  const message = update?.message || update?.edited_message;
  const chatId = message?.chat?.id;
  const text = typeof message?.text === "string" ? message.text : "";

  if (!chatId || !text) {
    return NextResponse.json({ ok: true });
  }

  // Abaikan pesan dari chat ID yang tidak terdaftar di TELEGRAM_ADMIN_CHAT_ID
  if (!isAuthorizedTelegramChat(chatId)) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    const result = await handleTelegramCommand(text);
    if (result.replyHtml) {
      await sendTelegramMessageToChat(chatId, result.replyHtml);
    }
  } catch (err: any) {
    console.error("Telegram webhook command error:", err);
    await notifyCriticalSystemError({
      source: "Telegram Webhook Command",
      message: err?.message || "Gagal memproses perintah Telegram.",
      details: text.slice(0, 100),
      severity: "WARNING",
    });
    await sendTelegramMessageToChat(
      chatId,
      "⚠️ Terjadi kendala saat mengambil data perintah tersebut. Silakan coba lagi."
    );
  }

  // Selalu balas 200 OK agar Telegram tidak melakukan retry loop
  return NextResponse.json({ ok: true });
}
