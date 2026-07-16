"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function markAsReadAll(callback) {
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
      folder: "inbox",
    };

    defaultFuncs
      .post(
        "https://www.facebook.com/ajax/mercury/mark_folder_as_read.php",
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
        utils.error("markAsReadAll", err);
        return callback(err);
      });

    return returnPromise;
  };
};
