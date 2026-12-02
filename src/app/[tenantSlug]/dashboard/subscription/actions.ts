"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireAdminSession } from "@/lib/session";
import { notifyPlatformPaymentProof } from "@/lib/telegram";

export async function uploadPlatformInvoiceProofAction(tenantSlug: string, invoiceId: string, base64Url: string) {
  const auth = await requireAdminSession();
  if ('error' in auth) return { error: auth.error };
  const session = auth.session;

  if (session.tenant_slug && session.tenant_slug !== tenantSlug) {
    return { error: "Akses ditolak." };
  }

  try {
    const invoice = await prisma.platformInvoice.findUnique({
      where: { id: invoiceId },
      include: {
        academy: { select: { name: true, path_url: true } },
        plan: { select: { name: true } },
      },
    });

    if (!invoice) return { error: "Tagihan tidak ditemukan." };
    if (invoice.academy_id !== session.academy_id) return { error: "Akses ditolak." };
    if (invoice.payment_status === "PAID") return { error: "Tagihan sudah lunas." };

    await prisma.platformInvoice.update({
      where: { id: invoiceId },
      data: {
        proof_of_payment_url: base64Url,
      }
    });

    // Kirim notifikasi instan ke Telegram Superadmin (non-blocking)
    try {
      const invoiceNumber = `INV-${invoice.id.slice(0, 8).toUpperCase()}`;
      const periodText = new Date(invoice.billing_period).toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      });
      await notifyPlatformPaymentProof({
        academyName: invoice.academy?.name || tenantSlug,
        pathUrl: invoice.academy?.path_url || tenantSlug,
        invoiceNumber,
        amount: invoice.amount,
        billingPeriod: periodText,
        planName: invoice.plan?.name || "Langganan",
      });
    } catch (tgErr) {
      console.error("Telegram notification error (payment proof):", tgErr);
    }

    revalidatePath(`/${tenantSlug}/dashboard/subscription`);
    revalidatePath("/superadmin/billing");
    return { success: true };
  } catch (error) {
    console.error("uploadPlatformInvoiceProofAction error:", error);
    return { error: "Terjadi kesalahan saat mengunggah bukti pembayaran." };
  }
}
