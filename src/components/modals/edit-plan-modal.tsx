"use client";

import { useState } from "react";
import { X, Save, Loader2 } from "lucide-react";
import { updatePlanAction } from "@/app/superadmin/(dashboard)/actions";
import { PlanFormFields } from "./plan-form-fields";

interface EditPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  plan: any;
}

export function EditPlanModal({ isOpen, onClose, plan }: EditPlanModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen || !plan) return null;

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError("");
    
    formData.append("id", plan.id);

    const res = await updatePlanAction(formData);
    
    if (res.error) {
      setError(res.error);
      setLoading(false);
    } else {
      setLoading(false);
      onClose();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in zoom-in-95 duration-200">
        
        <div className="flex justify-between items-center p-6 border-b border-slate-100 dark:border-slate-800/60">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Edit Paket: {plan.name}</h2>
            <p className="text-xs text-slate-500">Sesuaikan harga, batasan kuota, dan feature gating paket secara langsung.</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition">
            <X size={20} />
          </button>
        </div>

        <form action={handleSubmit} className="flex flex-col max-h-[78vh]">
          <div className="p-6 overflow-y-auto">
            {error && (
              <div className="mb-6 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 text-sm text-red-600 dark:text-red-400 font-medium">
                {error}
              </div>
            )}

            <PlanFormFields key={plan.id} initialValues={plan} isCreate={false} />
          </div>

          <div className="p-5 flex gap-3 border-t border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900">
            <button 
              type="button" 
              onClick={onClose}
              className="flex-1 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              Batal
            </button>
            <button 
              type="submit" 
              disabled={loading}
              className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 focus:ring-4 focus:ring-blue-500/20 transition flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {loading ? <><Loader2 size={18} className="mr-2 animate-spin"/> Menyimpan...</> : <><Save size={18} className="mr-2"/> Simpan Perubahan</>}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
