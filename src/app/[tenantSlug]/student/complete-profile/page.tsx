import prisma from "@/lib/prisma";
import { requireStudentSession } from "@/lib/session";
import { redirect } from "next/navigation";
import CompleteProfileClientPage from "./client-page";

export const metadata = {
  title: "Lengkapi Data Pribadi | Portal Siswa BimbelSync",
};

export default async function StudentCompleteProfilePage({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;

  const auth = await requireStudentSession();
  if ("error" in auth) {
    redirect(`/${tenantSlug}/login`);
  }

  const session = auth.session;

  if (session.tenant_slug !== tenantSlug) {
    redirect(`/${session.tenant_slug}/student/complete-profile`);
  }

  const student = await prisma.student.findFirst({
    where: {
      id: session.id,
      academy_id: session.academy_id,
      deleted_at: null,
    },
    select: {
      full_name: true,
      username: true,
      email: true,
      parent_whatsapp: true,
      must_change_password: true,
      academy: {
        select: {
          name: true,
        },
      },
    },
  });

  if (!student) {
    redirect(`/${tenantSlug}/login`);
  }

  // Jika data email dan WhatsApp orang tua sudah lengkap, langsung masuk ke portal utama
  if (student.email?.trim() && student.parent_whatsapp?.trim()) {
    redirect(`/${tenantSlug}/student/dashboard`);
  }

  return (
    <CompleteProfileClientPage
      tenantSlug={tenantSlug}
      student={{
        fullName: student.full_name,
        username: student.username,
        email: student.email,
        parentWhatsapp: student.parent_whatsapp,
        mustChangePassword: student.must_change_password,
        academyName: student.academy.name,
      }}
    />
  );
}
