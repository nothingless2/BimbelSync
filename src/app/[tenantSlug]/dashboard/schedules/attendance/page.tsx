import { requireStaffSession } from "@/lib/session";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import AttendanceMonitoringClient from "./client-page";

export const metadata = {
  title: "Monitoring Presensi Siswa | BimbelSync",
};

export default async function AttendanceMonitoringPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenantSlug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedParams = await params;
  const tenantSlug = resolvedParams.tenantSlug;
  const resolvedSearchParams = await searchParams;
  const initialFilter = (resolvedSearchParams?.filter as string) || "ALL";
  const initialProgramId = (resolvedSearchParams?.programId as string) || "ALL";

  const auth = await requireStaffSession();
  if ("error" in auth) {
    redirect(`/${tenantSlug}/login`);
  }
  const session = auth.session;

  if (session.tenant_slug !== tenantSlug) {
    redirect(`/${session.tenant_slug}/dashboard`);
  }

  const isTutor = session.role === "TUTOR";
  const academyId = session.academy_id;
  const now = new Date();

  // 1. Fetch programs & schedules concurrently to eliminate network waterfall latency
  const [programs, schedules] = await Promise.all([
    prisma.program.findMany({
      where: {
        academy_id: academyId,
        deleted_at: null,
        ...(isTutor
          ? {
              schedules: {
                some: { tutor_id: session.id },
              },
            }
          : {}),
      },
      include: {
        enrollments: {
          where: {
            status: { in: ["ACTIVE", "COMPLETED"] },
            student: { deleted_at: null },
          },
          include: {
            student: {
              select: {
                id: true,
                full_name: true,
                email: true,
                parent_whatsapp: true,
              },
            },
          },
          orderBy: {
            student: {
              full_name: "asc",
            },
          },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.schedule.findMany({
      where: {
        program: { academy_id: academyId },
        ...(isTutor ? { tutor_id: session.id } : {}),
      },
      include: {
        program: {
          select: {
            id: true,
            name: true,
            enrollments: {
              where: {
                student: { deleted_at: null },
              },
              select: {
                id: true,
                enrolled_date: true,
                status: true,
                withdrawn_at: true,
              },
            },
          },
        },
        room: {
          select: {
            id: true,
            name: true,
          },
        },
        tutor: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        attendances: {
          select: {
            id: true,
            student_id: true,
            attendance_status: true,
          },
        },
      },
      orderBy: {
        start_time: "desc",
      },
      take: 200,
    }),
  ]);

  // Calculate quick metrics & flags
  const nowTime = now.getTime();
  const serializedSchedules = schedules.map((sch) => {
    const isPast = new Date(sch.end_time).getTime() < nowTime;
    const isOngoing =
      new Date(sch.start_time).getTime() <= nowTime &&
      new Date(sch.end_time).getTime() >= nowTime;
    const isUpcoming = new Date(sch.start_time).getTime() > nowTime;
    const isCancelled = sch.status === "CANCELLED";

    // Hitung siswa yang sudah terdaftar hingga jadwal berlangsung/selesai
    // Sesuai dengan filter presensi di /dashboard/schedules/[scheduleId]
    const activeEnrollmentsAtSchedule = (sch.program.enrollments || []).filter((e) => {
      const isEnrolledBeforeOrAtClassEnd =
        new Date(e.enrolled_date).getTime() <= new Date(sch.end_time).getTime();
      const isValidAtClass =
        e.status === "ACTIVE" ||
        e.status === "COMPLETED" ||
        (e.status === "WITHDRAWN" &&
          e.withdrawn_at &&
          new Date(e.withdrawn_at).getTime() >= new Date(sch.start_time).getTime());
      return isEnrolledBeforeOrAtClassEnd && isValidAtClass;
    });

    const totalEnrolled = Math.max(activeEnrollmentsAtSchedule.length, sch.attendances.length);
    const attendancesCount = sch.attendances.length;

    // Sesi dianggap tuntas jika seluruh siswa terdaftar sudah memiliki record kehadiran
    // (Misal: 10 dari 10 siswa scan QR -> otomatis tuntas, tidak perlu tutor simpan lagi)
    const isRecorded =
      totalEnrolled > 0
        ? attendancesCount >= totalEnrolled
        : attendancesCount > 0;

    // Sesi dianggap lupa absen jika sudah lewat jam kelas, tidak dibatalkan, tapi belum semua siswa tercatat
    const isLupaAbsen = isPast && !isCancelled && !isRecorded;

    const presentCount = sch.attendances.filter(
      (a) => a.attendance_status === "PRESENT"
    ).length;
    const excusedCount = sch.attendances.filter(
      (a) => a.attendance_status === "EXCUSED"
    ).length;
    const absentCount = sch.attendances.filter(
      (a) => a.attendance_status === "ABSENT"
    ).length;

    return {
      id: sch.id,
      programId: sch.program.id,
      programName: sch.program.name,
      roomName: sch.room.name,
      tutorId: sch.tutor.id,
      tutorName: sch.tutor.name || sch.tutor.email.split("@")[0],
      startTime: sch.start_time.toISOString(),
      endTime: sch.end_time.toISOString(),
      status: sch.status,
      isPast,
      isOngoing,
      isUpcoming,
      isLupaAbsen,
      isRecorded,
      totalEnrolled,
      attendancesCount,
      presentCount,
      excusedCount,
      absentCount,
      attendances: sch.attendances,
    };
  });

  const pendingCount = serializedSchedules.filter((s) => s.isLupaAbsen).length;

  return (
    <AttendanceMonitoringClient
      tenantSlug={tenantSlug}
      isTutor={isTutor}
      userName={session.staff.name || session.staff.email}
      programs={programs.map((p) => ({
        id: p.id,
        name: p.name,
        students: p.enrollments.map((e) => ({
          id: e.student.id,
          name: e.student.full_name,
          email: e.student.email,
          phone: e.student.parent_whatsapp,
        })),
      }))}
      schedules={serializedSchedules}
      pendingCount={pendingCount}
      initialFilter={initialFilter}
      initialProgramId={initialProgramId}
    />
  );
}
