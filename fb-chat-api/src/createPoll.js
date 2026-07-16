"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function createPoll(title, threadID, options, callback) {
    let resolveFunc = () => {};
    let rejectFunc = () => {};
    const returnPromise = new Promise((resolve, reject) => {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    const optionsType = utils.getType(options);

    // কলব্যাক ও অপশন হ্যান্ডলিং
    if (!callback) {
      if (optionsType === "Function" || optionsType === "AsyncFunction") {
        callback = options;
        options = null;
      } else {
        callback = function (err) {
          if (err) return rejectFunc(err);
          resolveFunc();
        };
      }
    }

    if (!options) {
      options = {};
    }

    const form = {
      target_id: threadID,
      question_text: title,
    };

    // Object.entries ব্যবহার করে দ্রুত এবং ক্লিন উপায়ে অপশন লোড করা হচ্ছে
    Object.entries(options).forEach(([opt, isSelected], ind) => {
      form[`option_text_array[${ind}]`] = opt;
      form[`option_is_selected_array[${ind}]`] = isSelected ? "1" : "0";
    });

    defaultFuncs
      .post(
        "https://www.facebook.com/messaging/group_polling/create_poll/?dpr=1",
        ctx.jar,
        form
      )
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(function (resData) {
        if (resData.payload?.status !== "success") {
          throw resData;
        }
        return callback();
      })
      .catch(function (err) {
        utils.error("createPoll", err);
        return callback(err);
      });

    return returnPromise;
  };
};
