"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function forwardAttachment(attachmentID, userOrUsers, callback) {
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
      attachment_id: attachmentID,
    };

    // ইনপুট অ্যারে না হলে সেটিকে অ্যারেতে রূপান্তর করা হচ্ছে
    const recipients = utils.getType(userOrUsers) !== "Array" 
      ? [userOrUsers] 
      : userOrUsers;

    const timestamp = Math.floor(Date.now() / 1000);

    // মডার্ন লুপ ব্যবহার করে রিসিপিয়েন্ট ম্যাপ অবজেক্ট জেনারেট করা হচ্ছে
    recipients.forEach((userID, index) => {
      form[`recipient_map[${timestamp + index}]`] = userID;
    });

    defaultFuncs
      .post(
        "https://www.facebook.com/mercury/attachments/forward/",
        ctx.jar,
        form
      )
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs)) // ক্র্যাশ বাগটি এখানে ফিক্স করা হয়েছে (ctx.jar -> ctx)
      .then(function (resData) {
        if (resData.error) {
          throw resData;
        }
        return callback();
      })
      .catch(function (err) {
        utils.error("forwardAttachment", err);
        return callback(err);
      });

    return returnPromise;
  };
};
