"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireStaffSession } from "@/lib/session";
import {
  assertFeatureAccess,
  getAiQuizCreditStatus,
  AI_QUIZ_CREDIT_COST,
} from "@/lib/subscription";
import {
  generateQuizQuestionsWithGemini,
  type GeneratedQuizQuestion,
} from "@/lib/ai-quiz";

/**
 * Server action untuk menambah butir soal baru ke kuis.
 */
export async function addQuestionAction(data: {
  quizId: string;
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  explanation?: string;
  points: number;
  tenantSlug: string;
}) {
  const auth = await requireStaffSession();
  if ("error" in auth) return { error: auth.error };
  const session = auth.session;

  const featureGuard = await assertFeatureAccess(session.academy_id, "quizzes");
  if (!featureGuard.allowed) return { error: featureGuard.error };

  const quiz = await prisma.quiz.findFirst({
    where: { id: data.quizId, academy_id: session.academy_id, deleted_at: null },
  });
  if (!quiz) return { error: "Kuis tidak ditemukan." };

  const trimmedText = data.questionText?.trim();
  if (!trimmedText) return { error: "Pertanyaan soal wajib diisi." };

  const cleanedOptions = (data.options || []).map((opt) => opt.trim()).filter(Boolean);
  if (cleanedOptions.length < 2) {
    return { error: "Minimal sediakan 2 pilihan jawaban." };
  }

  if (data.correctAnswerIndex < 0 || data.correctAnswerIndex >= cleanedOptions.length) {
    return { error: "Kunci jawaban harus menunjuk ke salah satu opsi yang valid." };
  }

  try {
    // Cari urutan terakhir
    const count = await prisma.quizQuestion.count({
      where: { quiz_id: data.quizId },
    });

    const question = await prisma.quizQuestion.create({
      data: {
        quiz_id: data.quizId,
        question_text: trimmedText,
        options: cleanedOptions,
        correct_answer_index: data.correctAnswerIndex,
        explanation: data.explanation?.trim() || null,
        points: Math.max(1, Number(data.points) || 10),
        order_index: count,
      },
    });

    revalidatePath(`/${data.tenantSlug}/dashboard/quizzes/${data.quizId}`);
    revalidatePath(`/${data.tenantSlug}/dashboard/quizzes`);
    return { success: true, questionId: question.id };
  } catch (err: any) {
    console.error("Error adding question:", err);
    return { error: err.message || "Gagal menambahkan soal." };
  }
}

/**
 * Server action untuk memperbarui butir soal yang sudah ada.
 */
export async function updateQuestionAction(data: {
  questionId: string;
  quizId: string;
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  explanation?: string;
  points: number;
  tenantSlug: string;
}) {
  const auth = await requireStaffSession();
  if ("error" in auth) return { error: auth.error };
  const session = auth.session;

  const featureGuard = await assertFeatureAccess(session.academy_id, "quizzes");
  if (!featureGuard.allowed) return { error: featureGuard.error };

  const question = await prisma.quizQuestion.findFirst({
    where: {
      id: data.questionId,
      quiz: {
        academy_id: session.academy_id,
        deleted_at: null,
      },
    },
  });
  if (!question) return { error: "Soal tidak ditemukan." };

  const trimmedText = data.questionText?.trim();
  if (!trimmedText) return { error: "Pertanyaan soal wajib diisi." };

  const cleanedOptions = (data.options || []).map((opt) => opt.trim()).filter(Boolean);
  if (cleanedOptions.length < 2) {
    return { error: "Minimal sediakan 2 pilihan jawaban." };
  }

  if (data.correctAnswerIndex < 0 || data.correctAnswerIndex >= cleanedOptions.length) {
    return { error: "Kunci jawaban harus menunjuk ke salah satu opsi yang valid." };
  }

  try {
    await prisma.quizQuestion.update({
      where: { id: data.questionId },
      data: {
        question_text: trimmedText,
        options: cleanedOptions,
        correct_answer_index: data.correctAnswerIndex,
        explanation: data.explanation?.trim() || null,
        points: Math.max(1, Number(data.points) || 10),
      },
    });

    revalidatePath(`/${data.tenantSlug}/dashboard/quizzes/${data.quizId}`);
    return { success: true };
  } catch (err: any) {
    console.error("Error updating question:", err);
    return { error: err.message || "Gagal memperbarui soal." };
  }
}

/**
 * Server action untuk menghapus butir soal.
 */
export async function deleteQuestionAction(questionId: string, quizId: string, tenantSlug: string) {
  const auth = await requireStaffSession();
  if ("error" in auth) return { error: auth.error };
  const session = auth.session;

  const question = await prisma.quizQuestion.findFirst({
    where: {
      id: questionId,
      quiz: {
        academy_id: session.academy_id,
        deleted_at: null,
      },
    },
  });
  if (!question) return { error: "Soal tidak ditemukan." };

  try {
    await prisma.quizQuestion.delete({
      where: { id: questionId },
    });

    revalidatePath(`/${tenantSlug}/dashboard/quizzes/${quizId}`);
    revalidatePath(`/${tenantSlug}/dashboard/quizzes`);
    return { success: true };
  } catch (err: any) {
    console.error("Error deleting question:", err);
    return { error: err.message || "Gagal menghapus soal." };
  }
}

/**
 * Server action untuk memperbarui pengaturan kuis (judul, durasi, status).
 */
export async function updateQuizSettingsAction(data: {
  quizId: string;
  title: string;
  description?: string;
  durationMinutes: number;
  evaluationType?: "EXAM" | "HOMEWORK";
  isPublished: boolean;
  tenantSlug: string;
}) {
  const auth = await requireStaffSession();
  if ("error" in auth) return { error: auth.error };
  const session = auth.session;

  const featureGuard = await assertFeatureAccess(session.academy_id, "quizzes");
  if (!featureGuard.allowed) return { error: featureGuard.error };

  const quiz = await prisma.quiz.findFirst({
    where: { id: data.quizId, academy_id: session.academy_id, deleted_at: null },
  });
  if (!quiz) return { error: "Kuis tidak ditemukan." };

  const trimmedTitle = data.title?.trim();
  if (!trimmedTitle) return { error: "Judul kuis wajib diisi." };

  try {
    await prisma.quiz.update({
      where: { id: data.quizId },
      data: {
        title: trimmedTitle,
        description: data.description?.trim() || null,
        duration_minutes: Number(data.durationMinutes) || 30,
        ...(data.evaluationType ? { evaluation_type: data.evaluationType } : {}),
        is_published: data.isPublished,
      },
    });

    revalidatePath(`/${data.tenantSlug}/dashboard/quizzes/${data.quizId}`);
    revalidatePath(`/${data.tenantSlug}/dashboard/quizzes`);
    return { success: true };
  } catch (err: any) {
    console.error("Error updating quiz settings:", err);
    return { error: err.message || "Gagal memperbarui pengaturan kuis." };
  }
}

/**
 * Server action untuk menghasilkan draf soal pilihan ganda menggunakan Google Gemini AI.
 * Mengonsumsi 1 credit AI secara atomik per eksekusi sukses.
 */
export async function generateAiQuizQuestionsAction(data: {
  quizId: string;
  topic: string;
  gradeLevel: string;
  difficulty: string;
  questionCount: number;
  referenceNotes?: string;
  tenantSlug: string;
}) {
  const auth = await requireStaffSession();
  if ("error" in auth) return { error: auth.error };
  const session = auth.session;

  const quizzesGuard = await assertFeatureAccess(session.academy_id, "quizzes");
  if (!quizzesGuard.allowed) return { error: quizzesGuard.error };

  const preCheck = await getAiQuizCreditStatus(session.academy_id);
  if (!preCheck.allowed) {
    return { error: preCheck.reason || "Kuota AI Generator tidak tersedia atau sudah habis." };
  }

  const quiz = await prisma.quiz.findFirst({
    where: { id: data.quizId, academy_id: session.academy_id, deleted_at: null },
    include: {
      program: { select: { name: true } },
    },
  });
  if (!quiz) return { error: "Kuis tidak ditemukan." };

  const trimmedTopic = data.topic?.trim();
  if (!trimmedTopic) return { error: "Topik atau materi soal wajib diisi." };

  try {
    const generated = await generateQuizQuestionsWithGemini({
      programName: quiz.program.name,
      quizTitle: quiz.title,
      topic: trimmedTopic,
      gradeLevel: data.gradeLevel,
      difficulty: data.difficulty,
      questionCount: data.questionCount,
      referenceNotes: data.referenceNotes,
    });

    // Catat pemakaian 1 credit secara atomik dengan Row-Level Lock agar tahan double-submit
    const updatedStatus = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM "Academy"
        WHERE id = ${session.academy_id}::uuid AND deleted_at IS NULL
        FOR UPDATE
      `;

      const txStatus = await getAiQuizCreditStatus(session.academy_id, tx);
      if (!txStatus.allowed) {
        throw new Error(txStatus.reason || "Kuota credit AI sudah habis.");
      }

      await tx.aiQuizUsageLog.create({
        data: {
          academy_id: session.academy_id,
          quiz_id: quiz.id,
          staff_id: session.id,
          credits_used: AI_QUIZ_CREDIT_COST,
          questions_generated: generated.questions.length,
          is_trial: txStatus.isTrial,
          topic: trimmedTopic.slice(0, 200),
          model: generated.model,
        },
      });

      return getAiQuizCreditStatus(session.academy_id, tx);
    });

    revalidatePath(`/${data.tenantSlug}/dashboard/quizzes/${data.quizId}`);
    return {
      success: true,
      questions: generated.questions,
      creditStatus: updatedStatus,
    };
  } catch (err: any) {
    console.error("Error generating AI quiz questions:", err);
    return { error: err?.message || "Gagal membuat soal dengan AI." };
  }
}

/**
 * Server action untuk menyimpan kumpulan butir soal hasil AI ke dalam kuis sekaligus.
 */
export async function bulkAddQuestionsAction(data: {
  quizId: string;
  questions: GeneratedQuizQuestion[];
  pointsPerQuestion: number;
  tenantSlug: string;
}) {
  const auth = await requireStaffSession();
  if ("error" in auth) return { error: auth.error };
  const session = auth.session;

  const featureGuard = await assertFeatureAccess(session.academy_id, "quizzes");
  if (!featureGuard.allowed) return { error: featureGuard.error };

  const quiz = await prisma.quiz.findFirst({
    where: { id: data.quizId, academy_id: session.academy_id, deleted_at: null },
  });
  if (!quiz) return { error: "Kuis tidak ditemukan." };

  const validQuestions = (data.questions || [])
    .map((q) => {
      const text = (q.questionText || "").trim();
      const opts = (q.options || []).map((o) => o.trim()).filter(Boolean);
      if (!text || opts.length < 2) return null;
      const idx =
        q.correctAnswerIndex >= 0 && q.correctAnswerIndex < opts.length
          ? q.correctAnswerIndex
          : 0;
      return {
        questionText: text,
        options: opts,
        correctAnswerIndex: idx,
        explanation: q.explanation?.trim() || null,
      };
    })
    .filter((q): q is NonNullable<typeof q> => q !== null);

  if (validQuestions.length === 0) {
    return { error: "Tidak ada soal valid yang dipilih untuk disimpan." };
  }

  const pts = Math.max(1, Number(data.pointsPerQuestion) || 10);

  try {
    const existingCount = await prisma.quizQuestion.count({
      where: { quiz_id: data.quizId },
    });

    await prisma.quizQuestion.createMany({
      data: validQuestions.map((q, idx) => ({
        quiz_id: data.quizId,
        question_text: q.questionText,
        options: q.options,
        correct_answer_index: q.correctAnswerIndex,
        explanation: q.explanation,
        points: pts,
        order_index: existingCount + idx,
      })),
    });

    revalidatePath(`/${data.tenantSlug}/dashboard/quizzes/${data.quizId}`);
    revalidatePath(`/${data.tenantSlug}/dashboard/quizzes`);
    return { success: true, addedCount: validQuestions.length };
  } catch (err: any) {
    console.error("Error bulk adding questions:", err);
    return { error: err?.message || "Gagal menyimpan soal AI ke kuis." };
  }
}

