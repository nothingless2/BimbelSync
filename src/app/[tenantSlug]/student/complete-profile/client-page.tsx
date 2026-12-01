"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  UserCheck,
  Mail,
  Phone,
  Lock,
  Loader2,
  AlertCircle,
  ArrowRight,
  LogOut,
  GraduationCap,
} from "lucide-react";
import { completeStudentProfileAction } from "./actions";
import { PasswordInput } from "@/components/ui/password-input";
import { logoutStudentAction } from "../(protected)/profile/actions";

interface CompleteProfileClientProps {
  tenantSlug: string;
  student: {
    fullName: string;
    username: string;
    email: string | null;
    parentWhatsapp: string | null;
    mustChangePassword: boolean;
    academyName: string;
  };
}

export default function CompleteProfileClientPage({
  tenantSlug,
  student,
}: CompleteProfileClientProps) {
  const router = useRouter();
  const [email, setEmail] = useState(student.email || "");
  const [parentWhatsapp, setParentWhatsapp] = useState(
    student.parentWhatsapp || ""
  );
  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);

    const formData = new FormData(e.currentTarget);
    const result = await completeStudentProfileAction(tenantSlug, formData);

    if (result?.error) {
      setErrorMsg(result.error);
      setIsLoading(false);
    } else if (result?.success) {
      router.push(`/${tenantSlug}/student/dashboard`);
      router.refresh();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-12">
      {/* Header Profile Style */}
      <div className="bg-gradient-to-b from-blue-600 to-blue-800 pt-12 pb-24 px-6 text-center relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full blur-xl -ml-8 -mb-8 pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center">
          <div className="w-20 h-20 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center border-4 border-white/30 shadow-xl mb-4">
            <UserCheck size={38} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-1">
            Lengkapi Data Pribadi
          </h1>
          <p className="text-blue-100 bg-white/10 px-4 py-1.5 rounded-full text-sm font-medium max-w-md">
            Satu langkah lagi sebelum masuk ke Portal Siswa {student.academyName}
          </p>
        </div>
      </div>

      {/* Main Card */}
      <div className="px-4 sm:px-6 -mt-16 relative z-20 max-w-lg mx-auto">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-lg border border-slate-200 dark:border-slate-800 space-y-6">
          {/* Student Identity Summary */}
          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50">
            <div className="w-11 h-11 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-lg shrink-0">
              {student.fullName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-slate-900 dark:text-white truncate">
                {student.fullName}
              </p>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>@{student.username}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 truncate">
                  <GraduationCap size={12} />
                  {student.academyName}
                </span>
              </div>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Mohon lengkapi <strong>Email Siswa</strong> dan{" "}
            <strong>Nomor WhatsApp Orang Tua</strong> untuk pengiriman info
            jadwal, laporan belajar, dan tagihan SPP.
          </p>

          {errorMsg && (
            <div className="p-3.5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 rounded-xl text-xs sm:text-sm flex items-start gap-2.5">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email Siswa */}
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                Email Siswa <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                  <Mail size={16} />
                </span>
                <input
                  type="email"
                  id="email"
                  name="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Contoh: budi@gmail.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm"
                />
              </div>
            </div>

            {/* No. WhatsApp Orang Tua */}
            <div className="space-y-1.5">
              <label
                htmlFor="parent_whatsapp"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                No. WhatsApp Orang Tua / Wali{" "}
                <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                  <Phone size={16} />
                </span>
                <input
                  type="tel"
                  id="parent_whatsapp"
                  name="parent_whatsapp"
                  required
                  inputMode="numeric"
                  value={parentWhatsapp}
                  onChange={(e) =>
                    setParentWhatsapp(e.target.value.replace(/[^0-9+]/g, ""))
                  }
                  placeholder="Contoh: 081234567890"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm"
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Masukkan 10–15 digit nomor WhatsApp aktif orang tua/wali.
              </p>
            </div>

            {/* Optional Password Change Section */}
            {student.mustChangePassword && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowPasswordSection((prev) => !prev)}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1.5 cursor-pointer"
                >
                  <Lock size={13} />
                  {showPasswordSection
                    ? "Sembunyikan pengaturan password baru"
                    : "Sekalian ganti password sementara? (Opsional)"}
                </button>

                {showPasswordSection && (
                  <div className="mt-3 space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="new_password"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Password Baru
                      </label>
                      <PasswordInput
                        id="new_password"
                        name="new_password"
                        placeholder="Min. 8 karakter (huruf besar, kecil, angka, simbol)"
                        leftIcon={<Lock size={15} />}
                        className="w-full pl-10 pr-11 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="confirm_password"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Ulangi Password Baru
                      </label>
                      <PasswordInput
                        id="confirm_password"
                        name="confirm_password"
                        placeholder="Ketik ulang password baru"
                        leftIcon={<Lock size={15} />}
                        className="w-full pl-10 pr-11 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-sm shadow-blue-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-60 text-sm cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>Menyimpan Data...</span>
                </>
              ) : (
                <>
                  <span>Simpan & Masuk ke Portal Utama</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-center">
            <form action={logoutStudentAction.bind(null, tenantSlug)}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
              >
                <LogOut size={14} />
                Keluar dari Akun
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
