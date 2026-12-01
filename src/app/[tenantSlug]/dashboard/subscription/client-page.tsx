"use client";

import { useState } from "react";
import { CreditCard, CheckCircle2, Clock, AlertTriangle, ShieldCheck, Download, Eye, Upload, ArrowRight } from "lucide-react";
import { UploadProofModal } from "@/components/modals/upload-proof-modal";
import { ViewProofModal } from "@/components/modals/view-proof-modal";

interface InvoiceItem {
  id: string;
  amount: number;
  billing_period: string;
  due_date: string;
  payment_status: string;
  paid_at: string | null;
  proof_of_payment_url: string | null;
}

interface Props {
  academy: {
    id: string;
    name: string;
    subscription_status: string;
    subscription_due_date: string | null;
    plan: {
      name: string;
      price: number;
    };
    invoices: InvoiceItem[];
  };
  tenantSlug: string;
}

export default function SubscriptionClientPage({ academy, tenantSlug }: Props) {
  const [selectedProofInvoice, setSelectedProofInvoice] = useState<InvoiceItem | null>(null);
  const [reuploadInvoiceId, setReuploadInvoiceId] = useState<string | null>(null);

  const IDR = (amount: number) =>
    new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(amount);

  const getStatusDisplay = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return { label: "Aktif", class: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400", icon: <CheckCircle2 size={16} /> };
      case "TRIAL":
        return { label: "Masa Coba", class: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400", icon: <Clock size={16} /> };
      default:
        return { label: "Ditangguhkan", class: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400", icon: <AlertTriangle size={16} /> };
    }
  };

  const getInvoiceStatus = (status: string, proofUrl: string | null) => {
    if (proofUrl && status !== "PAID") {
      return { label: "Menunggu Verifikasi", class: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" };
    }
    switch (status) {
      case "PAID":
        return { label: "Lunas", class: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" };
      case "UNPAID":
        return { label: "Belum Bayar", class: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" };
      case "OVERDUE":
        return { label: "Terlambat", class: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" };
      case "VOID":
        return { label: "Dibatalkan", class: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400" };
      default:
        return { label: status, class: "bg-slate-100 text-slate-700" };
    }
  };

  const currentStatus = getStatusDisplay(academy.subscription_status);

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Langganan Sistem</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">Kelola status dan riwayat tagihan langganan BimbelSync Anda.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Status Card */}
        <div className="col-span-1 lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between">
          <div>
            {/* Header: Info Paket & Tombol Aksi */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-800/40 flex items-center justify-center shrink-0">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Paket Langganan
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    {academy.plan.name}
                  </h3>
                </div>
              </div>

              {academy.plan.name.trim().toLowerCase() !== "pro" && (() => {
                const currentLower = academy.plan.name.trim().toLowerCase();
                const nextPlan =
                  currentLower === "lite" ? "Starter" : currentLower === "starter" ? "Growth" : "Pro";
                return (
                  <a
                    href={`https://wa.me/6285173392350?text=${encodeURIComponent(`Halo tim BimbelSync, saya ingin upgrade ke paket ${nextPlan.toLowerCase()}` + (tenantSlug ? ` (Akademi: ${tenantSlug})` : ""))}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl text-xs font-semibold transition-colors shadow-sm cursor-pointer w-fit"
                  >
                    <span>Upgrade ke Paket {nextPlan}</span>
                    <ArrowRight size={14} />
                  </a>
                );
              })()}
            </div>

            {/* Metadata: Status & Masa Berlaku */}
            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1.5">
                  Status Akses
                </span>
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${academy.subscription_status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                  <span className={`text-sm font-semibold ${academy.subscription_status === 'ACTIVE' ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                    {currentStatus.label}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1.5">
                  Berlaku Hingga
                </span>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {academy.subscription_due_date
                    ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date(academy.subscription_due_date))
                    : "Selamanya"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Action Card */}
        <div className="col-span-1 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl p-6 text-white shadow-xl shadow-blue-900/20 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10">
            <CreditCard size={100} />
          </div>
          <div className="relative z-10 space-y-2">
            <h3 className="text-lg font-bold">Butuh Bantuan?</h3>
            <p className="text-blue-100 text-sm">Untuk mengubah paket, perpanjangan massal, atau pertanyaan tagihan, hubungi tim dukungan BimbelSync.</p>
          </div>
          <a 
            href={`https://wa.me/6285173392350?text=${encodeURIComponent(`Halo tim BimbelSync, saya butuh bantuan seputar langganan atau ingin upgrade paket untuk bimbel kami (${academy.name || tenantSlug}).`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="relative z-10 mt-6 inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 bg-white text-blue-700 hover:bg-blue-50 rounded-xl font-bold text-sm transition shadow-sm cursor-pointer"
          >
            Hubungi Support
          </a>
        </div>
      </div>

      {/* Invoice History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Riwayat Tagihan</h2>
        </div>

        {academy.invoices.length === 0 ? (
          <div className="p-8 text-center text-slate-500">
            <CreditCard size={40} className="mx-auto mb-3 opacity-20" />
            <p>Belum ada riwayat tagihan sistem.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase bg-slate-50 dark:bg-slate-800/50 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-4 font-semibold">ID Tagihan</th>
                  <th className="px-6 py-4 font-semibold">Periode</th>
                  <th className="px-6 py-4 font-semibold">Jatuh Tempo</th>
                  <th className="px-6 py-4 font-semibold">Nominal</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                  <th className="px-6 py-4 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {academy.invoices.map((invoice) => {
                  const status = getInvoiceStatus(invoice.payment_status, invoice.proof_of_payment_url);
                  return (
                    <tr key={invoice.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="px-6 py-4">
                        <span className="font-mono text-xs text-slate-500">
                          INV-{invoice.id.split("-")[0].toUpperCase()}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-900 dark:text-slate-200">
                        {new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(new Date(invoice.billing_period))}
                      </td>
                      <td className="px-6 py-4 text-slate-600 dark:text-slate-400">
                        {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(invoice.due_date))}
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-900 dark:text-white">
                        {IDR(invoice.amount)}
                      </td>
                      <td className="px-6 py-4">
                        <div className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${status.class}`}>
                          {status.label}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {invoice.proof_of_payment_url ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => setSelectedProofInvoice(invoice)}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 dark:text-blue-300 rounded-lg text-xs font-semibold transition-colors"
                                title="Lihat Bukti Pembayaran"
                              >
                                <Eye size={14} />
                                <span>Lihat Bukti</span>
                              </button>

                              {invoice.payment_status !== "PAID" && (
                                <button
                                  onClick={() => setReuploadInvoiceId(invoice.id)}
                                  className="p-1.5 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                  title="Unggah Ulang Bukti"
                                >
                                  <Upload size={14} />
                                </button>
                              )}
                            </div>
                          ) : (
                            (invoice.payment_status === "UNPAID" || invoice.payment_status === "OVERDUE") && (
                              <UploadProofModal tenantSlug={tenantSlug} invoiceId={invoice.id} />
                            )
                          )}

                          <button className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors p-1.5" title="Unduh PDF">
                            <Download size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Lihat Bukti Pembayaran */}
      {selectedProofInvoice && (
        <ViewProofModal
          isOpen={!!selectedProofInvoice}
          onClose={() => setSelectedProofInvoice(null)}
          imageUrl={selectedProofInvoice.proof_of_payment_url}
          invoiceTitle={`INV-${selectedProofInvoice.id.split("-")[0].toUpperCase()}`}
          invoicePeriod={new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(new Date(selectedProofInvoice.billing_period))}
          invoiceAmount={IDR(selectedProofInvoice.amount)}
          isPaid={selectedProofInvoice.payment_status === "PAID"}
          onReupload={() => setReuploadInvoiceId(selectedProofInvoice.id)}
        />
      )}

      {/* Modal Unggah Ulang Bukti Pembayaran */}
      {reuploadInvoiceId && (
        <UploadProofModal
          tenantSlug={tenantSlug}
          invoiceId={reuploadInvoiceId}
          isOpenControlled={!!reuploadInvoiceId}
          onOpenChange={(open) => !open && setReuploadInvoiceId(null)}
          onSuccess={() => {
            setReuploadInvoiceId(null);
            setSelectedProofInvoice(null);
          }}
        />
      )}
    </div>
  );
}
