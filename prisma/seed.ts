import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Memulai seeder...');

  // 1. Buat 3 Paket (Plans) Utama
  const litePlan = await prisma.plan.upsert({
    where: { id: '00000000-0000-0000-0000-000000000004' },
    update: {
      price: 79000,
      max_students: 30,
      max_staff: 2,
      max_rooms: 2,
      discount_6_months: 10,
      discount_12_months: 20,
      allows_installment: false,
      allows_automated_email: false,
      allows_broadcast_email: false,
      allows_qr_attendance: false,
      allows_erapor: true,
      allows_quizzes: false,
      allows_learning_materials: true,
      allows_audit_trail: false,
      max_learning_materials: 10,
      max_installment_terms: null,
      additional_features: [
        "Jadwal Kelas & Kalender",
        "Portal Siswa",
        "Cetak Rekap Laporan PDF",
        "Materi Belajar (Maks. 10 Modul)"
      ]
    },
    create: {
      id: '00000000-0000-0000-0000-000000000004',
      name: 'Lite',
      price: 79000,
      max_students: 30,
      max_staff: 2,
      max_rooms: 2,
      discount_6_months: 10,
      discount_12_months: 20,
      allows_installment: false,
      allows_automated_email: false,
      allows_broadcast_email: false,
      allows_qr_attendance: false,
      allows_erapor: true,
      allows_quizzes: false,
      allows_learning_materials: true,
      allows_audit_trail: false,
      max_learning_materials: 10,
      max_installment_terms: null,
      additional_features: [
        "Jadwal Kelas & Kalender",
        "Portal Siswa",
        "Cetak Rekap Laporan PDF",
        "Materi Belajar (Maks. 10 Modul)"
      ]
    },
  });

  const starterPlan = await prisma.plan.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {
      price: 169000,
      max_students: 75,
      max_staff: 5,
      max_rooms: 4,
      discount_6_months: 10,
      discount_12_months: 20,
      allows_installment: false,
      allows_automated_email: false,
      allows_broadcast_email: false,
      allows_qr_attendance: false,
      allows_erapor: true,
      allows_quizzes: true,
      allows_learning_materials: true,
      allows_audit_trail: false,
      max_learning_materials: 25,
      max_installment_terms: null,
      additional_features: [
        "Jadwal Kelas & Kalender",
        "Portal Siswa",
        "Kuis & Latihan Soal Online",
        "Cetak Rekap Laporan PDF",
        "Materi Belajar (Maks. 25 Modul)"
      ]
    },
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      name: 'Starter',
      price: 169000,
      max_students: 75,
      max_staff: 5,
      max_rooms: 4,
      discount_6_months: 10,
      discount_12_months: 20,
      allows_installment: false,
      allows_automated_email: false,
      allows_broadcast_email: false,
      allows_qr_attendance: false,
      allows_erapor: true,
      allows_quizzes: true,
      allows_learning_materials: true,
      allows_audit_trail: false,
      max_learning_materials: 25,
      max_installment_terms: null,
      additional_features: [
        "Jadwal Kelas & Kalender",
        "Portal Siswa",
        "Kuis & Latihan Soal Online",
        "Cetak Rekap Laporan PDF",
        "Materi Belajar (Maks. 25 Modul)"
      ]
    },
  });

  const growthPlan = await prisma.plan.upsert({
    where: { id: '00000000-0000-0000-0000-000000000002' },
    update: {
      price: 349000,
      max_students: 200,
      max_staff: 10,
      max_rooms: 6,
      discount_6_months: 10,
      discount_12_months: 20,
      allows_installment: true,
      allows_automated_email: true,
      allows_broadcast_email: false,
      allows_qr_attendance: true,
      allows_erapor: true,
      allows_quizzes: true,
      allows_learning_materials: true,
      allows_audit_trail: false,
      max_learning_materials: 50,
      max_installment_terms: 3,
      additional_features: [
        "Jadwal Kelas & Kalender",
        "Portal Siswa",
        "Kuis & Latihan Soal Online",
        "Cetak Rekap Laporan PDF",
        "Materi Belajar (Maks. 50 Modul)"
      ]
    },
    create: {
      id: '00000000-0000-0000-0000-000000000002',
      name: 'Growth',
      price: 349000,
      max_students: 200,
      max_staff: 10,
      max_rooms: 6,
      discount_6_months: 10,
      discount_12_months: 20,
      allows_installment: true,
      allows_automated_email: true,
      allows_broadcast_email: false,
      allows_qr_attendance: true,
      allows_erapor: true,
      allows_quizzes: true,
      allows_learning_materials: true,
      allows_audit_trail: false,
      max_learning_materials: 50,
      max_installment_terms: 3,
      additional_features: [
        "Jadwal Kelas & Kalender",
        "Portal Siswa",
        "Kuis & Latihan Soal Online",
        "Cetak Rekap Laporan PDF",
        "Materi Belajar (Maks. 50 Modul)"
      ]
    },
  });

  const proPlan = await prisma.plan.upsert({
    where: { id: '00000000-0000-0000-0000-000000000003' },
    update: {
      price: 699000,
      max_students: 500,
      max_staff: 25,
      max_rooms: 15,
      discount_6_months: 10,
      discount_12_months: 20,
      allows_installment: true,
      allows_automated_email: true,
      allows_broadcast_email: true,
      allows_qr_attendance: true,
      allows_erapor: true,
      allows_quizzes: true,
      allows_learning_materials: true,
      allows_audit_trail: true,
      max_learning_materials: null,
      max_installment_terms: null,
      additional_features: [
        "Jadwal Kelas & Kalender",
        "Portal Siswa",
        "Kuis & Latihan Soal Online",
        "Broadcast Pengumuman Masal",
        "Cetak Rekap Laporan PDF",
        "Materi Belajar (Unlimited Modul)",
        "Prioritas Dukungan Teknis"
      ]
    },
    create: {
      id: '00000000-0000-0000-0000-000000000003',
      name: 'Pro',
      price: 699000,
      max_students: 500,
      max_staff: 25,
      max_rooms: 15,
      discount_6_months: 10,
      discount_12_months: 20,
      allows_installment: true,
      allows_automated_email: true,
      allows_broadcast_email: true,
      allows_qr_attendance: true,
      allows_erapor: true,
      allows_quizzes: true,
      allows_learning_materials: true,
      allows_audit_trail: true,
      max_learning_materials: null,
      max_installment_terms: null,
      additional_features: [
        "Jadwal Kelas & Kalender",
        "Portal Siswa",
        "Kuis & Latihan Soal Online",
        "Broadcast Pengumuman Masal",
        "Cetak Rekap Laporan PDF",
        "Materi Belajar (Unlimited Modul)",
        "Prioritas Dukungan Teknis"
      ]
    },
  });

  // Sinkronkan seluruh row Plan yang ada di database agar konsisten
  await prisma.plan.updateMany({
    where: { name: { equals: 'Lite', mode: 'insensitive' } },
    data: {
      price: 79000,
      max_students: 30,
      max_staff: 2,
      max_rooms: 2,
      discount_6_months: 10,
      discount_12_months: 20,
      allows_installment: false,
      allows_automated_email: false,
      allows_broadcast_email: false,
      allows_qr_attendance: false,
      allows_erapor: true,
      allows_quizzes: false,
      allows_learning_materials: true,
      allows_audit_trail: false,
      max_learning_materials: 10,
      max_installment_terms: null,
      additional_features: [
        "Jadwal Kelas & Kalender",
        "Portal Siswa",
        "Cetak Rekap Laporan PDF",
        "Materi Belajar (Maks. 10 Modul)"
      ]
    }
  });

  await prisma.plan.updateMany({
    where: { name: { equals: 'Starter', mode: 'insensitive' } },
    data: {
      price: 169000,
      max_students: 75,
      max_staff: 5,
      max_rooms: 4,
      discount_6_months: 10,
      discount_12_months: 20,
      allows_installment: false,
      allows_automated_email: false,
      allows_broadcast_email: false,
      allows_qr_attendance: false,
      allows_erapor: true,
      allows_quizzes: true,
      allows_learning_materials: true,
      allows_audit_trail: false,
      max_learning_materials: 25,
      max_installment_terms: null,
      additional_features: [
        "Jadwal Kelas & Kalender",
        "Portal Siswa",
        "Kuis & Latihan Soal Online",
        "Cetak Rekap Laporan PDF",
        "Materi Belajar (Maks. 25 Modul)"
      ]
    }
  });

  await prisma.plan.updateMany({
    where: { name: { equals: 'Growth', mode: 'insensitive' } },
    data: {
      price: 349000,
      max_students: 200,
      max_staff: 10,
      max_rooms: 6,
      discount_6_months: 10,
      discount_12_months: 20,
      allows_installment: true,
      allows_automated_email: true,
      allows_broadcast_email: false,
      allows_qr_attendance: true,
      allows_erapor: true,
      allows_quizzes: true,
      allows_learning_materials: true,
      allows_audit_trail: false,
      max_learning_materials: 50,
      max_installment_terms: 3,
      additional_features: [
        "Jadwal Kelas & Kalender",
        "Portal Siswa",
        "Kuis & Latihan Soal Online",
        "Cetak Rekap Laporan PDF",
        "Materi Belajar (Maks. 50 Modul)"
      ]
    }
  });

  await prisma.plan.updateMany({
    where: { name: { equals: 'Pro', mode: 'insensitive' } },
    data: {
      price: 699000,
      max_students: 500,
      max_staff: 25,
      max_rooms: 15,
      discount_6_months: 10,
      discount_12_months: 20,
      allows_installment: true,
      allows_automated_email: true,
      allows_broadcast_email: true,
      allows_qr_attendance: true,
      allows_erapor: true,
      allows_quizzes: true,
      allows_learning_materials: true,
      allows_audit_trail: true,
      max_learning_materials: null,
      max_installment_terms: null,
      additional_features: [
        "Jadwal Kelas & Kalender",
        "Portal Siswa",
        "Kuis & Latihan Soal Online",
        "Broadcast Pengumuman Masal",
        "Cetak Rekap Laporan PDF",
        "Materi Belajar (Unlimited Modul)",
        "Prioritas Dukungan Teknis"
      ]
    }
  });

  // 2. Buat Akademi (Bimbel) - gunakan Growth Plan
  const academy = await prisma.academy.upsert({
    where: { path_url: 'nusantara' },
    update: { plan_id: growthPlan.id },
    create: {
      plan_id: growthPlan.id,
      name: 'Bimbel Nusantara Raya',
      path_url: 'nusantara',
      subscription_status: 'ACTIVE',
    },
  });

  // 3. Buat Akun Admin
  const hashedPassword = await bcrypt.hash('nusantara123', 10);
  await prisma.staff.upsert({
    where: {
      academy_id_email: {
        academy_id: academy.id,
        email: 'admin@nusantara.com',
      },
    },
    update: {},
    create: {
      academy_id: academy.id,
      email: 'admin@nusantara.com',
      password_hash: hashedPassword,
      role: 'ADMIN',
    },
  });

  // 4. Buat Akun Superadmin — selalu update password agar selalu sinkron
  const superadminPassword = await bcrypt.hash('superadmin123', 10);
  await prisma.superadmin.upsert({
    where: { email: 'superadmin@bimbelsync.com' },
    update: {
      password_hash: superadminPassword,
    },
    create: {
      email: 'superadmin@bimbelsync.com',
      password_hash: superadminPassword,
    },
  });

  console.log('Seed berhasil ditambahkan!');

}

main()
  .catch((e) => {
    console.error(' Seeder gagal:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
