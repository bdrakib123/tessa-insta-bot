"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function changeArchivedStatus(threadOrThreads, archive, callback) {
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

    const form = {};
    
    // ইনপুট অ্যারে না হলে তা অ্যারেতে রূপান্তর করা হচ্ছে
    const threads = utils.getType(threadOrThreads) === "Array" ? threadOrThreads : [threadOrThreads];

    // দ্রুত লুপ চালিয়ে ফর্ম ডেটা রেডি করা হচ্ছে
    threads.forEach((threadID) => {
      form[`ids[${threadID}]`] = archive;
    });

    defaultFuncs
      .post(
        "https://www.facebook.com/ajax/mercury/change_archived_status.php",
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
        utils.error("changeArchivedStatus", err);
        return callback(err);
      });

    return returnPromise;
  };
};
