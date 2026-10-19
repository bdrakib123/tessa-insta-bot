const DEFAULT_ROLE_PERMISSIONS = {
  0: [0],
  1: [0, 1],
  2: [0, 1, 2],
  3: [0, 3],
  4: [0, 1, 2, 3, 4],
  5: [0, 1, 2, 3, 4, 5]
};

function getRolePermissions() {
  const config = global.GoatBot?.config || {};
  const configured = config.rolePermissions;

  if (!configured || typeof configured !== "object") {
    return DEFAULT_ROLE_PERMISSIONS;
  }

  const result = {};

  for (const [role, permissions] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    result[role] = Array.isArray(configured[role])
      ? configured[role].map(Number)
      : permissions;
  }

  return result;
}

function hasRolePermission(userRole, requiredRole) {
  const role = Number(userRole);
  const need = Number(requiredRole);

  if (!Number.isFinite(role) || !Number.isFinite(need)) {
    return false;
  }

  if (need === 0) {
    return true;
  }

  const permissions = getRolePermissions();

  return Array.isArray(permissions[role]) &&
    permissions[role].includes(need);
}

module.exports = {
  DEFAULT_ROLE_PERMISSIONS,
  getRolePermissions,
  hasRolePermission
};
