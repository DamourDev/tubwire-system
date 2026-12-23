/** Map an auth API failure to a translated message and an optional toast type. */
export function describeAuthError(err, t, fallbackKey) {
  const status = err?.response?.status;
  if (!err?.response) return { message: t('toast.networkError'), toast: true };
  if (status === 429) return { message: t('toast.rateLimited'), toast: true };
  if (status === 403) return { message: t('toast.deactivated'), toast: true };
  if (status === 401) return { message: t('auth.err.invalid') };
  return { message: err.response?.data?.message || t(fallbackKey) };
}
