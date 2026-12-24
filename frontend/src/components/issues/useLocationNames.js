import { useEffect, useState } from 'react';
import api from '../../services/api';

const cache = new Map();

/** Resolve (and cache) the named chain for a location code. */
function loadNames(code) {
  if (!cache.has(code)) {
    const request = api
      .get(`/locations/path/${code}`)
      .then(({ data }) => (data?.data?.pathDetails ?? []).map((p) => p?.name).filter(Boolean))
      .catch(() => {
        cache.delete(code);
        return [];
      });
    cache.set(code, request);
  }
  return cache.get(code);
}

/** Names for each code of an issue's `locationPath` (Province first); empty until loaded. */
export default function useLocationNames(locationPath) {
  const deepest = Array.isArray(locationPath) && locationPath.length ? locationPath[locationPath.length - 1] : null;
  const [loaded, setLoaded] = useState({ code: null, names: [] });

  useEffect(() => {
    if (!deepest) return undefined;
    let cancelled = false;
    loadNames(deepest).then((names) => {
      if (!cancelled) setLoaded({ code: deepest, names });
    });
    return () => { cancelled = true; };
  }, [deepest]);

  return loaded.code === deepest ? loaded.names : [];
}

/** Tier depth (1 Province .. 5 Village) of a location code. */
export const depthOf = (code) => (typeof code === 'string' && code ? code.split('-').length : 0);

/** The usable media list of an issue (before photos/videos). */
export const issueMedia = (issue) => {
  if (Array.isArray(issue?.mediaUrls) && issue.mediaUrls.length) return issue.mediaUrls;
  return issue?.mediaUrl ? [issue.mediaUrl] : [];
};
