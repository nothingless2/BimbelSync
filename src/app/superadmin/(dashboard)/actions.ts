"use server";

import prisma from "@/lib/prisma";
import { validatePassword } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import bcrypt from "bcrypt";
import { requireSuperadminSession } from "@/lib/session";
import { changeAcademyPlan } from "@/lib/subscription";

import { parseNullableQuotaLimit, parsePlanPrice } from "@/lib/plan-validation";
import { calculatePlanPrice } from "@/lib/pricing";
import { cascadeDeleteAcademy } from "@/lib/user-cleanup";

// ==================== PLAN (PAKET BERLANGGANAN) ====================

function parsePlanFormData(formData: FormData) {
  const rawName = formData.get("name") as string;
  const name = rawName?.trim();
  if (!name) return { error: "Nama paket wajib diisi." } as const;

  const priceResult = parsePlanPrice(formData.get("price"));
  if (!priceResult.success) return { error: priceResult.error } as const;

  const studentsResult = parseNullableQuotaLimit(
    formData.get("max_students"),
    formData.get("max_students_unlimited") === "on",
    "Batas siswa"
  );
  if (!studentsResult.success) return { error: studentsResult.error } as const;

  const staffResult = parseNullableQuotaLimit(
    formData.get("max_staff"),
    formData.get("max_staff_unlimited") === "on",
    "Batas staf"
  );
  if (!staffResult.success) return { error: staffResult.error } as const;

  const roomsResult = parseNullableQuotaLimit(
    formData.get("max_rooms"),
    formData.get("max_rooms_unlimited") === "on",
    "Batas ruangan"
  );
  if (!roomsResult.success) return { error: roomsResult.error } as const;

  const allowsInstallment = formData.get("allows_installment") === "on";
  const allowsAutomatedEmail = formData.get("allows_automated_email") === "on";
  const allowsBroadcastEmail = formData.get("allows_broadcast_email") === "on";
  const allowsQrAttendance = formData.get("allows_qr_attendance") === "on";
  const allowsErapor = formData.get("allows_erapor") === "on";
  const allowsQuizzes = formData.get("allows_quizzes") === "on";
  const allowsAiQuiz = formData.get("allows_ai_quiz") === "on";
  const allowsLearningMaterials = formData.get("allows_learning_materials") === "on";
  const allowsAuditTrail = formData.get("allows_audit_trail") === "on";

  let maxAiQuizCredits: number | null = null;
  if (allowsAiQuiz) {
    const aiCreditsResult = parseNullableQuotaLimit(
      formData.get("max_ai_quiz_credits"),
      formData.get("max_ai_quiz_credits_unlimited") === "on",
      "Batas credit AI kuis"
    );
    if (!aiCreditsResult.success) return { error: aiCreditsResult.error } as const;
    maxAiQuizCredits = aiCreditsResult.value;
  }

  let maxLearningMaterials: number | null = null;
  if (allowsLearningMaterials) {
    const materialsResult = parseNullableQuotaLimit(
      formData.get("max_learning_materials"),
      formData.get("max_learning_materials_unlimited") === "on",
      "Batas modul materi"
    );
    if (!materialsResult.success) return { error: materialsResult.error } as const;
    maxLearningMaterials = materialsResult.value;
  }

  let maxInstallmentTerms: number | null = null;
  if (allowsInstallment) {
    const termsResult = parseNullableQuotaLimit(
      formData.get("max_installment_terms"),
      formData.get("max_installment_terms_unlimited") === "on",
      "Batas termin cicilan"
    );
    if (!termsResult.success) return { error: termsResult.error } as const;
    maxInstallmentTerms = termsResult.value;
  }

  const discount6Months = parseInt((formData.get("discount_6_months") as string) || "10", 10);
  const discount12Months = parseInt((formData.get("discount_12_months") as string) || "20", 10);
  const isPublic = formData.get("is_public") === "on";

  const additionalFeatures = formData
    .getAll("additional_features[]")
    .map((f) => f.toString().trim())
    .filter((f) => f !== "");

  return {
    data: {
      name,
      price: priceResult.value,
      max_students: studentsResult.value,
      max_staff: staffResult.value,
      max_rooms: roomsResult.value,
      allows_installment: allowsInstallment,
      allows_automated_email: allowsAutomatedEmail,
      allows_broadcast_email: allowsBroadcastEmail,
      allows_qr_attendance: allowsQrAttendance,
      allows_erapor: allowsErapor,
      allows_quizzes: allowsQuizzes,
      allows_ai_quiz: allowsAiQuiz,
      allows_learning_materials: allowsLearningMaterials,
      allows_audit_trail: allowsAuditTrail,
      max_learning_materials: maxLearningMaterials,
      max_installment_terms: maxInstallmentTerms,
      max_ai_quiz_credits: maxAiQuizCredits,
      discount_6_months: isNaN(discount6Months) ? 10 : Math.max(0, Math.min(100, discount6Months)),
      discount_12_months: isNaN(discount12Months) ? 20 : Math.max(0, Math.min(100, discount12Months)),
      is_public: isPublic,
      additional_features: additionalFeatures,
    },
  } as const;
}

export async function createPlanAction(formData: FormData) {
  const auth = await requireSuperadminSession();
  if ('error' in auth) return { error: auth.error };

  const parsed = parsePlanFormData(formData);
  if ("error" in parsed) return { error: parsed.error };

  try {
    await prisma.plan.create({
      data: parsed.data,
    });
    revalidatePath("/superadmin/plans");
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    console.error(error);
    return { error: "Gagal membuat paket." };
  }
}

export async function updatePlanAction(formData: FormData) {
  const auth = await requireSuperadminSession();
  if ('error' in auth) return { error: auth.error };

  const id = formData.get("id") as string;
  if (!id) return { error: "ID paket wajib diisi." };

  const parsed = parsePlanFormData(formData);
  if ("error" in parsed) return { error: parsed.error };

  try {
    await prisma.plan.update({
      where: { id },
      data: parsed.data,
    });
    revalidatePath("/superadmin/plans");
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    console.error(error);
    return { error: "Gagal memperbarui paket." };
  }
}

export async function deletePlanAction(id: string) {
  const auth = await requireSuperadminSession();
  if ('error' in auth) return { error: auth.error };
  try {
    await prisma.plan.update({
      where: { id },
      data: { deleted_at: new Date(), is_active: false },
    });
    revalidatePath("/superadmin/plans");
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    console.error(error);
    return { error: "Gagal menghapus paket." };
  }
}

// ==================== ACADEMY (BIMBEL) ====================

export async function createAcademyAction(formData: FormData) {
  const auth = await requireSuperadminSession();
  if ('error' in auth) return { error: auth.error };
  const name = formData.get("name") as string;
  const pathUrl = formData.get("path_url") as string;
  const planId = formData.get("plan_id") as string;
  const adminEmail = formData.get("admin_email") as string;
  const adminPassword = formData.get("admin_password") as string;
  const status = (formData.get("status") as string || "TRIAL") as "TRIAL" | "ACTIVE" | "SUSPENDED";
  const dueDate = formData.get("subscription_due_date") as string | null;
  const durationMonths = parseInt(formData.get("duration_months") as string || "1", 10);
  const isPaid = formData.get("is_paid") === "true";

  if (!name || !pathUrl || !planId || !adminEmail || !adminPassword) return { error: "Semua field wajib diisi." };
  if (!/^[a-z0-9-]+$/.test(pathUrl)) return { error: "Slug hanya boleh berisi huruf kecil, angka, dan tanda (-) tanpa spasi." };

  let calculatedDueDate = dueDate ? new Date(dueDate) : null;

  if (!calculatedDueDate && status === "ACTIVE" && isPaid) {
    calculatedDueDate = new Date();
    calculatedDueDate.setMonth(calculatedDueDate.getMonth() + durationMonths);
  }

  try {
    const targetPlan = await prisma.plan.findUnique({ where: { id: planId } });
    if (!targetPlan || targetPlan.deleted_at !== null) {
      return { error: "Paket langganan yang dipilih tidak valid atau sudah tidak aktif." };
    }

    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    const academy = await prisma.academy.create({
      data: {
        plan_id: planId,
        name,
        path_url: pathUrl,
        subscription_status: status,
        subscription_due_date: calculatedDueDate,
        staff: { create: { email: adminEmail, password_hash: hashedPassword, role: "ADMIN" } },
      },
    });

    // Otomatisasi: Jika status langsung diset ACTIVE, buatkan Invoice bulan pertama
    if (status === "ACTIVE") {
      const today = new Date();
      // Jadikan tanggal awal bulan ini sebagai billing period
      const billingPeriod = new Date(today.getFullYear(), today.getMonth(), 1); 
      
      const pricing = calculatePlanPrice(targetPlan, durationMonths);

      await prisma.platformInvoice.create({
        data: {
          academy_id: academy.id,
          plan_id: targetPlan.id,
          amount: pricing.amount,
          billing_period: billingPeriod,
          due_date: calculatedDueDate || today,
          duration_months: durationMonths,
          payment_status: isPaid ? "PAID" : "UNPAID",
          paid_at: isPaid ? new Date() : null,
        }
      });
    }

    revalidatePath("/superadmin/academies");
    revalidatePath("/superadmin/dashboard");
    return { success: true, academyId: academy.id };
  } catch (error: any) {
    if (error?.code === "P2002") return { error: `Slug "${pathUrl}" sudah digunakan.` };
    return { error: "Terjadi kesalahan saat membuat akademi." };
  }
}

export async function updateAcademyAction(formData: FormData) {
  const auth = await requireSuperadminSession();
  if ('error' in auth) return { error: auth.error };
  const id = formData.get("id") as string;
  const name = formData.get("name") as string;
  const pathUrl = formData.get("path_url") as string;
  const planId = formData.get("plan_id") as string;
  let status = formData.get("status") as "TRIAL" | "ACTIVE" | "SUSPENDED" | "EXPIRED_TRIAL";
  const dueDate = formData.get("subscription_due_date") as string | null;

  if (!id || !name || !planId || !status || !pathUrl) return { error: "Semua field wajib diisi." };

  // Validasi URL (Hanya huruf, angka, dan strip)
  if (!/^[a-z0-9-]+$/.test(pathUrl)) {
    return { error: "Path URL hanya boleh berisi huruf kecil, angka, dan strip (-)." };
  }

  const parsedDueDate = dueDate ? new Date(dueDate) : null;
  if (parsedDueDate) {
    const today = new Date();
    today.setHours(0,0,0,0);
    parsedDueDate.setHours(0,0,0,0);
    // Auto suspend jika tanggal lewat
    if (parsedDueDate < today) {
      if (status === "TRIAL") {
        status = "EXPIRED_TRIAL";
      } else if (status === "ACTIVE") {
        status = "SUSPENDED";
      }
    }
  }

  try {
    const result = await changeAcademyPlan({
      academyId: id,
      targetPlanId: planId,
      name,
      pathUrl,
      subscriptionStatus: status,
      subscriptionDueDate: parsedDueDate,
      clearPendingPlan: true,
    });

    revalidatePath("/superadmin/academies");
    revalidatePath("/superadmin/dashboard");
    revalidatePath(`/superadmin/academies/${id}`);
    return { success: true, warning: result.warningMessage };
  } catch (error: any) {
    console.error(error);
    if (error?.code === "P2002") return { error: `Path URL "${pathUrl}" sudah digunakan oleh orang lain.` };
    return { error: error.message || "Gagal memperbarui akademi." };
  }
}

export async function deleteAcademyAction(id: string) {
  const auth = await requireSuperadminSession();
  if ('error' in auth) return { error: auth.error };
  try {
    const academy = await prisma.academy.findUnique({ where: { id } });
    if (!academy) return { error: "Akademi tidak ditemukan." };

    await prisma.academy.update({
      where: { id },
      data: { 
        deleted_at: new Date(),
        path_url: `${academy.path_url}-deleted-${Date.now()}`
      },
    });
    revalidatePath("/superadmin/academies");
    revalidatePath("/superadmin/dashboard");
    return { success: true };
  } catch (error) {
    console.error(error);
    return { error: "Gagal menghapus akademi." };
  }
}

export async function restoreAcademyAction(id: string) {
  const auth = await requireSuperadminSession();
  if ('error' in auth) return { error: auth.error };
  try {
    const academy = await prisma.academy.findUnique({ where: { id } });
    if (!academy) return { error: "Akademi tidak ditemukan." };
    if (!academy.deleted_at) return { error: "Akademi ini tidak berada di tempat sampah." };

    // Ekstrak original slug
    const originalSlug = academy.path_url.replace(/-deleted-\d+$/, "");
    
    // Cek apakah originalSlug sudah dipakai orang lain
    const existing = await prisma.academy.findUnique({
      where: { path_url: originalSlug }
    });

    let newSlug = originalSlug;
    if (existing && existing.id !== id) {
      newSlug = `${originalSlug}-recovered-${Math.floor(Math.random() * 10000)}`;
    }

    await prisma.academy.update({
      where: { id },
      data: { 
        deleted_at: null,
        path_url: newSlug
      },
    });
    revalidatePath("/superadmin/academies");
    revalidatePath("/superadmin/dashboard");
    return { success: true, restoredSlug: newSlug, collision: newSlug !== originalSlug };
  } catch (error) {
    console.error(error);
    return { error: "Gagal memulihkan akademi." };
  }
}

export async function hardDeleteAcademyAction(id: string) {
  const auth = await requireSuperadminSession();
  if ('error' in auth) return { error: auth.error };
  try {
    await cascadeDeleteAcademy(id);
    revalidatePath("/superadmin/academies");
    revalidatePath("/superadmin/dashboard");
    return { success: true };
  } catch (error: any) {
    console.error("Hard delete error:", error);
    return { error: "Gagal menghapus permanen akademi karena konfik relasi data." };
  }
}

// ==================== SYSTEM USERS (SUPERADMIN) ====================

export async function createSuperadminAction(formData: FormData) {
  const auth = await requireSuperadminSession();
  if ('error' in auth) return { error: auth.error };
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  if (!email || !password) return { error: "Email dan password wajib diisi." };

  const pwValidation = validatePassword(password);
  if (!pwValidation.isValid) return { error: pwValidation.errorMsg };

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    await prisma.superadmin.create({
      data: { email, password_hash: hashedPassword },
    });
    revalidatePath("/superadmin/users");
    return { success: true };
  } catch (error: any) {
    if (error?.code === "P2002") return { error: "Email ini sudah digunakan oleh akun Superadmin lain." };
    return { error: "Gagal membuat akun Superadmin." };
  }
}

export async function updateSuperadminAction(formData: FormData) {
  const auth = await requireSuperadminSession();
  if ('error' in auth) return { error: auth.error };
  const id = formData.get("id") as string;
  const password = formData.get("password") as string;

  if (!id || !password) return { error: "Password wajib diisi." };

  const pwValidation = validatePassword(password);
  if (!pwValidation.isValid) return { error: pwValidation.errorMsg };

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    await prisma.superadmin.update({
      where: { id },
      data: { password_hash: hashedPassword },
    });
    revalidatePath("/superadmin/users");
    return { success: true };
  } catch (error) {
    console.error(error);
    return { error: "Gagal mengupdate password Superadmin." };
  }
}

export async function deleteSuperadminAction(id: string) {
  const auth = await requireSuperadminSession();
  if ('error' in auth) return { error: auth.error };

  // CEK KEAMANAN: Cegah Superadmin menghapus akun dirinya sendiri
  if (auth.session.id === id) {
    return { error: "Anda tidak dapat menghapus akun Anda sendiri." };
  }

  try {
    await prisma.superadmin.update({
      where: { id },
      data: { deleted_at: new Date() },
    });
    revalidatePath("/superadmin/users");
    return { success: true };
  } catch (error) {
    console.error(error);
    return { error: "Gagal menghapus akun Superadmin." };
  }
}

// ==================== BILLING ====================

export async function verifyPlatformInvoiceAction(invoiceId: string, superadminId?: string) {
  const auth = await requireSuperadminSession();
  if ('error' in auth) return { error: auth.error };

  try {
    await prisma.platformInvoice.update({
      where: { id: invoiceId },
      data: {
        payment_status: "PAID",
        paid_at: new Date(),
        verified_by_superadmin_id: auth.session.id || superadminId,
      },
    });
    revalidatePath("/superadmin/billing");
    revalidatePath("/superadmin/dashboard");
    return { success: true };
  } catch (error) {
    console.error(error);
    return { error: "Gagal memverifikasi tagihan." };
  }
}
