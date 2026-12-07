"use client";

import { useState } from "react";
import { CheckCircle2, X, Check, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import Link from "next/link";

interface Plan {
  id: string;
  name: string;
  price: number;
  max_students: number | null;
  max_staff: number | null;
  max_rooms: number | null;
  allows_installment: boolean;
  allows_automated_email: boolean;
  allows_broadcast_email?: boolean;
  allows_qr_attendance: boolean;
  allows_erapor: boolean;
  allows_quizzes?: boolean;
  allows_ai_quiz?: boolean;
  allows_learning_materials?: boolean;
  allows_audit_trail: boolean;
  max_learning_materials?: number | null;
  max_installment_terms?: number | null;
  max_ai_quiz_credits?: number | null;
  discount_6_months: number;
  discount_12_months: number;
  additional_features: string[];
}

function computeDisplayCyclePrice(
  monthlyPrice: number,
  billingCycle: "monthly" | "semester" | "yearly",
  discount6Months: number,
  discount12Months: number
): number {
  if (billingCycle === "semester") {
    const raw = monthlyPrice * 6 * (1 - (discount6Months || 0) / 100);
    return Math.floor(raw / 1000) * 1000;
  }
  if (billingCycle === "yearly") {
    const raw = monthlyPrice * 12 * (1 - (discount12Months || 0) / 100);
    return Math.round(raw / 1000) * 1000;
  }
  return monthlyPrice;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  })
    .format(amount)
    .replace(",00", "");
}

const DEFAULT_PLANS: Plan[] = [
  {
    id: "plan-lite",
    name: "Lite",
    price: 79000,
    max_students: 30,
    max_staff: 2,
    max_rooms: 2,
    allows_installment: false,
    allows_automated_email: false,
    allows_broadcast_email: false,
    allows_qr_attendance: false,
    allows_erapor: true,
    allows_quizzes: false,
    allows_learning_materials: false,
    allows_audit_trail: false,
    max_learning_materials: null,
    max_installment_terms: null,
    discount_6_months: 10,
    discount_12_months: 20,
    additional_features: ["Standard Support"],
  },
  {
    id: "plan-starter",
    name: "Starter",
    price: 169000,
    max_students: 75,
    max_staff: 5,
    max_rooms: 4,
    allows_installment: false,
    allows_automated_email: false,
    allows_broadcast_email: false,
    allows_qr_attendance: false,
    allows_erapor: true,
    allows_quizzes: true,
    allows_learning_materials: true,
    allows_audit_trail: false,
    max_learning_materials: 100,
    max_installment_terms: null,
    discount_6_months: 10,
    discount_12_months: 20,
    additional_features: ["Standard Support"],
  },
  {
    id: "plan-growth",
    name: "Growth",
    price: 349000,
    max_students: 200,
    max_staff: 12,
    max_rooms: 8,
    allows_installment: true,
    allows_automated_email: true,
    allows_broadcast_email: false,
    allows_qr_attendance: true,
    allows_erapor: true,
    allows_quizzes: true,
    allows_learning_materials: true,
    allows_audit_trail: false,
    max_learning_materials: 150,
    max_installment_terms: 3,
    discount_6_months: 10,
    discount_12_months: 20,
    additional_features: ["Priority Support"],
  },
  {
    id: "plan-pro",
    name: "Pro",
    price: 699000,
    max_students: 500,
    max_staff: 30,
    max_rooms: 20,
    allows_installment: true,
    allows_automated_email: true,
    allows_broadcast_email: true,
    allows_qr_attendance: true,
    allows_erapor: true,
    allows_quizzes: true,
    allows_ai_quiz: true,
    allows_learning_materials: true,
    allows_audit_trail: true,
    max_learning_materials: null,
    max_installment_terms: null,
    max_ai_quiz_credits: 1000,
    discount_6_months: 10,
    discount_12_months: 20,
    additional_features: ["Priority Support", "Bantuan Setup & Import Data Awal"],
  },
];

function buildDynamicPlanFeatures(plan: Plan): string[] {
  const features: string[] = [
    "Jadwal Kelas & Kalender Interaktif",
    "Portal Siswa & Cetak Laporan PDF",
  ];

  if (plan.allows_erapor) {
    features.push("Sistem E-Rapor & Evaluasi Belajar Siswa");
  }
  if (plan.allows_quizzes) {
    features.push("Kuis & Latihan Soal Online Siswa");
  }
  if (plan.allows_ai_quiz) {
    features.push(
      plan.max_ai_quiz_credits === null || plan.max_ai_quiz_credits === undefined
        ? "AI Generator Soal Kuis (Unlimited Credit)"
        : `AI Generator Soal Kuis (${plan.max_ai_quiz_credits.toLocaleString("id-ID")} Credit/bln)`
    );
  }
  if (plan.allows_learning_materials !== false) {
    features.push(
      plan.max_learning_materials === null || plan.max_learning_materials === undefined
        ? "Materi Belajar Bebas (Unlimited Modul)"
        : `Materi Belajar (Maks. ${plan.max_learning_materials} Modul)`
    );
  }
  features.push(
    plan.allows_qr_attendance
      ? "Presensi Absensi QR Dinamis di Kelas"
      : "Presensi Manual Kelas"
  );
  if (plan.allows_automated_email) {
    features.push("Email & Notifikasi Tagihan Otomatis");
  }
  if (plan.allows_broadcast_email) {
    features.push("Broadcast Pengumuman Massal via Email");
  }
  features.push(
    plan.allows_installment
      ? plan.max_installment_terms === null || plan.max_installment_terms === undefined
        ? "Manajemen Cicilan Tagihan (Unlimited Termin)"
        : `Manajemen Cicilan Tagihan (Maks. ${plan.max_installment_terms} Termin)`
      : "Pembayaran SPP Lunas Penuh"
  );
  if (plan.allows_audit_trail) {
    features.push("Audit Trail Keamanan (Log Aktivitas Staf)");
  }

  for (const extra of plan.additional_features || []) {
    const trimmed = extra.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    const alreadyCovered =
      lower.includes("jadwal kelas") ||
      lower.includes("portal siswa") ||
      lower.includes("laporan pdf") ||
      lower.includes("materi belajar") ||
      lower.includes("kuis") ||
      lower.includes("ai generator") ||
      lower.includes("generator soal") ||
      lower.includes("broadcast") ||
      lower.includes("absensi qr") ||
      lower.includes("e-rapor") ||
      lower.includes("cicilan") ||
      lower.includes("audit trail") ||
      lower.includes("email");
    if (!alreadyCovered) {
      features.push(trimmed);
    }
  }

  return features;
}

export function PricingSection({ plans }: { plans: Plan[] }) {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "semester" | "yearly">("monthly");
  
  const rawPlans = plans && plans.length > 0 ? [...plans].sort((a, b) => a.price - b.price) : DEFAULT_PLANS;
  
  // Gunakan nilai aktual dari database secara langsung (null berarti Unlimited)
  const displayPlans = rawPlans.map((p) => ({
    ...p,
    allows_broadcast_email: !!p.allows_broadcast_email,
    allows_quizzes: !!p.allows_quizzes,
    allows_ai_quiz: !!p.allows_ai_quiz,
    allows_learning_materials: p.allows_learning_materials !== false,
  }));
  
  // Replace with actual WA URL
  const WA_URL = "https://wa.me/6285173392350?text=Halo%20tim%20BimbelSync,%20saya%20ingin%20berlangganan%20paket%20BimbelSync.";

  const semesterDiscountBadge = displayPlans.find(p => p.discount_6_months)?.discount_6_months || 10;
  const yearlyDiscountBadge = displayPlans.find(p => p.discount_12_months)?.discount_12_months || 17;

  return (
    <section id="pricing" className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28">
      <div className="text-center max-w-2xl mx-auto mb-16">
        <div className="inline-block bg-white border border-slate-200 text-slate-600 rounded-full px-4 py-1.5 text-xs font-semibold mb-4 tracking-wide shadow-sm">
          Harga Terjangkau
        </div>
        <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 mb-4 tracking-tight">Pilih paket sesuai skala bimbel Anda</h2>
        <p className="text-slate-500 leading-relaxed mb-8">Investasi cerdas mulai dari seharga 1 SPP siswa. Upgrade atau downgrade kapan saja.</p>
        
        <div className="flex flex-col items-center justify-center space-y-3">
          <div className="flex flex-row justify-center bg-slate-100 p-1 rounded-full border border-slate-200 relative w-fit mx-auto max-w-full overflow-x-auto md:overflow-visible">
            <button 
              onClick={() => setBillingCycle("monthly")}
              className={`px-3 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${billingCycle === "monthly" ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-900"}`}
            >
              Bulanan
            </button>
            <button 
              onClick={() => setBillingCycle("semester")}
              className={`px-3 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${billingCycle === "semester" ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-900"}`}
            >
              Semester <span className="hidden sm:inline">(6 Bulan)</span> <span className="hidden sm:inline-block ml-1 text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-bold">HEMAT {semesterDiscountBadge}%</span>
            </button>
            <button 
              onClick={() => setBillingCycle("yearly")}
              className={`px-3 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${billingCycle === "yearly" ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-900"}`}
            >
              Tahunan <span className="hidden sm:inline-block ml-1 text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-bold">HEMAT {yearlyDiscountBadge}%</span>
            </button>
          </div>
          <p className="text-xs text-slate-400">Kas bimbel sedang ketat? Tersedia opsi bayar per-semester untuk menyesuaikan arus kas Anda.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 max-w-md md:max-w-3xl xl:max-w-none mx-auto">
        {displayPlans.map((plan) => {
          const lowerName = plan.name.trim().toLowerCase();
          const isLite = lowerName.includes('lite');
          const isStarter = lowerName.includes('starter');
          const isGrowth = lowerName.includes('growth');
          const isPro = lowerName.includes('pro') || lowerName.includes('premium');
          const isPopular = isGrowth;

          let angle = "Sempurna untuk skala bisnis Anda.";
          if (isLite) angle = "Ideal untuk bimbel rumahan & les privat rintisan.";
          else if (isStarter) angle = "Langkah tepat untuk bimbel aktif & kuis siswa.";
          else if (isGrowth) angle = "Tampil lebih profesional & otomatiskan operasional.";
          else if (isPro) angle = "Skala tanpa batas, kontrol penuh, & fitur mahir.";

          const displayPrice = computeDisplayCyclePrice(
            plan.price,
            billingCycle,
            plan.discount_6_months || 0,
            plan.discount_12_months || 0
          );
          const billingSuffix =
            billingCycle === "semester"
              ? "/6 bulan"
              : billingCycle === "yearly"
              ? "/tahun"
              : "/bulan";

          const formattedPrice = formatRupiah(displayPrice);

          return (
            <div key={plan.id} className={isPopular ? "relative z-10 xl:-translate-y-4" : "relative z-0"}>
              <motion.div 
                key={`${plan.id}-${billingCycle}`}
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                whileHover={{ scale: 1.03, y: -8 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                className={`bg-white rounded-3xl p-6 flex flex-col h-full ${isPopular ? "border-2 border-blue-600 shadow-xl" : "border border-slate-200 shadow-sm"}`}
              >
                {isPopular && (
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-blue-600 text-white text-xs font-bold px-3.5 py-1 rounded-full uppercase tracking-wide whitespace-nowrap">
                    Paling Populer
                  </div>
                )}
              <h3 className="text-xl font-bold text-slate-900 mb-2">{plan.name}</h3>
              <p className="text-sm text-slate-500 mb-6 min-h-[40px]">{angle}</p>
              
              <div className="mb-6 flex flex-wrap items-baseline gap-x-1">
                <span className="text-[28px] 2xl:text-3xl font-extrabold text-slate-900 tracking-tight whitespace-nowrap">
                  {formattedPrice}
                </span>
                <span className="text-sm text-slate-500 whitespace-nowrap">{billingSuffix}</span>
                {billingCycle !== "monthly" && (
                  <div className="w-full mt-1">
                    <p className="text-xs text-emerald-600 font-semibold">
                      Setara {formatRupiah(Math.round(displayPrice / (billingCycle === 'semester' ? 6 : 12) / 1000) * 1000)}/bln
                    </p>
                  </div>
                )}
              </div>
              
              {(() => {
                const activeList = buildDynamicPlanFeatures(plan);

                return (
                  <div className="flex-1 flex flex-col justify-between mb-8">
                    <ul className="space-y-3">
                      {/* 1. Kapasitas & Limit */}
                      <li className="flex items-center gap-2.5 text-[13.5px] text-slate-700 font-medium pt-1">
                        <CheckCircle2 className={`w-[18px] h-[18px] shrink-0 ${isPopular ? "text-blue-600" : "text-emerald-500"}`}/> 
                        {plan.max_students === null ? (
                          <span><strong>Unlimited</strong> Siswa</span>
                        ) : (
                          <span>Maks. <strong>{plan.max_students}</strong> Siswa</span>
                        )}
                      </li>
                      <li className="flex items-center gap-2.5 text-[13.5px] text-slate-700 font-medium pb-3 border-b border-slate-100">
                        <CheckCircle2 className={`w-[18px] h-[18px] shrink-0 ${isPopular ? "text-blue-600" : "text-emerald-500"}`}/> 
                        <span>
                          {plan.max_staff === null ? (
                            <><strong>Unlimited</strong> Staff</>
                          ) : (
                            <>Maks. <strong>{plan.max_staff}</strong> Staff</>
                          )}
                          {" & "}
                          {plan.max_rooms === null ? (
                            <><strong>Unlimited</strong> Ruang</>
                          ) : (
                            <><strong>{plan.max_rooms}</strong> Ruang</>
                          )}
                        </span>
                      </li>

                      {/* 2. Daftar Fitur Dinamis dari Konfigurasi Paket */}
                      {activeList.map((text, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-[13.5px] text-slate-700 leading-snug">
                          <CheckCircle2 className={`w-[18px] h-[18px] shrink-0 mt-0.5 ${isPopular ? "text-blue-600" : "text-emerald-500"}`}/>
                          <span>{text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })()}
              <div className="space-y-3">
                {isPro ? (
                  <a 
                    href={WA_URL} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="w-full block text-center py-3.5 px-4 rounded-xl font-bold transition border border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    Konsultasi Tim Sales
                  </a>
                ) : (
                  <Link 
                    href="/register" 
                    className={`w-full block text-center py-3.5 px-4 rounded-xl font-bold transition ${isPopular ? "bg-blue-600 text-white hover:bg-blue-700 shadow-md hover:shadow-lg" : "border border-slate-200 text-slate-700 hover:bg-slate-50"}`}
                  >
                    Coba Gratis 14 Hari
                  </Link>
                )}
                {!isPro && !isPopular && (
                  <p className="text-center text-xs text-slate-400 font-medium">Tanpa kartu kredit.</p>
                )}
                {isPopular && (
                  <p className="text-center text-xs text-blue-600/70 font-medium">Pilihan favorit bimbel berkembang.</p>
                )}
              </div>
              </motion.div>
            </div>
          );
        })}
      </div>

      {/* Custom / Enterprise Plan CTA Banner */}
      <div className="mt-8 rounded-2xl bg-white border border-slate-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.03)] px-6 py-5 sm:px-8 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
            Butuh Paket Custom atau Kuota &gt; 500 Siswa?
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Untuk lembaga dengan banyak cabang, kebutuhan kuota khusus, atau penyesuaian fitur tertentu, kami siap menyusun paket privat sesuai skala operasional Anda.
          </p>
        </div>
        <a
          href="https://wa.me/6285173392350?text=Halo%20Tim%20BimbelSync%2C%20saya%20ingin%20konsultasi%20Paket%20Custom%20untuk%20kebutuhan%20lembaga%20bimbel%20kami."
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 shrink-0 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
        >
          <span>Konsultasi Paket Custom</span>
          <ArrowRight className="w-4 h-4" />
        </a>
      </div>

      {/* Dynamic Comparison Table */}
      {displayPlans.length > 0 && (
        <div className="w-full mx-auto mt-20 overflow-x-auto">
          <div className="bg-white rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 min-w-full md:min-w-[820px] p-2">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="py-4 px-3 md:py-6 md:px-8 text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-widest w-[28%]">Fitur</th>
                  {displayPlans.map((plan) => (
                    <th key={plan.id} className={`py-4 px-2 md:py-6 md:px-6 text-xs md:text-sm font-bold text-center ${plan.name.toLowerCase().includes('growth') ? "text-blue-600" : "text-slate-700"}`}>
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="text-slate-600 text-xs md:text-sm font-medium">
                <tr className="border-b border-slate-100">
                  <td className="py-3 px-3 md:py-5 md:px-8">Kapasitas Siswa</td>
                  {displayPlans.map((p) => (
                    <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center">
                      {p.max_students === null ? "Unlimited" : p.max_students}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-3 px-3 md:py-5 md:px-8">Kapasitas Staff/Tutor</td>
                  {displayPlans.map((p) => (
                    <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center">
                      {p.max_staff === null ? "Unlimited" : p.max_staff}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-3 px-3 md:py-5 md:px-8">Kapasitas Ruangan</td>
                  {displayPlans.map((p) => (
                    <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center">
                      {p.max_rooms === null ? "Unlimited" : p.max_rooms}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-3 px-3 md:py-5 md:px-8">Jadwal Kelas & Kalender</td>
                  {displayPlans.map((p) => (
                    <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center">
                      <Check className="w-5 h-5 text-green-500 mx-auto" />
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-3 px-3 md:py-5 md:px-8">Portal Siswa</td>
                  {displayPlans.map((p) => (
                    <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center">
                      <Check className="w-5 h-5 text-green-500 mx-auto" />
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-3 px-3 md:py-5 md:px-8">Cetak Laporan PDF</td>
                  {displayPlans.map((p) => (
                    <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center">
                      <Check className="w-5 h-5 text-green-500 mx-auto" />
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-3 px-3 md:py-5 md:px-8">Presensi QR Dinamis Layar</td>
                  {displayPlans.map((p) => (
                    <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center">
                      {p.allows_qr_attendance ? <Check className="w-5 h-5 text-green-500 mx-auto" /> : <X className="w-4 h-4 text-slate-300 mx-auto" />}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-3 px-3 md:py-5 md:px-8">Email Tagihan & Kwitansi Otomatis</td>
                  {displayPlans.map((p) => (
                    <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center">
                      {p.allows_automated_email ? <Check className="w-5 h-5 text-green-500 mx-auto" /> : <X className="w-4 h-4 text-slate-300 mx-auto" />}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-3 px-3 md:py-5 md:px-8">Broadcast Pengumuman Masal Email</td>
                  {displayPlans.map((p) => (
                    <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center">
                      {p.allows_broadcast_email ? <Check className="w-5 h-5 text-green-500 mx-auto" /> : <X className="w-4 h-4 text-slate-300 mx-auto" />}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-3 px-3 md:py-5 md:px-8">E-Rapor & Evaluasi Belajar</td>
                  {displayPlans.map((p) => (
                    <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center">
                      {p.allows_erapor ? <Check className="w-5 h-5 text-green-500 mx-auto" /> : <X className="w-4 h-4 text-slate-300 mx-auto" />}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-3 px-3 md:py-5 md:px-8">Kuis & Latihan Soal Online</td>
                  {displayPlans.map((p) => (
                    <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center">
                      {p.allows_quizzes ? <Check className="w-5 h-5 text-green-500 mx-auto" /> : <X className="w-4 h-4 text-slate-300 mx-auto" />}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-3 px-3 md:py-5 md:px-8">AI Generator Soal Kuis</td>
                  {displayPlans.map((p) => {
                    if (!p.allows_ai_quiz) {
                      return (
                        <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center">
                          <X className="w-4 h-4 text-slate-300 mx-auto" />
                        </td>
                      );
                    }
                    return (
                      <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center font-medium text-xs md:text-sm text-slate-700">
                        {p.max_ai_quiz_credits === null || p.max_ai_quiz_credits === undefined
                          ? "Unlimited Credit"
                          : `${p.max_ai_quiz_credits.toLocaleString("id-ID")} Credit/bln`}
                      </td>
                    );
                  })}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-3 px-3 md:py-5 md:px-8">Materi Pembelajaran Digital</td>
                  {displayPlans.map((p) => {
                    if (p.allows_learning_materials === false) {
                      return (
                        <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center">
                          <X className="w-4 h-4 text-slate-300 mx-auto" />
                        </td>
                      );
                    }
                    return (
                      <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center font-medium text-xs md:text-sm text-slate-700">
                        {p.max_learning_materials === null || p.max_learning_materials === undefined
                          ? "Unlimited Modul"
                          : `Maks. ${p.max_learning_materials} Modul`}
                      </td>
                    );
                  })}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-3 px-3 md:py-5 md:px-8">Manajemen Cicilan Tagihan (Termin)</td>
                  {displayPlans.map((p) => {
                    if (!p.allows_installment) {
                      return (
                        <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center">
                          <X className="w-4 h-4 text-slate-300 mx-auto" />
                        </td>
                      );
                    }
                    return (
                      <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center font-medium text-xs md:text-sm text-slate-700">
                        {p.max_installment_terms === null || p.max_installment_terms === undefined
                          ? "Unlimited"
                          : `Maks. ${p.max_installment_terms} Termin`}
                      </td>
                    );
                  })}
                </tr>
                <tr className="border-b border-slate-100">
                  <td className="py-3 px-3 md:py-5 md:px-8">Audit Trail Keamanan Data</td>
                  {displayPlans.map((p) => (
                    <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center">
                      {p.allows_audit_trail ? <Check className="w-5 h-5 text-green-500 mx-auto" /> : <X className="w-4 h-4 text-slate-300 mx-auto" />}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-3 md:py-5 md:px-8">Dukungan Teknis (Support)</td>
                  {displayPlans.map((p) => {
                    const hasPriorityFromExtra = (p.additional_features || []).some(
                      (f) => f.toLowerCase().includes("priority") || f.toLowerCase().includes("prioritas")
                    );
                    const hasStandardFromExtra = (p.additional_features || []).some((f) =>
                      f.toLowerCase().includes("standard")
                    );
                    const isPriority =
                      hasPriorityFromExtra ||
                      (!hasStandardFromExtra && (p.allows_qr_attendance || p.allows_automated_email || p.allows_audit_trail));
                    return (
                      <td key={p.id} className="py-3 px-2 md:py-5 md:px-6 text-center font-medium text-xs md:text-sm">
                        {isPriority ? (
                          <span className="text-blue-600 font-semibold">Priority Support</span>
                        ) : (
                          <span className="text-slate-600">Standard Support</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
