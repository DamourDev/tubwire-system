import api from '../services/api';

const PATHS = { district: 'districts', sector: 'sectors', cell: 'cells', village: 'villages' };
const KEYS = { province: 'provinces', district: 'districts', sector: 'sectors', cell: 'cells', village: 'villages' };

/**
 * Locations of one level. Provinces need no parent; every other level takes its
 * parent code (`/locations/districts/:provinceCode`, `/locations/sectors/:districtCode`, ...).
 * Resolves to `[{ code, name }]` and rejects on a failed request.
 */
export async function fetchLocations(level, parentCode) {
  const url = level === 'province' ? '/locations/provinces' : `/locations/${PATHS[level]}/${parentCode}`;
  const { data } = await api.get(url);
  const list = data?.data?.[KEYS[level]] ?? [];
  return Array.isArray(list) ? list : [];
}
