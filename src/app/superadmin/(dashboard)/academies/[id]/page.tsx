import { cookies } from "next/headers";
import { decrypt } from "@/lib/auth";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import TenantDetailClientPage from "./client-page";
import {
  activatePendingPlan,
  getMaxInstallmentTerms,
  getMaxLearningMaterials,
  getPlanResourceLimit,
  isFeatureAllowedByPlan,
} from "@/lib/subscription";
import { calculateEffectiveAcademyMRR } from "@/lib/pricing";

export default async function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("bimbelsync_session")?.value;
  const session = sessionCookie ? await decrypt(sessionCookie) : null;

  if (!session || session.role !== "SUPERADMIN") {
    redirect("/superadmin/login");
  }

  const { id } = await params;

  // Pastikan pending plan yang sudah jatuh tempo diaktifkan secara aman
  await activatePendingPlan(id);

  const [
    academy,
    plans,
    invoices,
    auditLogs,
    totalStudentUnpaid,
    studentCount,
    staffCount,
    roomCount,
    programCount,
    materialCount,
    quizCount,
    quizSubmissionCount,
    evaluationCount,
    scheduleCount,
  ] = await Promise.all([
    prisma.academy.findUnique({
      where: { id },
      include: {
        plan: true,
        staff: {
          where: { role: "ADMIN" },
          orderBy: { email: "asc" }
        }
      }
    }),
    prisma.plan.findMany({
      where: { deleted_at: null, is_active: true },
      orderBy: { price: "asc" },
    }),
    prisma.platformInvoice.findMany({
      where: { academy_id: id },
      include: { plan: true, verified_by: { select: { name: true, email: true } } },
      orderBy: { billing_period: "desc" },
    }),
    prisma.auditLog.findMany({
      where: {
        OR: [
          { academy_id: id },
          { entity_id: id },
          { details: { path: ["academy_id"], equals: id } }
        ],
        staff_id: { not: null }
      },
      include: {
        staff: { select: { name: true, email: true, avatar_url: true } }
      },
      orderBy: { created_at: "desc" },
      take: 100
    }),
    prisma.invoice.aggregate({
      where: {
        academy_id: id,
        payment_status: { in: ['UNPAID', 'OVERDUE'] }
      },
      _sum: { total_amount: true }
    }),
    prisma.student.count({ where: { academy_id: id, deleted_at: null } }),
    prisma.staff.count({ where: { academy_id: id, deleted_at: null } }),
    prisma.room.count({ where: { academy_id: id, deleted_at: null } }),
    prisma.program.count({ where: { academy_id: id, deleted_at: null } }),
    prisma.learningMaterial.count({ where: { academy_id: id, deleted_at: null } }),
    prisma.quiz.count({ where: { academy_id: id, deleted_at: null } }),
    prisma.quizSubmission.count({ where: { quiz: { academy_id: id, deleted_at: null } } }),
    prisma.studentEvaluation.count({ where: { academy_id: id } }),
    prisma.schedule.count({
      where: {
        program: { academy_id: id, deleted_at: null },
        status: { not: "CANCELLED" },
      },
    }),
  ]);

  const totalTunggakanSiswa = totalStudentUnpaid?._sum?.total_amount || 0;

  if (!academy) {
    redirect("/superadmin/academies");
  }

  const serializedInvoices = invoices.map(inv => ({
    id: inv.id,
    billing_period: inv.billing_period.toISOString(),
    due_date: inv.due_date.toISOString(),
    paid_at: inv.paid_at?.toISOString() ?? null,
    amount: inv.amount,
    duration_months: inv.duration_months,
    payment_status: inv.payment_status,
    plan: { name: inv.plan.name },
    verified_by: inv.verified_by,
  }));

  const effectiveMonthlyMRR = calculateEffectiveAcademyMRR(academy.plan.price, invoices);

  const overviewStats = {
    effectiveMonthlyMRR,
    usage: {
      students: { current: studentCount, limit: getPlanResourceLimit(academy.plan, "students") },
      staff: { current: staffCount, limit: getPlanResourceLimit(academy.plan, "staff") },
      rooms: { current: roomCount, limit: getPlanResourceLimit(academy.plan, "rooms") },
      materials: {
        current: materialCount,
        limit: getMaxLearningMaterials(academy.plan),
        enabled: isFeatureAllowedByPlan(academy.plan, "learning_materials"),
      },
    },
    adoption: {
      programCount,
      scheduleCount,
      quizCount,
      quizSubmissionCount,
      evaluationCount,
    },
    features: {
      erapor: isFeatureAllowedByPlan(academy.plan, "erapor"),
      quizzes: isFeatureAllowedByPlan(academy.plan, "quizzes"),
      aiQuiz: isFeatureAllowedByPlan(academy.plan, "ai_quiz"),
      aiQuizCreditsLimit: academy.plan.max_ai_quiz_credits,
      learningMaterials: isFeatureAllowedByPlan(academy.plan, "learning_materials"),
      qrAttendance: isFeatureAllowedByPlan(academy.plan, "qr_attendance"),
      automatedEmail: isFeatureAllowedByPlan(academy.plan, "automated_email"),
      broadcastEmail: isFeatureAllowedByPlan(academy.plan, "broadcast_email"),
      installment: isFeatureAllowedByPlan(academy.plan, "installment"),
      installmentTermsLimit: getMaxInstallmentTerms(academy.plan),
      auditTrail: isFeatureAllowedByPlan(academy.plan, "audit_trail"),
    },
    smtpActive: !!academy.is_smtp_active,
    smtpHost: academy.smtp_host || null,
  };

  return (
    <TenantDetailClientPage
      academy={academy}
      plans={plans}
      invoices={serializedInvoices}
      auditLogs={auditLogs}
      totalTunggakanSiswa={totalTunggakanSiswa}
      overviewStats={overviewStats}
    />
  );
}
