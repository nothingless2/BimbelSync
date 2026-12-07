"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

export interface PlanFormInitialValues {
  name?: string;
  price?: number;
  max_students?: number | null;
  max_staff?: number | null;
  max_rooms?: number | null;
  allows_installment?: boolean;
  allows_automated_email?: boolean;
  allows_broadcast_email?: boolean;
  allows_qr_attendance?: boolean;
  allows_erapor?: boolean;
  allows_quizzes?: boolean;
  allows_ai_quiz?: boolean;
  allows_learning_materials?: boolean;
  allows_audit_trail?: boolean;
  max_learning_materials?: number | null;
  max_installment_terms?: number | null;
  max_ai_quiz_credits?: number | null;
  discount_6_months?: number;
  discount_12_months?: number;
  is_public?: boolean;
  additional_features?: string[];
}

interface QuotaRowProps {
  label: string;
  name: string;
  unlimitedName: string;
  defaultValue: number | null | undefined;
  defaultUnlimited: boolean;
  placeholder: string;
}

function QuotaNumberOrUnlimited({
  label,
  name,
  unlimitedName,
  defaultValue,
  defaultUnlimited,
  placeholder,
}: QuotaRowProps) {
  const [isUnlimited, setIsUnlimited] = useState(defaultUnlimited);

  return (
    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {label} {!isUnlimited && <span className="text-red-500">*</span>}
        </label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium text-blue-600 dark:text-blue-400">
          <input
            type="checkbox"
            name={unlimitedName}
            checked={isUnlimited}
            onChange={(e) => setIsUnlimited(e.target.checked)}
            className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>Unlimited</span>
        </label>
      </div>
      <input
        type="number"
        name={name}
        defaultValue={isUnlimited ? "" : (defaultValue ?? "")}
        disabled={isUnlimited}
        required={!isUnlimited}
        min={1}
        step={1}
        placeholder={isUnlimited ? "Tidak terbatas (Unlimited)" : placeholder}
        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition text-slate-900 dark:text-white text-sm disabled:bg-slate-100 disabled:dark:bg-slate-800 disabled:text-slate-400 disabled:cursor-not-allowed"
      />
    </div>
  );
}

interface FeatureCheckboxCardProps {
  name: string;
  title: string;
  description: string;
  defaultChecked: boolean;
}

function FeatureCheckboxCard({
  name,
  title,
  description,
  defaultChecked,
}: FeatureCheckboxCardProps) {
  return (
    <label className="flex items-start gap-3 p-3 border border-slate-200 dark:border-slate-700 rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 shrink-0"
      />
      <div>
        <p className="text-sm font-semibold text-slate-900 dark:text-white">{title}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{description}</p>
      </div>
    </label>
  );
}

interface ConditionalQuotaFeatureProps {
  checkboxName: string;
  title: string;
  description: string;
  defaultEnabled: boolean;
  quotaName: string;
  unlimitedName: string;
  quotaLabel: string;
  defaultQuota: number | null | undefined;
  defaultUnlimited: boolean;
  placeholder: string;
}

function ConditionalQuotaFeatureCard({
  checkboxName,
  title,
  description,
  defaultEnabled,
  quotaName,
  unlimitedName,
  quotaLabel,
  defaultQuota,
  defaultUnlimited,
  placeholder,
}: ConditionalQuotaFeatureProps) {
  const [enabled, setEnabled] = useState(defaultEnabled);
  const [isUnlimited, setIsUnlimited] = useState(defaultUnlimited);

  return (
    <div className="p-3 border border-slate-200 dark:border-slate-700 rounded-xl space-y-3 bg-white dark:bg-slate-900/40">
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          name={checkboxName}
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 shrink-0"
        />
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">{title}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{description}</p>
        </div>
      </label>

      {enabled && (
        <div className="pl-7 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {quotaLabel} {!isUnlimited && <span className="text-red-500">*</span>}
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium text-blue-600 dark:text-blue-400">
              <input
                type="checkbox"
                name={unlimitedName}
                checked={isUnlimited}
                onChange={(e) => setIsUnlimited(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Unlimited</span>
            </label>
          </div>
          <input
            type="number"
            name={quotaName}
            defaultValue={isUnlimited ? "" : (defaultQuota ?? "")}
            disabled={isUnlimited}
            required={!isUnlimited}
            min={1}
            step={1}
            placeholder={isUnlimited ? "Tidak terbatas (Unlimited)" : placeholder}
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition text-slate-900 dark:text-white text-sm disabled:opacity-60 disabled:cursor-not-allowed"
          />
        </div>
      )}
    </div>
  );
}

/**
 * Formulir terpusat untuk AddPlanModal dan EditPlanModal agar seluruh kuota
 * (termasuk opsi Unlimited) dan feature toggle selalu sinkron dengan skema Plan.
 */
export function PlanFormFields({
  initialValues,
  isCreate = false,
}: {
  initialValues?: PlanFormInitialValues;
  isCreate?: boolean;
}) {
  const [additionalFeatures, setAdditionalFeatures] = useState<string[]>(
    initialValues?.additional_features || []
  );

  const addFeature = () => setAdditionalFeatures([...additionalFeatures, ""]);
  const removeFeature = (idx: number) =>
    setAdditionalFeatures(additionalFeatures.filter((_, i) => i !== idx));
  const updateFeature = (idx: number, val: string) => {
    const next = [...additionalFeatures];
    next[idx] = val;
    setAdditionalFeatures(next);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Nama Paket <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="name"
            defaultValue={initialValues?.name || ""}
            required
            placeholder="Misal: Enterprise"
            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition text-slate-900 dark:text-white text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Harga (Rp) / Bulan <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            name="price"
            defaultValue={initialValues?.price ?? ""}
            required
            min={0}
            step={1000}
            placeholder="169000"
            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition text-slate-900 dark:text-white text-sm"
          />
        </div>
      </div>

      {/* Batasan Kuota Resource */}
      <div className="border-t border-slate-100 dark:border-slate-800/60 pt-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
          Batasan Kuota Maksimal
        </h3>
        <p className="text-xs text-slate-500 mb-3">
          Isi batas angka positif atau centang <strong>Unlimited</strong> untuk kapasitas tanpa batas.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <QuotaNumberOrUnlimited
            label="Maks. Siswa"
            name="max_students"
            unlimitedName="max_students_unlimited"
            defaultValue={initialValues?.max_students}
            defaultUnlimited={!isCreate && initialValues?.max_students === null}
            placeholder="Contoh: 75"
          />
          <QuotaNumberOrUnlimited
            label="Maks. Staff/Tutor"
            name="max_staff"
            unlimitedName="max_staff_unlimited"
            defaultValue={initialValues?.max_staff}
            defaultUnlimited={!isCreate && initialValues?.max_staff === null}
            placeholder="Contoh: 5"
          />
          <QuotaNumberOrUnlimited
            label="Maks. Ruangan"
            name="max_rooms"
            unlimitedName="max_rooms_unlimited"
            defaultValue={initialValues?.max_rooms}
            defaultUnlimited={!isCreate && initialValues?.max_rooms === null}
            placeholder="Contoh: 4"
          />
        </div>
      </div>

      {/* Fitur & Feature Gating */}
      <div className="border-t border-slate-100 dark:border-slate-800/60 pt-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
          Fitur Paket (Feature Gating)
        </h3>
        <p className="text-xs text-slate-500 mb-3">
          Perubahan di sini langsung mengontrol akses fitur di dashboard bimbel dan tabel landing page.
        </p>

        <div className="space-y-2.5">
          <FeatureCheckboxCard
            name="allows_erapor"
            title="E-Rapor & Evaluasi Siswa"
            description="Laporan perkembangan nilai, asesmen tugas/ujian, dan rapor siswa"
            defaultChecked={isCreate ? true : !!initialValues?.allows_erapor}
          />

          <FeatureCheckboxCard
            name="allows_quizzes"
            title="Kuis & Latihan Soal Online"
            description="Pembuatan kuis pilihan ganda interaktif dan sinkronisasi nilai otomatis ke E-Rapor"
            defaultChecked={!!initialValues?.allows_quizzes}
          />

          <ConditionalQuotaFeatureCard
            checkboxName="allows_ai_quiz"
            title="AI Generator Soal Kuis"
            description="Buat butir soal pilihan ganda otomatis dengan AI (potongan 10 Credit per 1x generate)"
            defaultEnabled={!!initialValues?.allows_ai_quiz}
            quotaName="max_ai_quiz_credits"
            unlimitedName="max_ai_quiz_credits_unlimited"
            quotaLabel="Maks. Credit AI / Bulan"
            defaultQuota={initialValues?.max_ai_quiz_credits}
            defaultUnlimited={!isCreate && initialValues?.max_ai_quiz_credits === null}
            placeholder="Contoh: 1000"
          />

          <ConditionalQuotaFeatureCard
            checkboxName="allows_learning_materials"
            title="Materi Pembelajaran Digital"
            description="Repositori modul pembelajaran dan materi video/dokumen siswa"
            defaultEnabled={isCreate ? true : initialValues?.allows_learning_materials !== false}
            quotaName="max_learning_materials"
            unlimitedName="max_learning_materials_unlimited"
            quotaLabel="Maks. Modul Materi"
            defaultQuota={initialValues?.max_learning_materials}
            defaultUnlimited={!isCreate && initialValues?.max_learning_materials === null}
            placeholder="Contoh: 25"
          />

          <FeatureCheckboxCard
            name="allows_qr_attendance"
            title="Absensi QR Code Dinamis"
            description="Presensi kelas otomatis lewat layar QR dinamis yang dipindai siswa"
            defaultChecked={!!initialValues?.allows_qr_attendance}
          />

          <FeatureCheckboxCard
            name="allows_automated_email"
            title="Email & Pengingat Otomatis (Custom SMTP)"
            description="Pengiriman invoice, kwitansi digital, dan pengingat jatuh tempo via SMTP bimbel"
            defaultChecked={!!initialValues?.allows_automated_email}
          />

          <FeatureCheckboxCard
            name="allows_broadcast_email"
            title="Broadcast Pengumuman Massal via Email"
            description="Kirim pengumuman serentak ke seluruh email siswa aktif dari menu Pengaturan Email"
            defaultChecked={!!initialValues?.allows_broadcast_email}
          />

          <ConditionalQuotaFeatureCard
            checkboxName="allows_installment"
            title="Sistem Tagihan Cicilan (Termin)"
            description="Pecah tagihan SPP siswa ke dalam beberapa termin pembayaran"
            defaultEnabled={!!initialValues?.allows_installment}
            quotaName="max_installment_terms"
            unlimitedName="max_installment_terms_unlimited"
            quotaLabel="Maks. Termin per Tagihan"
            defaultQuota={initialValues?.max_installment_terms}
            defaultUnlimited={!isCreate && initialValues?.max_installment_terms === null}
            placeholder="Contoh: 3"
          />

          <FeatureCheckboxCard
            name="allows_audit_trail"
            title="Audit Trail Keamanan"
            description="Catatan riwayat aktivitas admin & staf untuk keamanan serta anti-fraud"
            defaultChecked={!!initialValues?.allows_audit_trail}
          />
        </div>
      </div>

      {/* Visibilitas Paket (Publik vs Privat / Custom) */}
      <div className="pt-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-2">
          Visibilitas Paket
        </label>
        <FeatureCheckboxCard
          name="is_public"
          title="Tampilkan di Halaman Publik (Landing Page)"
          description="Nonaktifkan jika paket ini adalah Paket Privat / Custom khusus untuk bimbel tertentu (tetap dapat dipilih manual oleh Superadmin)"
          defaultChecked={initialValues ? initialValues.is_public !== false : true}
        />
      </div>

      {/* Pengaturan Diskon */}
      <div className="border-t border-slate-100 dark:border-slate-800/60 pt-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
          Pengaturan Diskon (%)
        </h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Diskon 6 Bulan (Semester)
            </label>
            <input
              type="number"
              name="discount_6_months"
              min={0}
              max={100}
              defaultValue={initialValues?.discount_6_months ?? 10}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition text-slate-900 dark:text-white text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Diskon 12 Bulan (Tahunan)
            </label>
            <input
              type="number"
              name="discount_12_months"
              min={0}
              max={100}
              defaultValue={initialValues?.discount_12_months ?? 20}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition text-slate-900 dark:text-white text-sm"
            />
          </div>
        </div>
      </div>

      {/* Fitur Tambahan Dinamis */}
      <div className="border-t border-slate-100 dark:border-slate-800/60 pt-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Catatan / Fitur Tambahan Tampilan
            </h3>
            <p className="text-xs text-slate-500">
              Opsional — poin tambahan untuk ditampilkan di kartu paket publik.
            </p>
          </div>
          <button
            type="button"
            onClick={addFeature}
            className="text-xs font-semibold text-blue-600 flex items-center hover:text-blue-700 shrink-0"
          >
            <Plus size={14} className="mr-1" /> Tambah Poin
          </button>
        </div>
        <div className="space-y-2">
          {additionalFeatures.length === 0 && (
            <p className="text-xs text-slate-400 italic">Belum ada poin tambahan.</p>
          )}
          {additionalFeatures.map((feat, idx) => (
            <div key={idx} className="flex gap-2">
              <input
                type="text"
                name="additional_features[]"
                value={feat}
                onChange={(e) => updateFeature(idx, e.target.value)}
                placeholder="Misal: Priority Support"
                className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => removeFeature(idx)}
                className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
