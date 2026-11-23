const DEFAULT_ROLE_PERMISSIONS = {
  0: [0],
  1: [0, 1],
  2: [0, 1, 2, 3],
  3: [0, 3],
  4: [0, 1, 2, 3, 4],
  5: [0, 1, 2, 3, 4, 5]
};

function getRolePermissions() {
  const config = global.InstaBot?.config || global.InstaBot?.config || global.GoatBot?.config || {};
  const configured = config.rolePermissions;

  if (!configured || typeof configured !== "object") {
    return DEFAULT_ROLE_PERMISSIONS;
  }

  const result = {};

  for (const [role, permissions] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    result[role] = Array.isArray(configured[role])
      ? permissions.length === 0
        ? []
        : configured[role].map(Number)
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

  // Role 5 commands are owner-only.
  // Higher roles must not inherit owner-only permission.
  if (need === 5) {
    return role === 5;
  }

  const permissions = getRolePermissions();

  return Array.isArray(permissions[role]) &&
    permissions[role].includes(need);
}

/*
 * Return every role directly granted to a user.
 *
 * A user may have multiple roles at the same time.
 *
 * Example:
 *   adminBot + premiumUsers
 *   => [2, 3]
 *
 * This is intentionally NOT the same as getRole(), which returns
 * one display/hierarchy role for backward compatibility.
 */
function getUserRoles(senderID, threadData) {
  if (!senderID) {
    return [];
  }

  const config = global.InstaBot?.config || global.GoatBot?.config || {};
  const uid = String(senderID);

  const roles = [];

  const ownerBot = Array.isArray(config.ownerBot)
    ? config.ownerBot.map(String)
    : [];

  const devUsers = Array.isArray(config.devUsers)
    ? config.devUsers.map(String)
    : [];

  const adminBot = Array.isArray(config.adminBot)
    ? config.adminBot.map(String)
    : [];

  const premiumUsers = Array.isArray(config.premiumUsers)
    ? config.premiumUsers.map(String)
    : [];

  const adminBox = Array.isArray(threadData?.adminIDs)
    ? threadData.adminIDs.map(String)
    : [];

  // Role 5
  if (ownerBot.includes(uid)) {
    roles.push(5);
  }

  // Role 4
  if (devUsers.includes(uid)) {
    roles.push(4);
  }

  // Role 3 - only while premium is not expired
  if (premiumUsers.includes(uid)) {
    let premiumActive = true;

    const userData = Array.isArray(global.db?.allUserData)
      ? global.db.allUserData.find(
          u => String(u.userID) === uid
        )
      : null;

    const expireTime =
      userData?.data?.premiumExpireTime;

    if (expireTime && expireTime < Date.now()) {
      premiumActive = false;

      global.temp = global.temp || {};
      global.temp.expiredPremiumUsers =
        global.temp.expiredPremiumUsers || [];

      if (!global.temp.expiredPremiumUsers.includes(senderID)) {
        global.temp.expiredPremiumUsers.push(senderID);
        if (global.temp.expiredPremiumUsers.length > 1000) {
          global.temp.expiredPremiumUsers.shift();
        }
      }
    }

    if (premiumActive) {
      roles.push(3);
    }
  }

  // Role 2
  if (adminBot.includes(uid)) {
    roles.push(2);
  }

  // Role 1 - group/thread-specific admin
  if (adminBox.includes(uid)) {
    roles.push(1);
  }

  // Normal users still have Role 0.
  if (roles.length === 0) {
    roles.push(0);
  }

  return [...new Set(roles)];
}

/*
 * Check permission against ALL roles owned by this UID.
 *
 * This is the important part:
 *
 * Role 2 + Role 3 user:
 *   R2 command -> true
 *   R3 command -> true
 *
 * Role 3-only user:
 *   R2 command -> false
 *   R3 command -> true
 */
function hasCurrentUserPermission(senderID, requiredRole, threadID) {
  if (!senderID) {
    return false;
  }

  let threadData = null;

  if (threadID) {
    const allThreadData = Array.isArray(global.db?.allThreadData)
      ? global.db.allThreadData
      : [];

    threadData =
      allThreadData.find(
        thread => String(thread?.threadID) === String(threadID)
      ) || null;
  }

  return hasUserRolePermission(
    senderID,
    requiredRole,
    threadData
  );
}

function hasUserRolePermission(senderID, requiredRole, threadData) {
  const need = Number(requiredRole);

  if (!Number.isFinite(need)) {
    return false;
  }

  if (need === 0) {
    return true;
  }

  const roles = getUserRoles(senderID, threadData);

  return roles.some(role =>
    hasRolePermission(role, need)
  );
}

module.exports = {
  DEFAULT_ROLE_PERMISSIONS,
  getRolePermissions,
  hasRolePermission,
  getUserRoles,
  hasUserRolePermission,
  hasCurrentUserPermission
};
