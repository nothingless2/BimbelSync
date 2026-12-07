import prisma from "@/lib/prisma";
import { requireStudentSession } from "@/lib/session";
import { redirect } from "next/navigation";
import StudentEvaluationsClientPage from "./client-page";
import { BarChart } from "lucide-react";
import { Suspense } from "react";

export const metadata = {
  title: "Evaluasi | BimbelSync",
};

export default async function StudentEvaluationsPage({
  params
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const resolvedParams = await params;
  const tenantSlug = resolvedParams.tenantSlug;

  const auth = await requireStudentSession();
  if ('error' in auth) {
    redirect(`/${tenantSlug}/student/login`);
  }

  const session = auth.session;

  // Fetch student's profile, academy letterhead info, active enrollments, published evaluations, and attendance concurrently
  const [student, rawEvaluations, rawAttendances] = await Promise.all([
    prisma.student.findFirst({
      where: {
        id: session.id as string,
        academy_id: session.academy_id as string,
        deleted_at: null,
      },
      select: {
        id: true,
        full_name: true,
        username: true,
        email: true,
        parent_whatsapp: true,
        academy: {
          select: {
            name: true,
            path_url: true,
            logo_url: true,
            phone: true,
          },
        },
        enrollments: {
          where: { status: "ACTIVE" },
          include: {
            program: {
              select: {
                id: true,
                name: true,
                weight_exam: true,
                weight_homework: true,
              },
            },
          },
        },
      },
    }),
    prisma.studentEvaluation.findMany({
      where: {
        student_id: session.id as string,
        academy_id: session.academy_id as string,
        status: "PUBLISHED",
      },
      include: {
        program: { select: { id: true, name: true } },
        evaluator: { select: { name: true, email: true } },
      },
      orderBy: { created_at: "desc" },
    }),
    prisma.attendance.findMany({
      where: {
        student_id: session.id as string,
        schedule: {
          program: {
            academy_id: session.academy_id as string,
          },
        },
      },
      select: {
        attendance_status: true,
        schedule: {
          select: { program_id: true },
        },
      },
    }),
  ]);

  const programs = student?.enrollments.map((e) => e.program) || [];

  const attendanceByProgram: Record<
    string,
    { present: number; excused: number; absent: number; total: number }
  > = {};
  for (const att of rawAttendances) {
    const pid = att.schedule.program_id;
    if (!attendanceByProgram[pid]) {
      attendanceByProgram[pid] = { present: 0, excused: 0, absent: 0, total: 0 };
    }
    attendanceByProgram[pid].total++;
    if (att.attendance_status === "PRESENT") attendanceByProgram[pid].present++;
    else if (att.attendance_status === "EXCUSED") attendanceByProgram[pid].excused++;
    else if (att.attendance_status === "ABSENT") attendanceByProgram[pid].absent++;
  }

  // Deduplikasi jika ada tugas dengan judul dan tipe yang sama pada program yang sama
  // Prioritaskan baris yang memiliki nilai (score !== null)
  const dedupedMap = new Map<string, (typeof rawEvaluations)[0]>();
  for (const ev of rawEvaluations) {
    const key = `${ev.program_id}_${ev.title.trim().toLowerCase()}_${ev.evaluation_type}`;
    if (!dedupedMap.has(key)) {
      dedupedMap.set(key, ev);
    } else {
      const existing = dedupedMap.get(key)!;
      if (existing.score === null && ev.score !== null) {
        dedupedMap.set(key, ev);
      }
    }
  }

  const evaluations = Array.from(dedupedMap.values()).map((ev) => ({
    ...ev,
    created_at: ev.created_at.toISOString(),
    score: ev.score !== null ? Number(ev.score) : null,
  }));

  const academyInfo = student?.academy || {
    name: tenantSlug,
    path_url: tenantSlug,
    logo_url: null,
    phone: null,
  };

  const studentInfo = {
    id: student?.id || (session.id as string),
    full_name: student?.full_name || "Siswa",
    username: student?.username || "siswa",
    email: student?.email || null,
    parent_whatsapp: student?.parent_whatsapp || null,
  };

  const printedAtIso = new Date().toISOString();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-20 print:min-h-0 print:bg-white print:pb-0">
      {/* Header Profile Style */}
      <div className="bg-gradient-to-b from-blue-600 to-blue-800 pt-16 pb-24 px-6 text-center relative overflow-hidden print:hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full blur-xl -ml-8 -mb-8 pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center">
          <div className="w-20 h-20 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center border-4 border-white/30 shadow-xl mb-4">
            <BarChart size={40} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-1">Rapor &amp; Nilai</h1>
          <p className="text-blue-100 bg-white/10 px-4 py-1.5 rounded-full text-sm font-medium">
            Pantau hasil asesmen, kuis, dan cetak E-Rapor resmi
          </p>
        </div>
      </div>

      <div className="px-4 sm:px-8 -mt-16 relative z-20 max-w-3xl mx-auto print:mt-0 print:px-0 print:max-w-none">
        <Suspense fallback={<div className="bg-white dark:bg-slate-900 rounded-2xl p-8 text-center text-slate-400">Memuat nilai evaluasi...</div>}>
          <StudentEvaluationsClientPage
            evaluations={evaluations}
            programs={programs}
            academyInfo={academyInfo}
            studentInfo={studentInfo}
            attendanceByProgram={attendanceByProgram}
            printedAtIso={printedAtIso}
          />
        </Suspense>
      </div>
    </div>
  );
}
