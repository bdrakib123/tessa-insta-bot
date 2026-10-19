const {
  hasRolePermission
} = require("./rolePermissions");

function getRuntimeRole(senderID) {
  if (!senderID) return 0;

  const config = global.GoatBot?.config || {};
  const uid = String(senderID);

  const ownerBot = Array.isArray(config.ownerBot)
    ? config.ownerBot.map(String)
    : [];

  const devUsers = Array.isArray(config.devUsers)
    ? config.devUsers.map(String)
    : [];

  const adminBot = Array.isArray(config.adminBot)
    ? config.adminBot.map(String)
    : [];

  // ROLE 5
  if (ownerBot.includes(uid)) return 5;

  // ROLE 4
  if (devUsers.includes(uid)) return 4;

  // ROLE 2
  if (adminBot.includes(uid)) return 2;

  // Runtime activation does not need to identify
  // Role 3 / Role 1 / Role 0 here.
  return 0;
}

function canActivateRuntime(senderID) {
  const role = getRuntimeRole(senderID);

  // GC activation is controlled by Role 2 permission.
  return hasRolePermission(role, 2);
}

function hasRuntimeActivationRole(participantIDs) {
  if (!Array.isArray(participantIDs)) return false;

  return participantIDs.some(uid =>
    canActivateRuntime(uid)
  );
}

module.exports = {
  getRuntimeRole,
  canActivateRuntime,
  hasRuntimeActivationRole
};
