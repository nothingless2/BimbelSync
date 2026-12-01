"use client";

import { useState } from "react";
import { Plus, X, AlertCircle, Loader2, Save } from "lucide-react";
import { createPlanAction } from "@/app/superadmin/(dashboard)/actions";
import { PlanFormFields } from "./plan-form-fields";

export function AddPlanModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);
    const formData = new FormData(e.currentTarget);
    const result = await createPlanAction(formData);
    if (result?.error) {
      setErrorMsg(result.error);
    } else {
      setIsOpen(false);
      (e.target as HTMLFormElement).reset();
    }
    setIsLoading(false);
  };

  return (
    <>
      <button onClick={() => setIsOpen(true)} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-medium shadow-sm transition-colors text-sm">
        <Plus size={16} /> Tambah Paket
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="flex justify-between items-center p-6 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Tambah Paket Berlangganan</h2>
                <p className="text-xs text-slate-500">Atur harga, kuota maksimal, dan fitur yang aktif untuk paket ini.</p>
              </div>
              <button onClick={() => setIsOpen(false)} className="text-slate-400 hover:text-slate-600 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col max-h-[78vh]">
              <div className="p-6 overflow-y-auto space-y-4">
                {errorMsg && (
                  <div className="bg-red-50 text-red-600 p-3 rounded-xl flex gap-2 items-start text-sm border border-red-200">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" /><p>{errorMsg}</p>
                  </div>
                )}

                <PlanFormFields isCreate={true} />
              </div>

              <div className="p-5 flex gap-3 justify-end border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900">
                <button type="button" onClick={() => setIsOpen(false)} className="px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors">
                  Batal
                </button>
                <button type="submit" disabled={isLoading} className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors disabled:opacity-50 inline-flex items-center gap-2">
                  {isLoading ? <><Loader2 size={16} className="animate-spin" /> Menyimpan...</> : <><Save size={16} /> Simpan Paket</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
