const {
  hasUserRolePermission
} = require("./rolePermissions");

function canActivateRuntime(senderID) {
  if (!senderID) return false;

  // Runtime GC activation is based on the user's actual
  // permission set, not on one collapsed numeric role.
  return hasUserRolePermission(senderID, 2);
}

function hasRuntimeActivationRole(participantIDs) {
  if (!Array.isArray(participantIDs)) return false;

  return participantIDs.some(uid =>
    canActivateRuntime(uid)
  );
}

module.exports = {
  canActivateRuntime,
  hasRuntimeActivationRole
};
