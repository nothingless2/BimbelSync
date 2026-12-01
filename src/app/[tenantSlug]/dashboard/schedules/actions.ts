"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { createAuditLog } from "@/lib/audit";
import { requireAdminSession } from "@/lib/session";

type ConflictScheduleRecord = {
  room_id: string;
  tutor_id: string;
  start_time: Date;
  end_time: Date;
  room: { name: string };
  tutor: { name: string | null; email: string };
  program: { name: string };
};

/**
 * Format pesan error bentrok ruangan/tutor secara seragam (zona waktu WIB).
 */
function formatConflictError(
  conflict: ConflictScheduleRecord,
  roomId: string,
  tutorId: string,
  includeDate = true
): string {
  const isRoomClash = conflict.room_id === roomId;
  const isTutorClash = conflict.tutor_id === tutorId;

  const timeOpts: Intl.DateTimeFormatOptions = {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
  };
  const timeStr = `${conflict.start_time.toLocaleTimeString("id-ID", timeOpts)} - ${conflict.end_time.toLocaleTimeString("id-ID", timeOpts)}`;
  const datePrefix = includeDate
    ? `tanggal ${conflict.start_time.toLocaleDateString("id-ID", {
        timeZone: "Asia/Jakarta",
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
      })} `
    : "";

  const tutorLabel = conflict.tutor.name || conflict.tutor.email;

  if (isRoomClash && isTutorClash) {
    return `BENTROK! Ruangan ${conflict.room.name} dan Tutor ${tutorLabel} sudah dipakai untuk ${conflict.program.name} pada ${datePrefix}jam ${timeStr}.`;
  }
  if (isRoomClash) {
    return `BENTROK RUANGAN! Ruang ${conflict.room.name} sudah dipakai untuk program ${conflict.program.name} pada ${datePrefix}jam ${timeStr}.`;
  }
  return `BENTROK TUTOR! Tutor ${tutorLabel} sudah mengajar program ${conflict.program.name} di ruang ${conflict.room.name} pada ${datePrefix}jam ${timeStr}.`;
}

/**
 * Validasi kepemilikan program, tutor, ruangan serta kuota pertemuan program
 * agar berlaku seragam untuk pembuatan jadwal manual maupun generate otomatis.
 */
async function validateScheduleResourcesAndQuota(
  academyId: string,
  programId: string,
  tutorId: string,
  roomId: string
) {
  const [program, tutor, room] = await Promise.all([
    prisma.program.findFirst({ where: { id: programId, academy_id: academyId, deleted_at: null } }),
    prisma.staff.findFirst({ where: { id: tutorId, academy_id: academyId, deleted_at: null } }),
    prisma.room.findFirst({ where: { id: roomId, academy_id: academyId, deleted_at: null } }),
  ]);

  if (!program || !tutor || !room) {
    return { error: "Data program, tutor, atau ruangan tidak valid atau sudah dihapus." } as const;
  }

  let remainingMeetings: number | null = null;
  if (program.total_meetings && program.total_meetings > 0) {
    const existingSchedulesCount = await prisma.schedule.count({
      where: {
        program_id: programId,
        status: { not: "CANCELLED" },
      },
    });

    remainingMeetings = program.total_meetings - existingSchedulesCount;

    if (remainingMeetings <= 0) {
      return {
        error: `Program "${program.name}" sudah mencapai batas maksimal ${program.total_meetings} pertemuan (${existingSchedulesCount}/${program.total_meetings}). Hapus atau batalkan jadwal lain jika ingin mengganti.`,
      } as const;
    }
  }

  return { program, tutor, room, remainingMeetings } as const;
}

/**
 * Pemeriksaan bentrok ruangan & tutor terpadu untuk 1 atau banyak slot jadwal sekaligus.
 */
async function findScheduleConflicts(
  academyId: string,
  roomId: string,
  tutorId: string,
  slots: { start_time: Date; end_time: Date }[],
  excludeScheduleId?: string
): Promise<ConflictScheduleRecord[]> {
  if (slots.length === 0) return [];

  const minStart = new Date(Math.min(...slots.map((s) => s.start_time.getTime())));
  const maxEnd = new Date(Math.max(...slots.map((s) => s.end_time.getTime())));

  const existingSchedules = await prisma.schedule.findMany({
    where: {
      ...(excludeScheduleId ? { id: { not: excludeScheduleId } } : {}),
      status: "SCHEDULED",
      program: { academy_id: academyId },
      OR: [{ room_id: roomId }, { tutor_id: tutorId }],
      AND: [{ start_time: { lt: maxEnd } }, { end_time: { gt: minStart } }],
    },
    include: {
      room: true,
      tutor: true,
      program: true,
    },
  });

  const conflicts: ConflictScheduleRecord[] = [];
  for (const slot of slots) {
    const matched = existingSchedules.find(
      (ex) => ex.start_time < slot.end_time && ex.end_time > slot.start_time
    );
    if (matched) {
      conflicts.push(matched);
    }
  }

  return conflicts;
}

function revalidateScheduleViews(tenantSlug?: string) {
  if (!tenantSlug) return;
  revalidatePath(`/${tenantSlug}/dashboard/schedules`);
  revalidatePath(`/${tenantSlug}/dashboard/schedules/attendance`);
  revalidatePath(`/${tenantSlug}/dashboard/master-data/programs`);
}

export async function createScheduleAction(formData: FormData) {
  const auth = await requireAdminSession();
  if ('error' in auth) return { error: auth.error };
  const session = auth.session;

  const programId = formData.get("program_id") as string;
  const tutorId = formData.get("tutor_id") as string;
  const roomId = formData.get("room_id") as string;
  const dateStr = formData.get("date") as string;
  const startTimeStr = formData.get("start_time") as string;
  const endTimeStr = formData.get("end_time") as string;

  if (!programId || !tutorId || !roomId || !dateStr || !startTimeStr || !endTimeStr) {
    return { error: "Semua field wajib diisi." };
  }

  // Parse time (Asumsikan input adalah WIB / Asia/Jakarta)
  const startDateTime = new Date(`${dateStr}T${startTimeStr}:00+07:00`);
  const endDateTime = new Date(`${dateStr}T${endTimeStr}:00+07:00`);

  if (isNaN(startDateTime.getTime()) || isNaN(endDateTime.getTime())) {
    return { error: "Format tanggal atau waktu tidak valid." };
  }

  if (endDateTime <= startDateTime) {
    return { error: "Waktu selesai harus lebih dari waktu mulai." };
  }

  try {
    const resourceCheck = await validateScheduleResourcesAndQuota(
      session.academy_id,
      programId,
      tutorId,
      roomId
    );
    if ("error" in resourceCheck) {
      return { error: resourceCheck.error };
    }

    const conflicts = await findScheduleConflicts(
      session.academy_id,
      roomId,
      tutorId,
      [{ start_time: startDateTime, end_time: endDateTime }]
    );

    if (conflicts.length > 0) {
      return { error: formatConflictError(conflicts[0], roomId, tutorId, true) };
    }

    await prisma.schedule.create({
      data: {
        program_id: programId,
        tutor_id: tutorId,
        room_id: roomId,
        start_time: startDateTime,
        end_time: endDateTime,
        status: "SCHEDULED"
      }
    });

    await createAuditLog({
      academy_id: session.academy_id,
      staff_id: session.id,
      action: "CREATE",
      entity_type: "Schedule",
      details: { program_id: programId, tutor_id: tutorId, start_time: startDateTime }
    });

    revalidateScheduleViews(session.tenant_slug);
    return { success: true };
  } catch (error) {
    console.error("Error creating schedule:", error);
    return { error: "Terjadi kesalahan saat menyimpan jadwal." };
  }
}

export async function cancelScheduleAction(scheduleId: string, reason: string) {
  const auth = await requireAdminSession();
  if ('error' in auth) return { error: auth.error };
  const session = auth.session;

  if (!reason || reason.trim() === "") {
    return { error: "Alasan pembatalan wajib diisi." };
  }

  try {
    const existing = await prisma.schedule.findUnique({
      where: { id: scheduleId },
      include: { program: true }
    });

    if (!existing || existing.program.academy_id !== session.academy_id) {
      return { error: "Jadwal tidak ditemukan." };
    }

    await prisma.schedule.update({
      where: { id: scheduleId },
      data: {
        status: "CANCELLED",
        cancelled_reason: reason
      }
    });

    await createAuditLog({
      academy_id: session.academy_id,
      staff_id: session.id,
      action: "UPDATE",
      entity_type: "Schedule",
      entity_id: scheduleId,
      details: { status: "CANCELLED", cancelled_reason: reason }
    });

    revalidatePath(`/${session.tenant_slug}/dashboard/schedules`);
    revalidatePath(`/${session.tenant_slug}/dashboard/schedules/attendance`);
    return { success: true };
  } catch (error) {
    console.error("Error cancelling schedule:", error);
    return { error: "Terjadi kesalahan saat membatalkan jadwal." };
  }
}

export async function deleteScheduleAction(scheduleId: string) {
  const auth = await requireAdminSession();
  if ('error' in auth) return { error: auth.error };
  const session = auth.session;

  try {
    const existing = await prisma.schedule.findUnique({
      where: { id: scheduleId },
      include: { program: true }
    });

    if (!existing || existing.program.academy_id !== session.academy_id) {
      return { error: "Jadwal tidak ditemukan." };
    }

    // Delete related attendances first to avoid foreign key constraints
    await prisma.attendance.deleteMany({
      where: { schedule_id: scheduleId }
    });

    await prisma.schedule.delete({
      where: { id: scheduleId }
    });

    await createAuditLog({
      academy_id: session.academy_id,
      staff_id: session.id,
      action: "DELETE",
      entity_type: "Schedule",
      entity_id: scheduleId,
      details: { status: existing.status }
    });

    revalidatePath(`/${session.tenant_slug}/dashboard/schedules`);
    revalidatePath(`/${session.tenant_slug}/dashboard/schedules/attendance`);
    return { success: true };
  } catch (error) {
    console.error("Error deleting schedule:", error);
    return { error: "Terjadi kesalahan saat menghapus jadwal. Pastikan tidak ada data terkait lainnya." };
  }
}

export async function bulkDeleteSchedulesAction(scheduleIds: string[]) {
  const auth = await requireAdminSession();
  if ('error' in auth) return { error: auth.error };
  const session = auth.session;

  if (!scheduleIds || scheduleIds.length === 0) {
    return { error: "Tidak ada jadwal yang dipilih." };
  }

  try {
    // Verifikasi bahwa semua jadwal milik akademi ini
    const existing = await prisma.schedule.findMany({
      where: { 
        id: { in: scheduleIds },
        program: { academy_id: session.academy_id }
      },
      select: { id: true }
    });

    const validIds = existing.map(s => s.id);
    if (validIds.length === 0) {
      return { error: "Jadwal tidak ditemukan atau Anda tidak memiliki akses." };
    }

    // Hapus data absensi (Attendance) terlebih dahulu untuk menghindari Foreign Key constraint
    await prisma.attendance.deleteMany({
      where: { schedule_id: { in: validIds } }
    });

    await prisma.schedule.deleteMany({
      where: { id: { in: validIds } }
    });

    await createAuditLog({
      academy_id: session.academy_id,
      staff_id: session.id,
      action: "DELETE",
      entity_type: "Schedule_Batch",
      details: { count: validIds.length, action: "BULK_DELETE" }
    });

    revalidatePath(`/${session.tenant_slug}/dashboard/schedules`);
    return { success: true, count: validIds.length };
  } catch (error) {
    console.error("Error bulk deleting schedules:", error);
    return { error: "Terjadi kesalahan saat menghapus jadwal." };
  }
}

export async function rescheduleScheduleAction(formData: FormData) {
  const auth = await requireAdminSession();
  if ('error' in auth) return { error: auth.error };
  const session = auth.session;

  const scheduleId = formData.get("schedule_id") as string;
  const roomId = formData.get("room_id") as string;
  const dateStr = formData.get("date") as string;
  const startTimeStr = formData.get("start_time") as string;
  const endTimeStr = formData.get("end_time") as string;

  if (!scheduleId || !roomId || !dateStr || !startTimeStr || !endTimeStr) {
    return { error: "Semua field wajib diisi." };
  }

  // Parse time (Asumsikan input adalah WIB / Asia/Jakarta)
  const startDateTime = new Date(`${dateStr}T${startTimeStr}:00+07:00`);
  const endDateTime = new Date(`${dateStr}T${endTimeStr}:00+07:00`);

  if (isNaN(startDateTime.getTime()) || isNaN(endDateTime.getTime())) {
    return { error: "Format tanggal atau waktu tidak valid." };
  }

  if (endDateTime <= startDateTime) {
    return { error: "Waktu selesai harus lebih dari waktu mulai." };
  }

  try {
    const existing = await prisma.schedule.findUnique({
      where: { id: scheduleId },
      include: { program: true, tutor: true }
    });

    if (!existing || existing.program.academy_id !== session.academy_id) {
      return { error: "Jadwal tidak ditemukan." };
    }

    const room = await prisma.room.findFirst({ where: { id: roomId, academy_id: session.academy_id, deleted_at: null } });
    if (!room) {
      return { error: "Data ruangan tidak valid atau sudah dihapus." };
    }

    const conflicts = await findScheduleConflicts(
      session.academy_id,
      roomId,
      existing.tutor_id,
      [{ start_time: startDateTime, end_time: endDateTime }],
      scheduleId
    );

    if (conflicts.length > 0) {
      return { error: formatConflictError(conflicts[0], roomId, existing.tutor_id, true) };
    }

    await prisma.schedule.update({
      where: { id: scheduleId },
      data: {
        room_id: roomId,
        start_time: startDateTime,
        end_time: endDateTime
      }
    });

    await createAuditLog({
      academy_id: session.academy_id,
      staff_id: session.id,
      action: "UPDATE",
      entity_type: "Schedule",
      entity_id: scheduleId,
      details: { 
        action: "RESCHEDULE",
        old_start: existing.start_time,
        new_start: startDateTime,
        old_room: existing.room_id,
        new_room: roomId
      }
    });

    revalidateScheduleViews(session.tenant_slug);
    return { success: true };
  } catch (error) {
    console.error("Error rescheduling schedule:", error);
    return { error: "Terjadi kesalahan saat melakukan reschedule jadwal." };
  }
}


// Daftar Libur Nasional 2026 & 2027 (Statis untuk contoh)
const NATIONAL_HOLIDAYS = [
  "2026-01-01", // Tahun Baru
  "2026-02-17", // Isra Mikraj
  "2026-03-20", // Nyepi
  "2026-04-03", // Jumat Agung
  "2026-04-10", // Idul Fitri
  "2026-04-11", // Idul Fitri
  "2026-05-01", // Hari Buruh
  "2026-05-14", // Kenaikan Isa Almasih
  "2026-06-01", // Lahir Pancasila
  "2026-06-17", // Idul Adha
  "2026-07-07", // Tahun Baru Islam
  "2026-08-17", // Kemerdekaan RI
  "2026-09-16", // Maulid Nabi
  "2026-12-25", // Natal
];

export async function generateSchedulesAction(formData: FormData) {
  const auth = await requireAdminSession();
  if ('error' in auth) return { error: auth.error };
  const session = auth.session;

  const programId = formData.get("program_id") as string;
  const tutorId = formData.get("tutor_id") as string;
  const roomId = formData.get("room_id") as string;
  const startDateStr = formData.get("start_date") as string;
  const dayConfigsStr = formData.get("day_configs") as string;

  if (!programId || !tutorId || !roomId || !startDateStr || !dayConfigsStr) {
    return { error: "Semua field wajib diisi." };
  }

  let dayConfigs: { day: number; startTime: string; endTime: string; duration: string }[] = [];
  try {
    dayConfigs = JSON.parse(dayConfigsStr);
  } catch {
    return { error: "Format pengaturan hari & waktu tidak valid." };
  }

  if (!Array.isArray(dayConfigs) || dayConfigs.length === 0) {
    return { error: "Minimal pilih satu hari rutinan." };
  }

  // Gunakan tengah hari UTC agar pergeseran hari & format YYYY-MM-DD tidak terpengaruh timezone server
  const currentDate = new Date(`${startDateStr}T12:00:00Z`);
  if (isNaN(currentDate.getTime())) {
    return { error: "Format tanggal mulai kelas tidak valid." };
  }

  try {
    const resourceCheck = await validateScheduleResourcesAndQuota(
      session.academy_id,
      programId,
      tutorId,
      roomId
    );
    if ("error" in resourceCheck) {
      return { error: resourceCheck.error };
    }

    let targetMeetings = resourceCheck.remainingMeetings;

    // Jika program tidak memiliki batas Total Pertemuan (reguler/tak terbatas),
    // gunakan jumlah pertemuan yang dipilih oleh admin di form Auto-Scheduler.
    if (targetMeetings === null) {
      const customMeetingsRaw = (
        formData.get("custom_meetings_count") || formData.get("total_meetings")
      ) as string;
      const parsedCustom = parseInt(customMeetingsRaw || "", 10);

      if (isNaN(parsedCustom) || parsedCustom <= 0) {
        return { error: "Masukkan jumlah pertemuan yang ingin di-generate (minimal 1)." };
      }
      targetMeetings = parsedCustom;
    }

    const schedulesToCreate: {
      program_id: string;
      tutor_id: string;
      room_id: string;
      start_time: Date;
      end_time: Date;
      status: "SCHEDULED";
    }[] = [];
    let meetingsGenerated = 0;

    // Safety break (cukup untuk menjangkau targetMeetings hingga maksimal 10 tahun)
    const maxIterations = Math.min(3650, Math.max(365, targetMeetings * 7 + 30));
    let iterations = 0;

    while (meetingsGenerated < targetMeetings && iterations < maxIterations) {
      const dayOfWeek = currentDate.getUTCDay();
      const dayConfig = dayConfigs.find(d => d.day === dayOfWeek);

      if (dayConfig) {
        if (!dayConfig.startTime || !dayConfig.endTime) {
          return { error: "Jam mulai dan durasi waktu wajib diisi pada setiap hari yang dipilih." };
        }

        // Cek apakah ini hari libur nasional
        const dateString = currentDate.toISOString().split('T')[0];
        const isHoliday = NATIONAL_HOLIDAYS.includes(dateString);

        if (!isHoliday) {
          // Asumsikan input adalah WIB / Asia/Jakarta
          const startDateTime = new Date(`${dateString}T${dayConfig.startTime}:00+07:00`);
          const endDateTime = new Date(`${dateString}T${dayConfig.endTime}:00+07:00`);

          if (isNaN(startDateTime.getTime()) || isNaN(endDateTime.getTime())) {
            return { error: "Format tanggal atau waktu tidak valid." };
          }

          if (endDateTime <= startDateTime) {
            return { error: "Waktu selesai harus lebih dari waktu mulai." };
          }

          schedulesToCreate.push({
            program_id: programId,
            tutor_id: tutorId,
            room_id: roomId,
            start_time: startDateTime,
            end_time: endDateTime,
            status: "SCHEDULED" as const
          });

          meetingsGenerated++;
        }
      }

      // Tambah 1 hari
      currentDate.setUTCDate(currentDate.getUTCDate() + 1);
      iterations++;
    }

    if (schedulesToCreate.length === 0) {
      return { error: "Gagal men-generate jadwal. Cek kembali tanggal dan hari." };
    }

    const conflicts = await findScheduleConflicts(
      session.academy_id,
      roomId,
      tutorId,
      schedulesToCreate
    );

    if (conflicts.length > 0) {
      const firstError = formatConflictError(conflicts[0], roomId, tutorId, true);
      const extraNote =
        conflicts.length > 1
          ? ` (Total ${conflicts.length} jadwal bentrok pada rentang tanggal ini. Silakan ganti ruangan, tutor, atau jam kelas.)`
          : "";
      return { error: `${firstError}${extraNote}` };
    }

    await prisma.schedule.createMany({
      data: schedulesToCreate
    });

    await createAuditLog({
      academy_id: session.academy_id,
      staff_id: session.id,
      action: "CREATE",
      entity_type: "Schedule_Batch",
      details: { program_id: programId, count: schedulesToCreate.length }
    });

    revalidateScheduleViews(session.tenant_slug);
    return { success: true, count: schedulesToCreate.length };

  } catch (error) {
    console.error("Error generating schedules:", error);
    return { error: "Terjadi kesalahan saat generate jadwal." };
  }
}

