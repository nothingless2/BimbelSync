import { notifyCriticalSystemError } from "@/lib/telegram";

export interface GeneratedQuizQuestion {
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
}

export interface GenerateQuizInput {
  programName?: string;
  quizTitle?: string;
  topic: string;
  gradeLevel: string;
  difficulty: string;
  questionCount: number;
  referenceNotes?: string;
}

export interface GenerateQuizResult {
  questions: GeneratedQuizQuestion[];
  model: string;
}

/**
 * Memanggil Google Gemini API (Flash) untuk membuat soal pilihan ganda terstruktur
 * lengkap dengan dukungan rumus KaTeX ($...$ / $$...$$) dan pembahasan.
 */
export async function generateQuizQuestionsWithGemini(
  input: GenerateQuizInput
): Promise<GenerateQuizResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    await notifyCriticalSystemError({
      source: "AI Quiz Generator (Gemini)",
      message: "GEMINI_API_KEY belum dikonfigurasi di environment server (.env).",
      severity: "CRITICAL",
    });
    throw new Error(
      "API Key Google Gemini (GEMINI_API_KEY) belum dikonfigurasi di server (.env). Hubungi administrator sistem."
    );
  }

  const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const count = Math.max(1, Math.min(15, Math.floor(input.questionCount || 5)));
  const cleanTopic = input.topic.trim();

  if (!cleanTopic) {
    throw new Error("Topik atau materi soal wajib diisi.");
  }

  const systemInstruction = [
    "Anda adalah penyusun soal bimbingan belajar profesional di Indonesia.",
    "Buat soal pilihan ganda berkualitas tinggi dalam Bahasa Indonesia yang jelas, akurat secara konsep, dan bebas dari ambiguitas.",
    "Setiap soal WAJIB memiliki tepat 4 pilihan jawaban (A, B, C, D secara berurutan dalam array `options`), `correctAnswerIndex` berupa angka 0..3, dan `explanation` berupa pembahasan singkat yang mendidik.",
    "Jika ada rumus matematika, fisika, atau kimia, WAJIB gunakan format LaTeX KaTeX: inline math `$...$` (contoh `$x^2 + 3x - 4 = 0$`) dan untuk pilihan ganda gunakan inline math `$...$` (jangan gunakan `$$...$$` di dalam opsi).",
    "Pastikan hanya ada 1 jawaban yang benar secara mutlak.",
  ].join(" ");

  const userPrompt = [
    `Buat tepat ${count} butir soal pilihan ganda.`,
    input.programName ? `Mata Pelajaran / Program: ${input.programName}` : "",
    input.quizTitle ? `Judul Kuis: ${input.quizTitle}` : "",
    `Topik / Materi Utama: ${cleanTopic}`,
    `Jenjang / Target: ${input.gradeLevel || "Umum"}`,
    `Tingkat Kesulitan: ${input.difficulty || "Sedang"}`,
    input.referenceNotes?.trim()
      ? `Kisi-kisi / Catatan Referensi Tambahan:\n${input.referenceNotes.trim()}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.65,
          responseMimeType: "application/json",
          responseSchema: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                questionText: { type: "STRING" },
                options: {
                  type: "ARRAY",
                  items: { type: "STRING" },
                },
                correctAnswerIndex: { type: "INTEGER" },
                explanation: { type: "STRING" },
              },
              required: ["questionText", "options", "correctAnswerIndex", "explanation"],
            },
          },
        },
      }),
    });
  } catch (networkErr: any) {
    await notifyCriticalSystemError({
      source: "AI Quiz Generator (Gemini Network)",
      message: networkErr?.message || "Koneksi ke server Gemini API terputus.",
      details: `Model: ${model}`,
      severity: "CRITICAL",
    });
    throw new Error("Gagal menghubungi layanan AI Gemini. Silakan coba kembali.");
  }

  if (!response.ok) {
    const errBody = await response.text().catch(() => "");
    console.error("Gemini API error:", response.status, errBody);
    if (response.status === 401 || response.status === 403) {
      await notifyCriticalSystemError({
        source: "AI Quiz Generator (Gemini Auth)",
        message: `HTTP ${response.status}: API Key Gemini tidak valid, kedaluwarsa, atau ditolak.`,
        details: `Model: ${model} | ${errBody}`,
        severity: "CRITICAL",
      });
      throw new Error("API Key Google Gemini tidak valid atau belum memiliki akses.");
    }
    if (response.status === 429) {
      await notifyCriticalSystemError({
        source: "AI Quiz Generator (Gemini Quota)",
        message: "HTTP 429: Batas rate limit / kuota Gemini API tercapai.",
        details: `Model: ${model} | ${errBody}`,
        severity: "WARNING",
      });
      throw new Error("Batas rate limit Google Gemini tercapai. Silakan coba beberapa saat lagi.");
    }
    await notifyCriticalSystemError({
      source: "AI Quiz Generator (Gemini API)",
      message: `HTTP ${response.status} dari Gemini API.`,
      details: `Model: ${model} | ${errBody}`,
      severity: "CRITICAL",
    });
    throw new Error("Gagal menghubungi layanan AI Gemini. Silakan coba kembali.");
  }

  const payload = await response.json();
  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!rawText || typeof rawText !== "string") {
    throw new Error("Respons AI tidak mengembalikan data soal yang valid.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("Format respons JSON dari AI tidak dapat dibaca.");
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("AI tidak menghasilkan butir soal. Coba perjelas topik materi.");
  }

  const sanitized: GeneratedQuizQuestion[] = parsed
    .map((item: any) => {
      const questionText = String(item?.questionText || "").trim();
      const rawOptions = Array.isArray(item?.options)
        ? item.options.map((o: any) => String(o || "").trim()).filter(Boolean)
        : [];

      if (!questionText || rawOptions.length < 2) {
        return null;
      }

      const normalizedOptions = rawOptions.slice(0, 4);
      const rawIdx = Number(item?.correctAnswerIndex);
      const correctAnswerIndex =
        Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < normalizedOptions.length
          ? rawIdx
          : 0;
      const explanation = String(item?.explanation || "").trim();

      return {
        questionText,
        options: normalizedOptions,
        correctAnswerIndex,
        explanation,
      };
    })
    .filter((q): q is GeneratedQuizQuestion => q !== null);

  if (sanitized.length === 0) {
    throw new Error("Butir soal yang dihasilkan AI belum memenuhi format minimal 2 opsi.");
  }

  return {
    questions: sanitized,
    model,
  };
}
