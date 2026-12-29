// Doctor code: 4 to 6 digits
export const isValidCode = (code) => /^\d{4,6}$/.test(code);

// Code-a plain-a save pannaama SHA-256 hash save pannrom.
// Doctor id serthu hash panradhaala, rendu doctors same code vachaalum hash vera.
export const hashCode = async (doctorId, code) => {
  const bytes = new TextEncoder().encode(`medicare:${doctorId}:${code}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
};