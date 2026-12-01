"use client";

import { useState } from "react";
import { X, AlertCircle, CalendarClock } from "lucide-react";
import { Program } from "@prisma/client";
import { CustomSelect } from "@/components/ui/custom-select";
import { generateSchedulesAction } from "@/app/[tenantSlug]/dashboard/schedules/actions";
import { toast } from "@/components/ui/sonner";

interface Props {
  programs: Program[];
  staffs: { id: string; name: string | null; email: string; role?: string }[];
  rooms: { id: string; name: string; capacity: number }[];
  scheduleCounts?: Record<string, number>;
}

export function AutoSchedulerModal({ programs, staffs, rooms, scheduleCounts = {} }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedProgramId, setSelectedProgramId] = useState<string>("");
  const [customMeetingsCount, setCustomMeetingsCount] = useState<string>("8");
  
  type DayConfig = { day: number; label: string; startTime: string; duration: string; enabled: boolean };
  const [daysConfig, setDaysConfig] = useState<DayConfig[]>([
    { day: 1, label: "Senin", startTime: "14:00", duration: "90", enabled: false },
    { day: 2, label: "Selasa", startTime: "14:00", duration: "90", enabled: false },
    { day: 3, label: "Rabu", startTime: "14:00", duration: "90", enabled: false },
    { day: 4, label: "Kamis", startTime: "14:00", duration: "90", enabled: false },
    { day: 5, label: "Jumat", startTime: "14:00", duration: "90", enabled: false },
    { day: 6, label: "Sabtu", startTime: "09:00", duration: "90", enabled: false },
    { day: 0, label: "Minggu", startTime: "09:00", duration: "90", enabled: false }
  ]);

  const updateDayConfig = (index: number, updates: Partial<DayConfig>) => {
    const newConfigs = [...daysConfig];
    newConfigs[index] = { ...newConfigs[index], ...updates };
    setDaysConfig(newConfigs);
  };

  const selectedProgram = programs.find(p => p.id === selectedProgramId);
  const usedMeetingsCount = selectedProgram ? (scheduleCounts[selectedProgram.id] ?? 0) : 0;
  const isQuotaFull = Boolean(selectedProgram?.total_meetings && usedMeetingsCount >= selectedProgram.total_meetings);
  const remainingMeetingsCount = selectedProgram?.total_meetings
    ? Math.max(0, selectedProgram.total_meetings - usedMeetingsCount)
    : 0;

  const handleOpen = () => {
    setIsOpen(true);
    setErrorMsg(null);
    setSelectedProgramId("");
    setCustomMeetingsCount("8");
    setDaysConfig(daysConfig.map(c => ({ ...c, enabled: false })));
  };

  const handleClose = () => {
    setIsOpen(false);
  };

  const isUnlimitedProgram = Boolean(selectedProgram && !selectedProgram.total_meetings);
  const parsedCustomCount = parseInt(customMeetingsCount, 10);
  const isCustomCountInvalid = isUnlimitedProgram && (isNaN(parsedCustomCount) || parsedCustomCount <= 0);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedProgramId || !selectedProgram) {
      setErrorMsg("Pilih program terlebih dahulu.");
      return;
    }
    
    const activeDays = daysConfig.filter(d => d.enabled);
    if (activeDays.length === 0) {
      setErrorMsg("Pilih minimal satu hari dalam seminggu.");
      return;
    }
    
    if (isUnlimitedProgram && isCustomCountInvalid) {
      setErrorMsg("Masukkan jumlah pertemuan yang ingin di-generate (minimal 1).");
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    const formData = new FormData(e.currentTarget);
    
    // Transform days config for payload
    const payloadConfigs = activeDays.map(d => {
      const [h, m] = d.startTime.split(":").map(Number);
      const endD = new Date();
      endD.setHours(h, m + parseInt(d.duration), 0, 0);
      const endTime = `${endD.getHours().toString().padStart(2, '0')}:${endD.getMinutes().toString().padStart(2, '0')}`;
      return { day: d.day, startTime: d.startTime, endTime, duration: d.duration };
    });

    formData.set("day_configs", JSON.stringify(payloadConfigs));
    formData.set("program_id", selectedProgramId);
    if (selectedProgram.total_meetings) {
      formData.set("total_meetings", selectedProgram.total_meetings.toString());
    } else {
      formData.set("custom_meetings_count", parsedCustomCount.toString());
    }

    const result = await generateSchedulesAction(formData);

    if (result?.error) {
      setErrorMsg(result.error);
    } else if (result?.success) {
      toast.success(`Berhasil membuat ${result.count} jadwal untuk program ini.`);
      handleClose();
    }
    
    setIsLoading(false);
  };

  return (
    <>
      <button
        onClick={handleOpen}
        className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-medium shadow-sm transition-colors text-sm"
      >
        <CalendarClock size={16} />
        Generate Jadwal Otomatis
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm transition-opacity overflow-y-auto p-4 sm:p-6 flex justify-center">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-lg border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in duration-200 flex flex-col relative my-auto h-fit">
            <div className="flex justify-between items-center p-6 border-b border-slate-100 dark:border-slate-800 bg-emerald-50 dark:bg-emerald-900/10 shrink-0 rounded-t-2xl">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg">
                  <CalendarClock size={20} className="text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Auto-Scheduler</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Generate jadwal otomatis per program.</p>
                </div>
              </div>
              <button 
                onClick={handleClose}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {errorMsg && (
                <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-3 rounded-lg flex gap-3 items-start text-sm border border-red-200 dark:border-red-900/50">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <p>{errorMsg}</p>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Pilih Program <span className="text-red-500">*</span>
                </label>
                <CustomSelect
                  name="program_id"
                  required
                  placeholder="-- Pilih Program --"
                  value={selectedProgramId}
                  onChange={setSelectedProgramId}
                  options={programs.map(p => {
                    const used = scheduleCounts[p.id] ?? 0;
                    const limit = p.total_meetings;
                    const isFull = Boolean(limit && used >= limit);
                    return {
                      value: p.id,
                      label: limit
                        ? `${p.name} (${used}/${limit} Pertemuan${isFull ? ' • Penuh' : ''})`
                        : `${p.name} (Tak Terbatas)`
                    };
                  })}
                />
              </div>

              {selectedProgram && !selectedProgram.total_meetings && (
                <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/50 space-y-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="custom_meetings_count"
                      className="block text-sm font-semibold text-slate-800 dark:text-slate-100"
                    >
                      Jumlah Pertemuan yang Di-generate <span className="text-red-500">*</span>
                    </label>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Program ini tidak memiliki batas total pertemuan ({usedMeetingsCount} jadwal aktif saat ini). Tentukan jumlah sesi yang ingin dibuat pada batch ini.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      id="custom_meetings_count"
                      name="custom_meetings_count"
                      type="number"
                      min={1}
                      required
                      value={customMeetingsCount}
                      onChange={(e) => setCustomMeetingsCount(e.target.value)}
                      placeholder="Contoh: 8"
                      className="w-28 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-semibold focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {[4, 8, 12, 16, 24].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setCustomMeetingsCount(preset.toString())}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                            customMeetingsCount === preset.toString()
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400"
                          }`}
                        >
                          {preset}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {selectedProgram && selectedProgram.total_meetings && isQuotaFull && (
                <div className="bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 p-3 rounded-lg text-xs border border-amber-200 dark:border-amber-800/50 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Program <strong>{selectedProgram.name}</strong> sudah mencapai batas maksimal{" "}
                    <strong>{selectedProgram.total_meetings} pertemuan</strong> ({usedMeetingsCount}/{selectedProgram.total_meetings}). Tidak ada sisa pertemuan untuk di-generate.
                  </span>
                </div>
              )}

              {selectedProgram && selectedProgram.total_meetings && !isQuotaFull && usedMeetingsCount > 0 && (
                <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 p-3 rounded-lg text-xs border border-blue-200 dark:border-blue-800/50">
                  Sudah ada <strong>{usedMeetingsCount}</strong> jadwal aktif. Sistem akan men-generate sisa{" "}
                  <strong>{remainingMeetingsCount}</strong> pertemuan lagi.
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Tanggal Mulai Kelas <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  name="start_date"
                  required
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                />
              </div>


              <div className="space-y-3">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Pengaturan Hari & Waktu <span className="text-red-500">*</span>
                </label>
                <div className="space-y-2">
                  {daysConfig.map((config, idx) => (
                    <div key={config.day} className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${config.enabled ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-900/10' : 'border-slate-200 dark:border-slate-800'}`}>
                      <label className="flex items-center gap-3 min-w-[90px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.enabled}
                          onChange={(e) => updateDayConfig(idx, { enabled: e.target.checked })}
                          className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <span className={`text-sm font-bold ${config.enabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400'}`}>
                          {config.label}
                        </span>
                      </label>
                      
                      {config.enabled && (
                        <div className="flex flex-1 items-center gap-2 animate-in fade-in slide-in-from-left-2">
                          <input
                            type="time"
                            required
                            value={config.startTime}
                            onChange={(e) => updateDayConfig(idx, { startTime: e.target.value })}
                            className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                          />
                          <select
                            required
                            value={config.duration}
                            onChange={(e) => updateDayConfig(idx, { duration: e.target.value })}
                            className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                          >
                            <option value="45">45 Menit</option>
                            <option value="60">60 Menit</option>
                            <option value="75">75 Menit</option>
                            <option value="90">90 Menit</option>
                            <option value="120">120 Menit</option>
                            <option value="150">150 Menit</option>
                            <option value="180">180 Menit</option>
                          </select>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Tutor Pengajar <span className="text-red-500">*</span>
                </label>
                <CustomSelect
                  name="tutor_id"
                  required
                  placeholder="-- Pilih Tutor --"
                  options={staffs.map(staff => ({
                    value: staff.id,
                    label: `${staff.name || staff.email} ${staff.role ? `(${staff.role})` : ''}`
                  }))}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Ruang Kelas <span className="text-red-500">*</span>
                </label>
                <CustomSelect
                  name="room_id"
                  required
                  placeholder="-- Pilih Ruangan --"
                  options={rooms.map(room => ({
                    value: room.id,
                    label: `${room.name} (Kapasitas: ${room.capacity})`
                  }))}
                />
              </div>

              <div className="pt-4 flex gap-3 justify-end border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleClose}
                  className="mt-4 px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isLoading || isQuotaFull || isCustomCountInvalid || !selectedProgram || daysConfig.filter(d => d.enabled).length === 0}
                  className="mt-4 px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isLoading ? "Memproses..." : "Generate Jadwal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
