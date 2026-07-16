"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function markAsSeen(seen_timestamp, callback) {
    // আর্গুমেন্ট শিফটিং: যদি প্রথম আর্গুমেন্টটি ফাংশন হয়
    if (utils.getType(seen_timestamp) === "Function" || utils.getType(seen_timestamp) === "AsyncFunction") {
      callback = seen_timestamp;
      seen_timestamp = Date.now();
    }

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
      seen_timestamp: seen_timestamp || Date.now(),
    };

    defaultFuncs
      .post(
        "https://www.facebook.com/ajax/mercury/mark_seen.php",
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
        utils.error("markAsSeen", err);
        // যদি লগইন সেশন এক্সপায়ার করে যায়
        if (utils.getType(err) === "Object" && err?.error === "Not logged in.") {
          ctx.loggedIn = false;
        }
        return callback(err);
      });

    return returnPromise;
  };
};
