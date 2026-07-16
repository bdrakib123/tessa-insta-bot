"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function deleteThread(threadOrThreads, callback) {
    let resolveFunc = () => {};
    let rejectFunc = () => {};
    const returnPromise = new Promise((resolve, reject) => {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    if (!callback) {
      callback = function (err) {
        if (err) return rejectFunc(err);
        resolveFunc();
      };
    }

    const form = {
      client: "mercury",
    };

    // ইনপুট অ্যারে না হলে সেটিকে সিঙ্গেলেটন অ্যারেতে রূপান্তর করা হচ্ছে
    const threads = utils.getType(threadOrThreads) !== "Array" 
      ? [threadOrThreads] 
      : threadOrThreads;

    // মডার্ন লুপ ব্যবহার করে ফর্ম অবজেক্টে থ্রেড আইডিগুলো সেট করা হচ্ছে
    threads.forEach((threadID, index) => {
      form[`ids[${index}]`] = threadID;
    });

    defaultFuncs
      .post(
        "https://www.facebook.com/ajax/mercury/delete_thread.php",
        ctx.jar,
        form
      )
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(function (resData) {
        if (resData.error) {
          throw resData;
        }
        return callback();
      })
      .catch(function (err) {
        utils.error("deleteThread", err);
        return callback(err);
      });

    return returnPromise;
  };
};
