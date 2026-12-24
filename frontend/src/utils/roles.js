/** Leader tiers: Country 0 (oversight), Province 1 .. Cell 4. */
export const LEADER_DEPTH = {
  'Country Leader': 0,
  'Province Leader': 1,
  'District Leader': 2,
  'Sector Leader': 3,
  'Cell Leader': 4,
};

export const LEADER_ROLES = Object.keys(LEADER_DEPTH);

/** Location levels from the top; index = depth of that level minus one. */
export const LEVELS = ['province', 'district', 'sector', 'cell', 'village'];

export const leaderDepth = (role) => LEADER_DEPTH[role] ?? null;

/** Roles that can create and manage direct subordinates (Province, District, Sector). */
export const canManageTeam = (role) => [1, 2, 3].includes(LEADER_DEPTH[role]);

/** Role a leader of this role creates. */
export const childRoleOf = (role) => {
  const depth = LEADER_DEPTH[role];
  return depth >= 1 && depth <= 3 ? LEADER_ROLES[depth + 1] : null;
};

export const sameId = (a, b) => Boolean(a) && Boolean(b) && String(a) === String(b);

export const userIdOf = (user) => user?.id ?? user?._id ?? '';
