/** The server's message for a failed request, else the fallback. */
export const errorMessage = (err, fallback) => err?.response?.data?.message || fallback;

/** Same, for blob responses (the JSON error body arrives as a Blob). */
export async function blobErrorMessage(err, fallback) {
  const body = err?.response?.data;
  if (body instanceof Blob) {
    try {
      const parsed = JSON.parse(await body.text());
      if (parsed?.message) return parsed.message;
    } catch { /* not JSON */ }
    return fallback;
  }
  return errorMessage(err, fallback);
}
