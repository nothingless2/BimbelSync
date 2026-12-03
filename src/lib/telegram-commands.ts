import prisma from "@/lib/prisma";
import { addDays, endOfDay, startOfDay } from "date-fns";
import { calculateEffectiveAcademyMRR } from "@/lib/pricing";
import { getAiQuizCreditStatus, getPlanResourceLimit } from "@/lib/subscription";
import { gatherAndSendDailyDigest } from "@/lib/superadmin-digest";
import {
  escapeTelegramHtml,
  formatTelegramRupiah,
  formatWhatsAppUrl,
  getTelegramAppBaseUrl,
} from "@/lib/telegram";

export interface TelegramCommandResult {
  replyHtml: string | null;
}

function buildHelpMessage(): string {
  return [
    "🤖 <b>Bot Superadmin BimbelSync (Mode Read-Only)</b>",
    "",
    "<b>Pemantauan Cepat:</b>",
    "• /stats — Ringkasan KPI, MRR, &amp; status tenant",
    "• /trial — Daftar akun Trial aktif &amp; hampir berakhir",
    "• /pending — Bukti transfer menunggu verifikasi",
    "• /overdue — Tagihan platform lewat jatuh tempo",
    "• /omzet — Pemasukan bulan ini vs bulan lalu",
    "• /ai — Pemakaian credit AI Generator bulan ini",
    "• /audit — 5 aktivitas Audit Log terbaru",
    "• /cek <code>nama/slug</code> — Detail status 1 bimbel",
    "• /ringkasan — Laporan lengkap Daily Digest sekarang",
    "• /help — Tampilkan daftar perintah ini",
  ].join("\n");
}

async function handleStatsCommand(): Promise<string> {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const [
    academies,
    invoices,
    totalStudents,
    totalStaff,
    aiAgg,
  ] = await Promise.all([
    prisma.academy.findMany({
      where: { deleted_at: null },
      select: {
        id: true,
        subscription_status: true,
        plan: { select: { price: true } },
      },
    }),
    prisma.platformInvoice.findMany({
      where: {
        academy: { deleted_at: null },
        payment_status: { in: ["PAID", "UNPAID", "OVERDUE"] },
      },
      select: {
        academy_id: true,
        amount: true,
        duration_months: true,
        payment_status: true,
        billing_period: true,
        paid_at: true,
        due_date: true,
        proof_of_payment_url: true,
      },
    }),
    prisma.student.count({ where: { deleted_at: null } }),
    prisma.staff.count({ where: { deleted_at: null, academy_id: { not: null } } }),
    prisma.aiQuizUsageLog.aggregate({
      where: {
        created_at: { gte: startOfMonth, lt: startOfNextMonth },
      },
      _sum: { credits_used: true, questions_generated: true },
      _count: { id: true },
    }),
  ]);

  let activeCount = 0;
  let trialCount = 0;
  let suspendedOrExpiredCount = 0;
  const activeAcademies: typeof academies = [];

  for (const a of academies) {
    if (a.subscription_status === "ACTIVE") {
      activeCount++;
      activeAcademies.push(a);
    } else if (a.subscription_status === "TRIAL") {
      trialCount++;
    } else {
      suspendedOrExpiredCount++;
    }
  }

  const invoicesByAcademy = new Map<string, typeof invoices>();
  let pendingProofCount = 0;
  let unpaidTotal = 0;
  let overdueCount = 0;

  for (const inv of invoices) {
    const list = invoicesByAcademy.get(inv.academy_id) ?? [];
    list.push(inv);
    invoicesByAcademy.set(inv.academy_id, list);

    if (inv.payment_status !== "PAID") {
      unpaidTotal += inv.amount;
      if (inv.proof_of_payment_url) pendingProofCount++;
      if (inv.payment_status === "OVERDUE") overdueCount++;
    }
  }

  const currentMRR = activeAcademies.reduce(
    (sum, a) =>
      sum + calculateEffectiveAcademyMRR(a.plan.price, invoicesByAcademy.get(a.id) ?? []),
    0
  );

  const aiCredits = aiAgg._sum.credits_used || 0;
  const aiRequests = aiAgg._count.id || 0;
  const baseUrl = getTelegramAppBaseUrl();

  return [
    "📊 <b>Statistik Platform BimbelSync</b>",
    "",
    `🏫 <b>Tenant:</b> ${activeCount} Aktif • ${trialCount} Trial • ${suspendedOrExpiredCount} Nonaktif/Expired`,
    `👥 <b>Total Pengguna Aktif:</b> ${totalStudents.toLocaleString("id-ID")} Siswa • ${totalStaff.toLocaleString("id-ID")} Staf/Tutor`,
    `💵 <b>Estimasi MRR Aktual:</b> <b>${escapeTelegramHtml(formatTelegramRupiah(currentMRR))}/bln</b>`,
    `🧾 <b>Tagihan Pending/Piutang:</b> ${escapeTelegramHtml(formatTelegramRupiah(unpaidTotal))} (${pendingProofCount} bukti masuk • ${overdueCount} overdue)`,
    `✨ <b>Pemakaian AI Bulan Ini:</b> ${aiCredits.toLocaleString("id-ID")} credit (${aiRequests}x generate)`,
    "",
    `👉 <a href="${baseUrl}/superadmin/dashboard">Buka Dashboard Superadmin</a>`,
  ].join("\n");
}

async function handleTrialCommand(): Promise<string> {
  const now = new Date();
  const startToday = startOfDay(now);
  const endH3 = endOfDay(addDays(now, 3));

  const trials = await prisma.academy.findMany({
    where: {
      deleted_at: null,
      subscription_status: "TRIAL",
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
      _count: {
        select: {
          students: { where: { deleted_at: null } },
        },
      },
    },
    orderBy: { subscription_due_date: "asc" },
    take: 15,
  });

  if (trials.length === 0) {
    return "🕒 Saat ini tidak ada bimbel yang sedang dalam masa <b>Trial</b>.";
  }

  const lines = [`🕒 <b>Daftar Akun Trial Aktif (${trials.length})</b>`, ""];
  for (const t of trials) {
    const due = t.subscription_due_date ? new Date(t.subscription_due_date) : null;
    const isSoon = due ? due >= startToday && due <= endH3 : false;
    const isExpired = due ? due < startToday : false;
    const dueLabel = due
      ? due.toLocaleDateString("id-ID", { day: "numeric", month: "short" })
      : "-";
    const phone = t.staff[0]?.phone || t.phone;
    const waUrl = formatWhatsAppUrl(phone);
    const badge = isExpired ? "🔴 Expired" : isSoon ? "🟠 Segera Habis" : "🟢 Aktif";

    lines.push(
      `• <b>${escapeTelegramHtml(t.name)}</b> (<code>/${escapeTelegramHtml(
        t.path_url
      )}</code>) — ${badge} (s.d. ${escapeTelegramHtml(dueLabel)}, ${
        t._count.students
      } siswa)${waUrl ? ` • <a href="${waUrl}">WA</a>` : ""}`
    );
  }

  lines.push(
    "",
    `👉 <a href="${getTelegramAppBaseUrl()}/superadmin/academies">Kelola di Academies</a>`
  );
  return lines.join("\n");
}

async function handlePendingCommand(): Promise<string> {
  const pendingInvoices = await prisma.platformInvoice.findMany({
    where: {
      academy: { deleted_at: null },
      payment_status: { in: ["UNPAID", "OVERDUE"] },
      proof_of_payment_url: { not: null },
    },
    include: {
      academy: { select: { name: true, path_url: true } },
      plan: { select: { name: true } },
    },
    orderBy: { due_date: "asc" },
    take: 15,
  });

  if (pendingInvoices.length === 0) {
    return "✅ Tidak ada bukti transfer langganan yang sedang menunggu verifikasi.";
  }

  const lines = [
    `⏳ <b>Bukti Transfer Menunggu Verifikasi (${pendingInvoices.length})</b>`,
    "",
  ];
  for (const inv of pendingInvoices) {
    const invNo = `INV-${inv.id.slice(0, 8).toUpperCase()}`;
    lines.push(
      `• <b>${escapeTelegramHtml(inv.academy.name)}</b> (<code>${invNo}</code>) — ${escapeTelegramHtml(
        inv.plan.name
      )} • <b>${escapeTelegramHtml(formatTelegramRupiah(inv.amount))}</b>`
    );
  }
  lines.push(
    "",
    `✅ <a href="${getTelegramAppBaseUrl()}/superadmin/billing">Verifikasi di Platform Billing</a>`
  );
  return lines.join("\n");
}

async function handleOverdueCommand(): Promise<string> {
  const startToday = startOfDay(new Date());

  const overdueInvoices = await prisma.platformInvoice.findMany({
    where: {
      academy: { deleted_at: null },
      OR: [
        { payment_status: "OVERDUE" },
        { payment_status: "UNPAID", due_date: { lt: startToday } },
      ],
    },
    include: {
      academy: {
        select: {
          name: true,
          path_url: true,
          phone: true,
          staff: {
            where: { role: "ADMIN", deleted_at: null },
            select: { phone: true },
            take: 1,
          },
        },
      },
      plan: { select: { name: true } },
    },
    orderBy: { due_date: "asc" },
    take: 15,
  });

  if (overdueInvoices.length === 0) {
    return "✅ Tidak ada tagihan platform yang melewati jatuh tempo saat ini.";
  }

  const lines = [`🚨 <b>Tagihan Lewat Jatuh Tempo (${overdueInvoices.length})</b>`, ""];
  for (const inv of overdueInvoices) {
    const dueStr = new Date(inv.due_date).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const phone = inv.academy.staff[0]?.phone || inv.academy.phone;
    const waUrl = formatWhatsAppUrl(phone);
    lines.push(
      `• <b>${escapeTelegramHtml(inv.academy.name)}</b> — <b>${escapeTelegramHtml(
        formatTelegramRupiah(inv.amount)
      )}</b> (${escapeTelegramHtml(inv.plan.name)}, jt ${escapeTelegramHtml(dueStr)})${
        inv.proof_of_payment_url ? " [Sudah upload bukti]" : ""
      }${waUrl ? ` • <a href="${waUrl}">Tagih WA</a>` : ""}`
    );
  }
  lines.push(
    "",
    `👉 <a href="${getTelegramAppBaseUrl()}/superadmin/billing">Buka Platform Billing</a>`
  );
  return lines.join("\n");
}

async function handleOmzetCommand(): Promise<string> {
  const now = new Date();
  const startThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const startLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [thisMonthAgg, lastMonthAgg, receivablesAgg] = await Promise.all([
    prisma.platformInvoice.aggregate({
      where: {
        academy: { deleted_at: null },
        payment_status: "PAID",
        paid_at: { gte: startThisMonth, lt: startNextMonth },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.platformInvoice.aggregate({
      where: {
        academy: { deleted_at: null },
        payment_status: "PAID",
        paid_at: { gte: startLastMonth, lt: startThisMonth },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.platformInvoice.aggregate({
      where: {
        academy: { deleted_at: null },
        payment_status: { in: ["UNPAID", "OVERDUE"] },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
  ]);

  const thisMonthName = startThisMonth.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });
  const lastMonthName = startLastMonth.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });

  return [
    "💰 <b>Laporan Omzet Platform BimbelSync</b>",
    "",
    `📅 <b>${escapeTelegramHtml(thisMonthName)}:</b> <b>${escapeTelegramHtml(
      formatTelegramRupiah(thisMonthAgg._sum.amount || 0)
    )}</b> (${thisMonthAgg._count.id} invoice lunas)`,
    `🗓 <b>${escapeTelegramHtml(lastMonthName)}:</b> ${escapeTelegramHtml(
      formatTelegramRupiah(lastMonthAgg._sum.amount || 0)
    )} (${lastMonthAgg._count.id} invoice lunas)`,
    `⏳ <b>Piutang Belum Lunas:</b> ${escapeTelegramHtml(
      formatTelegramRupiah(receivablesAgg._sum.amount || 0)
    )} (${receivablesAgg._count.id} invoice)`,
    "",
    `👉 <a href="${getTelegramAppBaseUrl()}/superadmin/reports">Buka Financial Report</a>`,
  ].join("\n");
}

async function handleAiCommand(): Promise<string> {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const [totals, grouped] = await Promise.all([
    prisma.aiQuizUsageLog.aggregate({
      where: { created_at: { gte: startOfMonth, lt: startOfNextMonth } },
      _sum: { credits_used: true, questions_generated: true },
      _count: { id: true },
    }),
    prisma.aiQuizUsageLog.groupBy({
      by: ["academy_id"],
      where: { created_at: { gte: startOfMonth, lt: startOfNextMonth } },
      _sum: { credits_used: true, questions_generated: true },
      _count: { id: true },
      orderBy: { _sum: { credits_used: "desc" } },
      take: 5,
    }),
  ]);

  const academyIds = grouped.map((g) => g.academy_id);
  const academies =
    academyIds.length > 0
      ? await prisma.academy.findMany({
          where: { id: { in: academyIds } },
          select: { id: true, name: true, path_url: true },
        })
      : [];
  const academyMap = new Map(academies.map((a) => [a.id, a]));

  const lines = [
    "✨ <b>Pemakaian AI Generator Bulan Ini</b>",
    "",
    `⚡ <b>Total Request:</b> ${(totals._count.id || 0).toLocaleString("id-ID")}x generate`,
    `🪙 <b>Total Credit Terpakai:</b> ${(totals._sum.credits_used || 0).toLocaleString("id-ID")} credit`,
    `📝 <b>Total Soal Dihasilkan:</b> ${(totals._sum.questions_generated || 0).toLocaleString("id-ID")} butir`,
  ];

  if (grouped.length > 0) {
    lines.push("", "<b>Top 5 Pengguna AI Bulan Ini:</b>");
    for (const row of grouped) {
      const acad = academyMap.get(row.academy_id);
      const label = acad ? `${acad.name} (/${acad.path_url})` : row.academy_id;
      lines.push(
        `• <b>${escapeTelegramHtml(label)}</b>: ${(row._sum.credits_used || 0).toLocaleString(
          "id-ID"
        )} credit (${row._count.id}x)`
      );
    }
  } else {
    lines.push("", "Belum ada pemakaian AI Generator pada bulan ini.");
  }

  return lines.join("\n");
}

async function handleAuditCommand(): Promise<string> {
  const logs = await prisma.auditLog.findMany({
    orderBy: { created_at: "desc" },
    take: 5,
    include: {
      superadmin: { select: { name: true, email: true } },
      staff: { select: { name: true, email: true } },
      academy: { select: { name: true } },
    },
  });

  if (logs.length === 0) {
    return "📜 Belum ada catatan Audit Log.";
  }

  const lines = ["🛡 <b>5 Aktivitas Audit Log Terbaru</b>", ""];
  for (const log of logs) {
    const actor =
      log.superadmin?.name ||
      log.superadmin?.email ||
      log.staff?.name ||
      log.staff?.email ||
      "System";
    const scope = log.academy?.name ? ` [${log.academy.name}]` : "";
    const timeStr = new Date(log.created_at).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

    lines.push(
      `• <b>${escapeTelegramHtml(log.action)}</b> • <code>${escapeTelegramHtml(
        log.entity_type
      )}</code>${escapeTelegramHtml(scope)}\n  Oleh ${escapeTelegramHtml(
        actor
      )} (${escapeTelegramHtml(timeStr)})`
    );
  }

  lines.push(
    "",
    `👉 <a href="${getTelegramAppBaseUrl()}/superadmin/audit-logs">Lihat Semua Audit Logs</a>`
  );
  return lines.join("\n");
}

async function handleCheckAcademyCommand(query: string): Promise<string> {
  const trimmed = query.trim();
  if (!trimmed) {
    return "ℹ️ Ketik nama atau slug bimbel setelah perintah.\nContoh: <code>/cek merdeka</code>";
  }

  const matches = await prisma.academy.findMany({
    where: {
      deleted_at: null,
      OR: [
        { name: { contains: trimmed, mode: "insensitive" } },
        { path_url: { contains: trimmed, mode: "insensitive" } },
      ],
    },
    include: {
      plan: true,
      staff: {
        where: { role: "ADMIN", deleted_at: null },
        select: { email: true, phone: true, name: true },
        take: 1,
      },
      _count: {
        select: {
          students: { where: { deleted_at: null } },
          staff: { where: { deleted_at: null } },
          rooms: { where: { deleted_at: null } },
        },
      },
    },
    take: 5,
  });

  if (matches.length === 0) {
    return `❌ Tidak ditemukan bimbel dengan nama/slug <code>${escapeTelegramHtml(trimmed)}</code>.`;
  }

  const baseUrl = getTelegramAppBaseUrl();
  const blocks: string[] = [];

  for (const acad of matches) {
    const aiStatus = await getAiQuizCreditStatus(acad.id);
    const maxStudents = getPlanResourceLimit(acad.plan, "students");
    const maxStaff = getPlanResourceLimit(acad.plan, "staff");
    const maxRooms = getPlanResourceLimit(acad.plan, "rooms");
    const dueStr = acad.subscription_due_date
      ? new Date(acad.subscription_due_date).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "-";
    const admin = acad.staff[0];
    const waUrl = formatWhatsAppUrl(admin?.phone || acad.phone);

    const aiSummary = !aiStatus.allowed
      ? aiStatus.requiredPlan
        ? `Terkunci (Khusus ${aiStatus.requiredPlan})`
        : `Habis (0 / ${(aiStatus.limit ?? 0).toLocaleString("id-ID")})`
      : aiStatus.isUnlimited
      ? "Unlimited"
      : `${(aiStatus.remaining ?? 0).toLocaleString("id-ID")} / ${(
          aiStatus.limit ?? 0
        ).toLocaleString("id-ID")} credit`;

    blocks.push(
      [
        `🏫 <b>${escapeTelegramHtml(acad.name)}</b> (<code>/${escapeTelegramHtml(
          acad.path_url
        )}</code>)`,
        `📦 Paket: <b>${escapeTelegramHtml(acad.plan.name)}</b> • Status: <b>${escapeTelegramHtml(
          acad.subscription_status
        )}</b>`,
        `📅 Jatuh Tempo / Exp: ${escapeTelegramHtml(dueStr)}`,
        `👥 Siswa: ${acad._count.students}/${maxStudents ?? "∞"} • Staf: ${
          acad._count.staff
        }/${maxStaff ?? "∞"} • Ruang: ${acad._count.rooms}/${maxRooms ?? "∞"}`,
        `✨ AI Credit: ${escapeTelegramHtml(aiSummary)}`,
        admin
          ? `👤 Admin: ${escapeTelegramHtml(admin.name || admin.email)}${
              waUrl ? ` (<a href="${waUrl}">Chat WA</a>)` : ""
            }`
          : "",
        `🔗 <a href="${baseUrl}/superadmin/academies/${acad.id}">Detail Tenant</a>`,
      ]
        .filter(Boolean)
        .join("\n")
    );
  }

  return blocks.join("\n\n────────────\n\n");
}

/**
 * Memproses pesan command masuk dari Telegram Superadmin (Read-Only).
 */
export async function handleTelegramCommand(rawText: string): Promise<TelegramCommandResult> {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { replyHtml: null };
  }

  if (!trimmed.startsWith("/")) {
    return {
      replyHtml:
        "ℹ️ Gunakan perintah diawali tanda <code>/</code> (ketik /help untuk melihat daftar perintah).",
    };
  }

  const [rawCmd, ...restParts] = trimmed.split(/\s+/);
  // Strip @botusername suffix jika di group/autocomplete
  const cmd = rawCmd.split("@")[0].toLowerCase();
  const arg = restParts.join(" ");

  switch (cmd) {
    case "/start":
    case "/help":
      return { replyHtml: buildHelpMessage() };
    case "/stats":
      return { replyHtml: await handleStatsCommand() };
    case "/trial":
      return { replyHtml: await handleTrialCommand() };
    case "/pending":
      return { replyHtml: await handlePendingCommand() };
    case "/overdue":
      return { replyHtml: await handleOverdueCommand() };
    case "/omzet":
    case "/revenue":
      return { replyHtml: await handleOmzetCommand() };
    case "/ai":
      return { replyHtml: await handleAiCommand() };
    case "/audit":
    case "/logs":
      return { replyHtml: await handleAuditCommand() };
    case "/cek":
      return { replyHtml: await handleCheckAcademyCommand(arg) };
    case "/ringkasan":
    case "/digest": {
      const digest = await gatherAndSendDailyDigest();
      if (!digest.telegramResult.sent) {
        return {
          replyHtml: `⚠️ Gagal mengirim ringkasan harian: ${escapeTelegramHtml(
            digest.telegramResult.error || "Unknown error"
          )}`,
        };
      }
      return { replyHtml: null };
    }
    default:
      return {
        replyHtml: `❓ Perintah <code>${escapeTelegramHtml(
          cmd
        )}</code> tidak dikenal.\nKetik /help untuk melihat daftar perintah yang tersedia.`,
      };
  }
}
