"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  // muteSeconds: -1 (permanent), 0 (unmute), 60 (1 min), 3600 (1 hour), etc.
  return function muteThread(threadID, muteSeconds, callback) {
    let resolveFunc = () => {};
    let rejectFunc = () => {};
    const returnPromise = new Promise((resolve, reject) => {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    if (!callback) {
      callback = (err, data) => {
        if (err) return rejectFunc(err);
        resolveFunc(data);
      };
    }

    const form = {
      thread_fbid: threadID,
      mute_settings: muteSeconds,
    };

    defaultFuncs
      .post(
        "https://www.facebook.com/ajax/mercury/change_mute_thread.php",
        ctx.jar,
        form,
      )
      .then(utils.saveCookies(ctx.jar))
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(resData => {
        if (resData?.error) {
          throw resData;
        }

        return callback(null, true);
      })
      .catch(err => {
        utils.error("muteThread", err);
        return callback(err);
      });

    return returnPromise;
  };
};
