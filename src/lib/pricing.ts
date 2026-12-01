export interface PlanWithDiscounts {
  id?: string;
  name: string;
  price: number;
  discount_6_months?: number | null;
  discount_12_months?: number | null;
}

export interface PlanPriceCalculation {
  amount: number;
  originalAmount: number;
  discountPercent: number;
  savings: number;
  label: string;
  badge: string | null;
}

/**
 * Menghitung harga paket berlangganan platform BimbelSync berdasarkan durasi bulan
 * dengan diskon persentase dinamis sesuai data plan (Bulanan, Semester, Tahunan).
 */
export function calculatePlanPrice(
  plan: PlanWithDiscounts,
  durationMonths: number
): PlanPriceCalculation {
  const price = plan.price || 0;
  const originalAmount = price * durationMonths;

  if (durationMonths === 6) {
    const discountPercent = plan.discount_6_months ?? 10;
    const rawSemesterPrice = price * 6 * (1 - discountPercent / 100);
    const amount = Math.floor(rawSemesterPrice / 1000) * 1000;
    const savings = originalAmount - amount;
    return {
      amount,
      originalAmount,
      discountPercent,
      savings,
      label: "Semester (6 Bulan)",
      badge: `HEMAT ${discountPercent}%`,
    };
  }

  if (durationMonths === 12) {
    const discountPercent = plan.discount_12_months ?? 17;
    const rawYearlyPrice = price * 12 * (1 - discountPercent / 100);
    const amount = Math.round(rawYearlyPrice / 1000) * 1000;
    const savings = originalAmount - amount;
    return {
      amount,
      originalAmount,
      discountPercent,
      savings,
      label: "Tahunan (1 Tahun)",
      badge: `HEMAT ${discountPercent}%`,
    };
  }

  return {
    amount: originalAmount,
    originalAmount,
    discountPercent: 0,
    savings: 0,
    label: durationMonths === 1 ? "Bulanan (1 Bulan)" : `${durationMonths} Bulan`,
    badge: null,
  };
}

export interface InvoiceForMRR {
  amount: number;
  duration_months?: number | null;
  payment_status: string;
  billing_period: Date | string;
  paid_at?: Date | string | null;
  due_date?: Date | string;
}

/**
 * Mengonversi total nominal invoice menjadi nilai berulang bulanan (MRR)
 * dengan membagi nominal terhadap durasi bulan langganan.
 */
export function getInvoiceMonthlyAmount(
  invoice: Pick<InvoiceForMRR, "amount" | "duration_months">
): number {
  const duration = Math.max(1, invoice.duration_months || 1);
  return Math.round(invoice.amount / duration);
}

/**
 * Menghitung proyeksi MRR bulanan untuk satu akademi berdasarkan invoice yang
 * benar-benar dibeli (prioritas: invoice PAID terbaru -> invoice non-VOID terbaru -> tarif plan saat ini).
 */
export function calculateEffectiveAcademyMRR(
  fallbackPlanPrice: number,
  invoices: InvoiceForMRR[]
): number {
  const validInvoices = invoices.filter((inv) => inv.payment_status !== "VOID");
  if (validInvoices.length === 0) {
    return fallbackPlanPrice || 0;
  }

  const sortLatest = (a: InvoiceForMRR, b: InvoiceForMRR) => {
    const periodDiff = new Date(b.billing_period).getTime() - new Date(a.billing_period).getTime();
    if (periodDiff !== 0) return periodDiff;
    const paidA = a.paid_at ? new Date(a.paid_at).getTime() : 0;
    const paidB = b.paid_at ? new Date(b.paid_at).getTime() : 0;
    return paidB - paidA;
  };

  const paidInvoices = validInvoices.filter((inv) => inv.payment_status === "PAID").sort(sortLatest);
  if (paidInvoices.length > 0) {
    return getInvoiceMonthlyAmount(paidInvoices[0]);
  }

  const pendingInvoices = [...validInvoices].sort(sortLatest);
  return getInvoiceMonthlyAmount(pendingInvoices[0]);
}
