"use server";

import prisma from "@/lib/prisma";
import bcrypt from "bcrypt";
import { revalidatePath } from "next/cache";
import { validatePassword } from "@/lib/auth";
import { requireStudentSession } from "@/lib/session";

export async function completeStudentProfileAction(
  tenantSlug: string,
  formData: FormData
) {
  const email = (formData.get("email") as string)?.trim();
  const rawWhatsapp = (formData.get("parent_whatsapp") as string)?.trim();
  const parentWhatsapp = rawWhatsapp ? rawWhatsapp.replace(/[\s-]/g, "") : "";
  const newPassword = (formData.get("new_password") as string) || "";
  const confirmPassword = (formData.get("confirm_password") as string) || "";

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Mohon masukkan alamat email yang valid." };
  }

  if (!parentWhatsapp || !/^\+?\d{10,15}$/.test(parentWhatsapp)) {
    return {
      error:
        "Nomor WhatsApp Orang Tua wajib diisi dengan 10–15 digit angka (contoh: 081234567890).",
    };
  }

  if (newPassword || confirmPassword) {
    if (newPassword !== confirmPassword) {
      return { error: "Konfirmasi password baru tidak cocok." };
    }
    const pwCheck = validatePassword(newPassword);
    if (!pwCheck.isValid) {
      return {
        error:
          pwCheck.errorMsg ||
          "Password baru belum memenuhi syarat keamanan (min. 8 karakter, huruf besar, kecil, angka, & simbol).",
      };
    }
  }

  try {
    const auth = await requireStudentSession();
    if ("error" in auth) {
      return { error: auth.error };
    }
    const session = auth.session;

    if (session.tenant_slug !== tenantSlug) {
      return { error: "Akses ditolak. Sesi tidak sesuai dengan bimbel ini." };
    }

    const updateData: {
      email: string;
      parent_whatsapp: string;
      password_hash?: string;
      must_change_password?: boolean;
    } = {
      email,
      parent_whatsapp: parentWhatsapp,
    };

    if (newPassword) {
      updateData.password_hash = await bcrypt.hash(newPassword, 10);
      updateData.must_change_password = false;
    }

    await prisma.student.update({
      where: {
        id: session.id,
        academy_id: session.academy_id,
      },
      data: updateData,
    });

    revalidatePath(`/${tenantSlug}/student`, "layout");
    revalidatePath(`/${tenantSlug}/student/dashboard`);
    revalidatePath(`/${tenantSlug}/student/profile`);

    return { success: true };
  } catch (error) {
    console.error("Complete Student Profile Error:", error);
    return {
      error: "Terjadi kesalahan saat menyimpan data pribadi. Silakan coba lagi.",
    };
  }
}
