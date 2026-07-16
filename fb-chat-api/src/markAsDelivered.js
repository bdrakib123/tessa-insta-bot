"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function markAsDelivered(threadID, messageID, callback) {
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

    if (!threadID || !messageID) {
      return callback("Error: messageID or threadID is not defined");
    }

    const form = {
      [`message_ids[0]`]: messageID,
      [`thread_ids[${threadID}][0]`]: messageID,
    };

    defaultFuncs
      .post(
        "https://www.facebook.com/ajax/mercury/delivery_receipts.php",
        ctx.jar,
        form,
      )
      .then(utils.saveCookies(ctx.jar))
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(resData => {
        // রেসপন্সে এরর থাকলে থ্রো করা হচ্ছে
        if (resData?.error) {
          throw resData;
        }

        return callback(null, true);
      })
      .catch(err => {
        utils.error("markAsDelivered", err);
        return callback(err);
      });

    return returnPromise;
  };
};
