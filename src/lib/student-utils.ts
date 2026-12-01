/**
 * Menghasilkan password default dinamis untuk akun siswa baru.
 * Format standar: Kapitalisasi huruf pertama username + "123#"
 * Contoh: "ucok" -> "Ucok123#", "budi_s" -> "Budi_s123#"
 *
 * Menjamin hasil selalu memenuhi kebijakan `validatePassword`
 * (minimal 8 karakter, 1 huruf besar, 1 huruf kecil, 1 angka, 1 simbol).
 */
export function generateDefaultStudentPassword(username: string): string {
  const clean = username.trim();
  if (!clean) return "";

  let base = clean.replace(/[a-zA-Z]/, (c) => c.toUpperCase());

  if (!/[A-Z]/.test(base)) {
    base = `S${base}`;
  }
  if (!/[a-z]/.test(base)) {
    base = `${base.charAt(0)}${base.slice(1).toLowerCase()}`;
    if (!/[a-z]/.test(base)) {
      base = `${base}s`;
    }
  }

  let suffix = "123#";
  const minDigitsNeeded = Math.max(0, 8 - (base.length + suffix.length));
  if (minDigitsNeeded > 0) {
    const extraDigits = "4567890".slice(0, minDigitsNeeded);
    suffix = `123${extraDigits}#`;
  }

  return `${base}${suffix}`;
}
