"use strict";

const utils = require("../utils");

module.exports = (defaultFuncs, api, ctx) => {
  return (guard, callback) => {
    let resolveFunc = function () {};
    let rejectFunc = function () {};
    const returnPromise = new Promise(function (resolve, reject) {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    if (!callback) {
      callback = function (err, data) {
        if (err) {
          return rejectFunc(err);
        }
        resolveFunc(data);
      };
    }

    if (utils.getType(guard) !== "Boolean") {
      return callback({
        error: "Please pass a boolean as a second argument.",
      });
    }

    const uid = ctx.userID;
    const form = {
      av: uid,
      variables: JSON.stringify({
        input: {
          is_shielded: guard ? true : false,
          actor_id: uid,
          client_mutation_id: "1"
        },
        scale: 1
      }),
      doc_id: "1477043292367183",
      fb_api_req_friendly_name: "IsShieldedSetMutation",
      fb_api_caller_class: "IsShieldedSetMutation"
    };

    defaultFuncs
      .post("https://www.facebook.com/api/graphql", ctx.jar, form)
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(function(resData) {
        if (!resData) {
          throw { error: "setProfileGuard returned empty response." };
        }
        if (resData.err || resData.errors || resData.error) {
          throw {
            error: resData.err || resData.errors || resData.error
          };
        }
        return callback(null, resData);
      })
      .catch(err => {
        utils.error("setProfileGuard", err);
        return callback(err);
      });

    return returnPromise;
  };
};
