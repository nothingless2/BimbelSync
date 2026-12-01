import { cookies } from "next/headers";
import { decrypt } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { AddScheduleModal } from "@/components/modals/add-schedule-modal";
import { AutoSchedulerModal } from "@/components/modals/auto-scheduler-modal";
import { redirect } from "next/navigation";
import SchedulesClientPage from "./client-page";
import { startOfWeek, endOfWeek, addDays, parseISO, isValid, startOfMonth, endOfMonth, addMonths } from "date-fns";

export default async function SchedulesPage({ 
  params,
  searchParams
}: { 
  params: Promise<{ tenantSlug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedParams = await params;
  const tenantSlug = resolvedParams.tenantSlug;
  const resolvedSearchParams = await searchParams;
  const view = resolvedSearchParams?.view as string || "weekly";
  const dateParam = resolvedSearchParams?.date as string || resolvedSearchParams?.weekStart as string | undefined;

  let refDate = new Date();
  if (dateParam) {
    const parsedDate = parseISO(dateParam);
    if (isValid(parsedDate)) {
      refDate = parsedDate;
    }
  }
  
  // Selalu ambil 1 bulan kalender penuh (termasuk grid hari senin awal s/d minggu akhir)
  // agar perpindahan mode Mingguan <-> Bulanan dapat berjalan 100% instan di browser via useState
  const monthStart = startOfMonth(refDate);
  const monthEnd = endOfMonth(refDate);
  const queryStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const queryEnd = addDays(endOfWeek(monthEnd, { weekStartsOn: 1 }), 1);

  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("bimbelsync_session")?.value;
  
  if (!sessionToken) {
    redirect(`/${tenantSlug}/login`);
  }

  const session = await decrypt(sessionToken);
  if (!session || !session.academy_id) {
    redirect(`/${tenantSlug}/login`);
  }

  const isTutor = session.role === 'TUTOR';

  // Fetch all schedules for this academy with their relations
  // Concurrent fetch for optimum performance
  const [schedules, programs, rooms, tutors, pendingCount, scheduleGroups] = await Promise.all([
    prisma.schedule.findMany({
      where: {
        program: { academy_id: session.academy_id },
        ...(isTutor ? { tutor_id: session.id } : {}),
        start_time: {
          gte: queryStart,
          lt: queryEnd
        }
      },
      include: {
        program: true,
        room: true,
        tutor: true,
        attendances: {
          select: { id: true }
        }
      },
      orderBy: {
        start_time: 'asc' // Sort by upcoming schedules first
      }
    }),
    prisma.program.findMany({
      where: { academy_id: session.academy_id, deleted_at: null },
      orderBy: { name: 'asc' }
    }),
    prisma.room.findMany({
      where: { academy_id: session.academy_id, deleted_at: null },
      orderBy: { name: 'asc' }
    }),
    prisma.staff.findMany({
      where: { academy_id: session.academy_id, deleted_at: null, role: 'TUTOR' },
      orderBy: { email: 'asc' } // Actually should be by name if it existed, but email works for MVP
    }),
    prisma.schedule.count({
      where: {
        program: { academy_id: session.academy_id },
        ...(isTutor ? { tutor_id: session.id } : {}),
        status: 'SCHEDULED',
        end_time: { lt: new Date() },
        attendances: { none: {} }
      }
    }),
    prisma.schedule.groupBy({
      by: ['program_id'],
      where: {
        program: { academy_id: session.academy_id },
        status: { not: 'CANCELLED' }
      },
      _count: { _all: true }
    })
  ]);

  const scheduleCounts: Record<string, number> = {};
  for (const g of scheduleGroups) {
    scheduleCounts[g.program_id] = g._count._all;
  }

  return (
    <div className="space-y-0">
      <SchedulesClientPage 
        schedules={schedules} 
        rooms={rooms}
        tenantSlug={tenantSlug} 
        currentDateStr={refDate.toISOString()}
        viewMode={view}
        isTutor={isTutor}
        pendingCount={pendingCount}
        headerActions={
          <>
            <AutoSchedulerModal 
              programs={programs} 
              rooms={rooms} 
              staffs={tutors}
              scheduleCounts={scheduleCounts}
            />
            <AddScheduleModal 
              programs={programs} 
              rooms={rooms} 
              tutors={tutors}
              scheduleCounts={scheduleCounts}
            />
          </>
        }
      />
    </div>
  );
}
