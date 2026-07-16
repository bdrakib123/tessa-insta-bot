"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function deleteMessage(messageOrMessages, callback) {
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

    // ইনপুট অ্যারে না হলে সেটিকে অ্যারেতে রূপান্তর করা হচ্ছে
    const messages = utils.getType(messageOrMessages) !== "Array" 
      ? [messageOrMessages] 
      : messageOrMessages;

    // মডার্ন লুপ ব্যবহার করে ফর্ম অবজেক্টে আইডিগুলো সেট করা হচ্ছে
    messages.forEach((msgID, index) => {
      form[`message_ids[${index}]`] = msgID;
    });

    defaultFuncs
      .post(
        "https://www.facebook.com/ajax/mercury/delete_messages.php",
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
        utils.error("deleteMessage", err);
        return callback(err);
      });

    return returnPromise;
  };
};
