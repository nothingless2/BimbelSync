"use client";

import { useState, useEffect } from "react";
import {
  X,
  Sparkles,
  Loader2,
  Check,
  Lock,
  ArrowRight,
  RotateCcw,
  AlertCircle,
  CheckSquare,
  Square,
} from "lucide-react";
import { toast } from "@/components/ui/sonner";
import { CustomSelect } from "@/components/ui/custom-select";
import { FeatureLockBanner } from "@/components/feature-lock-banner";
import { MathText } from "@/components/math-text";
import {
  generateAiQuizQuestionsAction,
  bulkAddQuestionsAction,
} from "@/app/[tenantSlug]/dashboard/quizzes/[quizId]/actions";
import type { AiQuizCreditStatus } from "@/lib/subscription";
import type { GeneratedQuizQuestion } from "@/lib/ai-quiz";

interface AiQuizGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  quizId: string;
  quizTitle: string;
  programName: string;
  tenantSlug: string;
  initialCreditStatus: AiQuizCreditStatus;
  onCreditStatusChange?: (status: AiQuizCreditStatus) => void;
}

const GRADE_OPTIONS = ["SD", "SMP", "SMA / SMK", "UTBK / SNBT", "Umum"];
const DIFFICULTY_OPTIONS = ["Mudah", "Sedang", "Sulit / HOTS"];
const COUNT_OPTIONS = [3, 5, 10, 15];

export function AiQuizGeneratorModal({
  isOpen,
  onClose,
  quizId,
  quizTitle,
  programName,
  tenantSlug,
  initialCreditStatus,
  onCreditStatusChange,
}: AiQuizGeneratorModalProps) {
  const [creditStatus, setCreditStatus] = useState<AiQuizCreditStatus>(initialCreditStatus);
  const [topic, setTopic] = useState("");
  const [gradeLevel, setGradeLevel] = useState("SMA / SMK");
  const [difficulty, setDifficulty] = useState("Sedang");
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [pointsPerQuestion, setPointsPerQuestion] = useState<number>(10);
  const [referenceNotes, setReferenceNotes] = useState("");

  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState<GeneratedQuizQuestion[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    setCreditStatus(initialCreditStatus);
  }, [initialCreditStatus]);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg("");
      if (!topic) {
        setTopic(quizTitle);
      }
    }
  }, [isOpen, quizTitle]);

  if (!isOpen) return null;

  const costPerGenerate = creditStatus.costPerGenerate || 10;
  const creditLabel = creditStatus.isUnlimited
    ? "Unlimited Credit AI"
    : creditStatus.isTrial
    ? `Trial: ${(creditStatus.remaining ?? 0).toLocaleString("id-ID")} / ${(creditStatus.limit ?? 0).toLocaleString("id-ID")} Credit`
    : `Sisa ${(creditStatus.remaining ?? 0).toLocaleString("id-ID")} / ${(creditStatus.limit ?? 0).toLocaleString("id-ID")} Credit Bulan Ini`;

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!topic.trim()) {
      setErrorMsg("Topik materi wajib diisi.");
      return;
    }

    setIsGenerating(true);
    setErrorMsg("");

    const res = await generateAiQuizQuestionsAction({
      quizId,
      topic: topic.trim(),
      gradeLevel,
      difficulty,
      questionCount,
      referenceNotes: referenceNotes.trim() || undefined,
      tenantSlug,
    });

    setIsGenerating(false);

    if (res.error) {
      setErrorMsg(res.error);
      toast.error(res.error);
      return;
    }

    if (res.questions) {
      setGeneratedQuestions(res.questions);
      setSelectedIndices(res.questions.map((_, i) => i));
      if (res.creditStatus) {
        setCreditStatus(res.creditStatus);
        onCreditStatusChange?.(res.creditStatus);
      }
      toast.success(`Berhasil membuat ${res.questions.length} draf soal dengan AI!`);
    }
  };

  const toggleSelect = (idx: number) => {
    setSelectedIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const handleSaveSelected = async () => {
    const picked = generatedQuestions.filter((_, i) => selectedIndices.includes(i));
    if (picked.length === 0) {
      toast.error("Pilih minimal 1 soal untuk disimpan.");
      return;
    }

    setIsSaving(true);
    const res = await bulkAddQuestionsAction({
      quizId,
      questions: picked,
      pointsPerQuestion,
      tenantSlug,
    });
    setIsSaving(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(`${res.addedCount || picked.length} butir soal berhasil ditambahkan ke kuis!`);
    setGeneratedQuestions([]);
    setSelectedIndices([]);
    onClose();
  };

  const handleResetDraft = () => {
    setGeneratedQuestions([]);
    setSelectedIndices([]);
    setErrorMsg("");
  };

  const targetUpgradePlan = creditStatus.requiredPlan || creditStatus.planName || "Pro";
  const waUrl = `https://wa.me/6285173392350?text=${encodeURIComponent(
    `Halo tim BimbelSync, saya ingin upgrade ke paket ${targetUpgradePlan.toLowerCase()} untuk menggunakan AI Generator Soal Kuis (Akademi: ${tenantSlug}).`
  )}`;

  if (!creditStatus.allowed && generatedQuestions.length === 0) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden relative animate-in zoom-in-95 duration-200">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="absolute top-4 right-4 z-20 p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X size={18} />
          </button>

          {creditStatus.requiredPlan ? (
            <FeatureLockBanner
              embedded
              title="AI Generator Soal Kuis"
              description={
                creditStatus.reason ||
                `Fitur AI Generator Soal Kuis tidak aktif pada paket Anda saat ini (${creditStatus.planName}). Silakan upgrade ke paket ${creditStatus.requiredPlan}.`
              }
              requiredPlan={creditStatus.requiredPlan}
              tenantSlug={tenantSlug}
              currentPlanName={creditStatus.planName}
            />
          ) : (
            <div className="w-full text-center p-8 relative overflow-hidden">
              <div className="absolute top-0 right-1/2 translate-x-1/2 -mt-16 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

              <div className="w-16 h-16 bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-xs">
                <Lock size={30} />
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50 mb-3">
                <Sparkles size={13} />
                {creditStatus.isTrial ? "Kuota Uji Coba Habis" : "Kuota Bulan Ini Habis"}
              </div>

              <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                Kuota Credit AI Generator Habis
              </h3>

              <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
                {creditStatus.reason ||
                  "Kuota credit AI Generator Anda telah habis untuk periode ini."}
              </p>

              <div className="space-y-2.5">
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl text-sm font-bold transition shadow-md shadow-blue-600/20 cursor-pointer"
                >
                  <span>
                    {creditStatus.isTrial
                      ? `Aktivasi Paket ${targetUpgradePlan}`
                      : "Hubungi Tim BimbelSync"}
                  </span>
                  <ArrowRight size={16} />
                </a>

                <p className="text-xs text-slate-400 dark:text-slate-500">
                  Paket Anda saat ini: <span className="font-semibold">{creditStatus.planName}</span>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-3xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[88vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 border border-blue-100 dark:border-blue-800/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Sparkles size={20} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  AI Generator Soal Kuis
                </h2>
                {creditStatus.allowed && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50">
                    {creditLabel}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Buat soal pilihan ganda beserta kunci jawaban &amp; pembahasan otomatis dengan AI.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {generatedQuestions.length === 0 ? (
            <form id="ai-quiz-form" onSubmit={handleGenerate} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 text-xs sm:text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Topik / Bab Materi <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  required
                  placeholder={`Contoh: Persamaan Kuadrat & Grafik Fungsi (${programName})`}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Jenjang / Target
                  </label>
                  <CustomSelect
                    value={gradeLevel}
                    onChange={(val) => setGradeLevel(val)}
                    options={GRADE_OPTIONS.map((g) => ({ value: g, label: g }))}
                    placement="bottom"
                    className="text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Tingkat Kesulitan
                  </label>
                  <CustomSelect
                    value={difficulty}
                    onChange={(val) => setDifficulty(val)}
                    options={DIFFICULTY_OPTIONS.map((d) => ({ value: d, label: d }))}
                    placement="bottom"
                    className="text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Jumlah Soal
                  </label>
                  <CustomSelect
                    value={String(questionCount)}
                    onChange={(val) => setQuestionCount(Number(val))}
                    options={COUNT_OPTIONS.map((c) => ({
                      value: String(c),
                      label: `${c} Butir Soal`,
                    }))}
                    placement="bottom"
                    className="text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Poin per Soal
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={pointsPerQuestion}
                    onChange={(e) => setPointsPerQuestion(Math.max(1, Number(e.target.value) || 10))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Kisi-Kisi / Materi Referensi (Opsional)
                </label>
                <textarea
                  rows={4}
                  value={referenceNotes}
                  onChange={(e) => setReferenceNotes(e.target.value)}
                  placeholder="Tempel ringkasan materi, teks bacaan, atau fokus indikator yang ingin diuji agar soal lebih sesuai target belajar..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-y"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40 text-xs text-blue-800 dark:text-blue-200">
                <strong>Catatan Credit:</strong> Setiap 1 kali generate soal akan menggunakan <strong>{costPerGenerate} Credit AI</strong> dan langsung menghasilkan hingga 15 draf soal untuk Anda pilih sebelum disimpan ke kuis.
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Pratinjau Draf Soal AI ({selectedIndices.length}/{generatedQuestions.length} dipilih)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Centang soal yang ingin langsung dimasukkan ke kuis ini.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIndices(
                        selectedIndices.length === generatedQuestions.length
                          ? []
                          : generatedQuestions.map((_, i) => i)
                      )
                    }
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline px-2 py-1"
                  >
                    {selectedIndices.length === generatedQuestions.length
                      ? "Batal Pilih Semua"
                      : "Pilih Semua"}
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDraft}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-3 py-1.5 rounded-lg transition"
                  >
                    <RotateCcw size={13} />
                    Ubah Parameter
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {generatedQuestions.map((q, idx) => {
                  const isSelected = selectedIndices.includes(idx);
                  return (
                    <div
                      key={idx}
                      onClick={() => toggleSelect(idx)}
                      className={`p-4 rounded-xl border transition cursor-pointer space-y-2.5 ${
                        isSelected
                          ? "border-blue-500 bg-blue-50/30 dark:bg-blue-950/10"
                          : "border-slate-200 dark:border-slate-800 opacity-60"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="mt-0.5 text-blue-600 dark:text-blue-400 shrink-0">
                          {isSelected ? <CheckSquare size={18} /> : <Square size={18} className="text-slate-400" />}
                        </div>
                        <div className="flex-1 space-y-2">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">
                            <span className="mr-1.5 text-blue-600">{idx + 1}.</span>
                            <MathText text={q.questionText} />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {q.options.map((opt, optIdx) => {
                              const isCorrect = q.correctAnswerIndex === optIdx;
                              const letter = String.fromCharCode(65 + optIdx);
                              return (
                                <div
                                  key={optIdx}
                                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${
                                    isCorrect
                                      ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 font-semibold"
                                      : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                                  }`}
                                >
                                  <span className="font-bold">{letter}.</span>
                                  <span className="flex-1">
                                    <MathText text={opt} />
                                  </span>
                                  {isCorrect && <Check size={13} className="text-emerald-600 shrink-0" />}
                                </div>
                              );
                            })}
                          </div>
                          {q.explanation && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg">
                              <strong>Pembahasan:</strong> <MathText text={q.explanation} />
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        {(creditStatus.allowed || generatedQuestions.length > 0) && (
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isGenerating || isSaving}
              className="px-4 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-xl transition disabled:opacity-50"
            >
              Tutup
            </button>

            {generatedQuestions.length === 0 ? (
              <button
                type="submit"
                form="ai-quiz-form"
                disabled={isGenerating || !topic.trim()}
                className="px-5 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition flex items-center gap-2 shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Menyusun Soal dengan AI...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />
                    <span>Generate Soal ({costPerGenerate} Credit)</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSaveSelected}
                disabled={isSaving || selectedIndices.length === 0}
                className="px-5 py-2.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition flex items-center gap-2 shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSaving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Menyimpan Soal...</span>
                  </>
                ) : (
                  <>
                    <Check size={16} />
                    <span>Simpan {selectedIndices.length} Soal ke Kuis</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
