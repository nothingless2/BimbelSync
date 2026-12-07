import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";

export interface RaporAcademyInfo {
  name: string;
  path_url: string;
  logo_url: string | null;
  phone: string | null;
}

export interface RaporStudentInfo {
  id: string;
  full_name: string;
  username: string;
  email: string | null;
  parent_whatsapp: string | null;
}

export interface RaporProgramSummary {
  id: string;
  name: string;
  weight_exam: number;
  weight_homework: number;
  examAvg: number | null;
  examCount: number;
  hwAvg: number | null;
  hwCount: number;
  finalGrade: number | null;
  attendance: {
    present: number;
    excused: number;
    absent: number;
    total: number;
  };
}

export interface RaporEvaluationRow {
  id: string;
  title: string;
  evaluation_type: string;
  score: number | null;
  notes: string | null;
  created_at: string | Date;
  program_id: string;
  program?: { id: string; name: string } | null;
  evaluator?: { name?: string | null; email?: string | null } | null;
}

function getPredicate(score: number | null): { code: string; label: string } {
  if (score === null) return { code: "—", label: "Belum Dinilai" };
  if (score >= 85) return { code: "A", label: "Sangat Baik" };
  if (score >= 75) return { code: "B", label: "Baik" };
  if (score >= 65) return { code: "C", label: "Cukup" };
  return { code: "D", label: "Perlu Bimbingan" };
}

function formatNumber(val: number | null): string {
  if (val === null || Number.isNaN(val)) return "—";
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

function getCategoryLabel(type: string): string {
  if (type === "EXAM") return "Ujian & Kuis";
  if (type === "HOMEWORK") return "Tugas & Latihan";
  return "Laporan Bulanan";
}

interface StudentRaporDocumentProps {
  academy: RaporAcademyInfo;
  student: RaporStudentInfo;
  selectedProgramName: string;
  showProgramColumn: boolean;
  programSummaries: RaporProgramSummary[];
  evaluations: RaporEvaluationRow[];
  printedAtIso: string;
}

export function StudentRaporDocument({
  academy,
  student,
  selectedProgramName,
  showProgramColumn,
  programSummaries,
  evaluations,
  printedAtIso,
}: StudentRaporDocumentProps) {
  const generatedAt = new Date(printedAtIso);
  const docNumber = `RPR-${student.id.slice(0, 6).toUpperCase()}-${format(generatedAt, "yyyyMM")}`;
  const printedDateStr = format(generatedAt, "d MMMM yyyy", { locale: idLocale });

  const totalAttendance = programSummaries.reduce(
    (acc, p) => ({
      present: acc.present + p.attendance.present,
      excused: acc.excused + p.attendance.excused,
      absent: acc.absent + p.attendance.absent,
      total: acc.total + p.attendance.total,
    }),
    { present: 0, excused: 0, absent: 0, total: 0 }
  );

  const initials = academy.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  return (
    <div className="bg-white text-slate-900 font-sans text-[12px] leading-relaxed antialiased">
      {/* Kop Lembaga Resmi */}
      <div className="flex items-center justify-between gap-4 pb-3 border-b-2 border-slate-900">
        <div className="flex items-center gap-3.5">
          {academy.logo_url ? (
            <img
              src={academy.logo_url}
              alt={academy.name}
              className="w-12 h-12 object-contain rounded-lg border border-slate-200 bg-white p-1"
            />
          ) : (
            <div className="w-12 h-12 rounded-lg border border-slate-300 bg-slate-100 flex items-center justify-center font-bold text-base text-slate-800 tracking-tight shrink-0">
              {initials || "BS"}
            </div>
          )}
          <div>
            <h1 className="text-lg font-extrabold uppercase tracking-tight text-slate-950 leading-tight">
              {academy.name}
            </h1>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Lembaga Bimbingan Belajar &amp; Evaluasi Akademik
              {academy.phone ? ` • Telp/WA: ${academy.phone}` : ""}
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <span className="block text-[10px] uppercase tracking-wider font-semibold text-slate-500">
            No. Dokumen
          </span>
          <span className="font-mono text-[11px] font-bold text-slate-900">
            {docNumber}
          </span>
        </div>
      </div>
      <div className="border-b border-slate-300 mt-0.5 mb-5" />

      {/* Judul Laporan */}
      <div className="text-center mb-5">
        <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-slate-950">
          Laporan Hasil Belajar Siswa (E-Rapor)
        </h2>
        <p className="text-[11px] text-slate-600 mt-0.5">
          Cakupan Program: <span className="font-semibold text-slate-800">{selectedProgramName}</span>
        </p>
      </div>

      {/* Identitas Siswa */}
      <div className="grid grid-cols-2 gap-x-8 gap-y-1.5 border border-slate-300 rounded-md px-4 py-3 mb-5 bg-slate-50/60 text-[11px]">
        <div className="flex justify-between gap-2">
          <span className="text-slate-500">Nama Siswa</span>
          <span className="font-bold text-slate-900 text-right">{student.full_name}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-500">Tanggal Terbit</span>
          <span className="font-semibold text-slate-900 text-right">{printedDateStr}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-500">ID / Username</span>
          <span className="font-mono text-slate-800 text-right">@{student.username}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-500">Rekap Kehadiran</span>
          <span className="font-semibold text-slate-900 text-right tabular-nums">
            {totalAttendance.total > 0
              ? `${totalAttendance.present} Hadir / ${totalAttendance.total} Sesi`
              : "Belum ada sesi"}
          </span>
        </div>
      </div>

      {/* Bagian A: Rekapitulasi Nilai Akhir Program */}
      <div className="mb-5">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 mb-2">
          A. Rekapitulasi Nilai Akhir Program
        </h3>
        <table className="w-full border-collapse border border-slate-300 text-[11px]">
          <thead>
            <tr className="bg-slate-100 text-slate-800">
              <th className="border border-slate-300 px-2.5 py-2 text-left font-bold">
                Program Belajar
              </th>
              <th className="border border-slate-300 px-2.5 py-2 text-center font-bold">
                Ujian &amp; Kuis
              </th>
              <th className="border border-slate-300 px-2.5 py-2 text-center font-bold">
                Tugas &amp; Latihan
              </th>
              <th className="border border-slate-300 px-2.5 py-2 text-center font-bold">
                Nilai Akhir
              </th>
              <th className="border border-slate-300 px-2.5 py-2 text-center font-bold">
                Predikat
              </th>
              <th className="border border-slate-300 px-2.5 py-2 text-center font-bold">
                Kehadiran
              </th>
            </tr>
          </thead>
          <tbody>
            {programSummaries.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="border border-slate-300 px-3 py-4 text-center text-slate-500"
                >
                  Belum ada program belajar aktif.
                </td>
              </tr>
            ) : (
              programSummaries.map((prog) => {
                const pred = getPredicate(prog.finalGrade);
                const attPct =
                  prog.attendance.total > 0
                    ? Math.round((prog.attendance.present / prog.attendance.total) * 100)
                    : null;
                return (
                  <tr key={prog.id} className="break-inside-avoid">
                    <td className="border border-slate-300 px-2.5 py-2 font-semibold text-slate-900">
                      {prog.name}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-center tabular-nums">
                      <span className="font-semibold text-slate-900">
                        {formatNumber(prog.examAvg)}
                      </span>
                      <span className="block text-[9.5px] text-slate-500">
                        Bobot {prog.weight_exam}% ({prog.examCount}x)
                      </span>
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-center tabular-nums">
                      <span className="font-semibold text-slate-900">
                        {formatNumber(prog.hwAvg)}
                      </span>
                      <span className="block text-[9.5px] text-slate-500">
                        Bobot {prog.weight_homework}% ({prog.hwCount}x)
                      </span>
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-center font-bold text-slate-950 tabular-nums text-xs">
                      {formatNumber(prog.finalGrade)}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-center">
                      <span className="font-bold text-slate-900">{pred.code}</span>
                      <span className="block text-[9.5px] text-slate-600">{pred.label}</span>
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-center tabular-nums">
                      {prog.attendance.total > 0 ? (
                        <>
                          <span className="font-semibold text-slate-900">{attPct}%</span>
                          <span className="block text-[9.5px] text-slate-500">
                            {prog.attendance.present}/{prog.attendance.total} sesi
                          </span>
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Bagian B: Rincian Penilaian & Catatan Tutor */}
      <div className="mb-6">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 mb-2">
          B. Rincian Penilaian &amp; Catatan Tutor ({evaluations.length} Item)
        </h3>
        <table className="w-full border-collapse border border-slate-300 text-[10.5px]">
          <thead>
            <tr className="bg-slate-100 text-slate-800">
              <th className="border border-slate-300 px-2 py-2 text-center w-8 font-bold">No</th>
              <th className="border border-slate-300 px-2 py-2 text-left w-22 font-bold">Tanggal</th>
              {showProgramColumn && (
                <th className="border border-slate-300 px-2 py-2 text-left w-28 font-bold">
                  Program
                </th>
              )}
              <th className="border border-slate-300 px-2 py-2 text-left font-bold">
                Materi / Judul Evaluasi
              </th>
              <th className="border border-slate-300 px-2 py-2 text-left w-24 font-bold">
                Kategori
              </th>
              <th className="border border-slate-300 px-2 py-2 text-center w-14 font-bold">
                Nilai
              </th>
              <th className="border border-slate-300 px-2 py-2 text-left font-bold">
                Catatan Tutor
              </th>
            </tr>
          </thead>
          <tbody>
            {evaluations.length === 0 ? (
              <tr>
                <td
                  colSpan={showProgramColumn ? 7 : 6}
                  className="border border-slate-300 px-3 py-5 text-center text-slate-500"
                >
                  Belum ada catatan asesmen yang diterbitkan untuk cakupan ini.
                </td>
              </tr>
            ) : (
              evaluations.map((ev, index) => (
                <tr key={ev.id} className="break-inside-avoid">
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums text-slate-600">
                    {index + 1}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-slate-700 whitespace-nowrap">
                    {format(new Date(ev.created_at), "dd MMM yyyy", { locale: idLocale })}
                  </td>
                  {showProgramColumn && (
                    <td className="border border-slate-300 px-2 py-1.5 font-medium text-slate-800">
                      {ev.program?.name || "-"}
                    </td>
                  )}
                  <td className="border border-slate-300 px-2 py-1.5">
                    <span className="font-semibold text-slate-900 block">{ev.title}</span>
                    <span className="text-[9.5px] text-slate-500">
                      Penilai: {ev.evaluator?.name || ev.evaluator?.email || "Tutor"}
                    </span>
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-slate-700">
                    {getCategoryLabel(ev.evaluation_type)}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center font-bold text-slate-950 tabular-nums">
                    {formatNumber(ev.score)}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-slate-700">
                    {ev.notes || <span className="text-slate-400">—</span>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Skala Nilai & Kolom Pengesahan */}
      <div className="break-inside-avoid pt-2">
        <div className="border border-slate-200 bg-slate-50/70 rounded px-3 py-2 text-[10px] text-slate-600 mb-6 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Keterangan Predikat:</strong> A (85–100: Sangat Baik) • B (75–84: Baik) • C
            (65–74: Cukup) • D (&lt; 65: Perlu Bimbingan)
          </span>
          <span className="text-slate-500">
            Nilai Akhir = (Ujian × Bobot%) + (Tugas × Bobot%)
          </span>
        </div>

        <div className="grid grid-cols-2 gap-8 text-[11px] pt-2">
          <div className="text-center">
            <p className="text-slate-600">Mengetahui,</p>
            <p className="font-semibold text-slate-900">Orang Tua / Wali Murid</p>
            <div className="h-16" />
            <p className="border-t border-slate-400 inline-block min-w-[170px] pt-1 text-slate-500">
              ( ........................................ )
            </p>
          </div>

          <div className="text-center">
            <p className="text-slate-600">Diterbitkan pada {printedDateStr}</p>
            <p className="font-semibold text-slate-900">Koordinator Akademik</p>
            <div className="h-16" />
            <p className="border-t border-slate-400 inline-block min-w-[170px] pt-1 font-bold text-slate-900">
              {academy.name}
            </p>
          </div>
        </div>

        <p className="mt-6 pt-3 border-t border-slate-200 text-center text-[9.5px] text-slate-400">
          Dokumen E-Rapor resmi diterbitkan secara elektronik oleh {academy.name}.
        </p>
      </div>
    </div>
  );
}
