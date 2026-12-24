import useLocationNames from './useLocationNames';

/** Readable name of a single location code (falls back to the code while loading). */
export default function LocationName({ code, full = false }) {
  const names = useLocationNames(code ? [code] : []);
  if (!code) return null;
  if (!names.length) return code;
  return full ? names.join(' › ') : names[names.length - 1];
}
