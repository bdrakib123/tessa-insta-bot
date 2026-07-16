"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function addUserToGroup(userID, threadID, callback) {
    let resolveFunc = () => {};
    let rejectFunc = () => {};
    const returnPromise = new Promise((resolve, reject) => {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    const threadIDType = utils.getType(threadID);

    if (!callback && (threadIDType === "Function" || threadIDType === "AsyncFunction")) {
      throw new utils.CustomError({
        error: "please pass a threadID as a second argument.",
      });
    }

    if (!callback) {
      callback = function (err) {
        if (err) return rejectFunc(err);
        resolveFunc();
      };
    }

    if (threadIDType !== "Number" && threadIDType !== "String") {
      throw new utils.CustomError({
        error: `ThreadID should be of type Number or String and not ${threadIDType}.`,
      });
    }

    // userID অ্যারে না হলে অ্যারেতে কনভার্ট করা হচ্ছে
    if (utils.getType(userID) !== "Array") {
      userID = [userID];
    }

    const messageAndOTID = utils.generateOfflineThreadingID();
    const form = {
      client: "mercury",
      action_type: "ma-type:log-message",
      author: "fbid:" + ctx.userID,
      thread_id: "",
      timestamp: Date.now(),
      timestamp_absolute: "Today",
      timestamp_relative: utils.generateTimestampRelative(),
      timestamp_time_passed: "0",
      is_unread: false,
      is_cleared: false,
      is_forward: false,
      is_filtered_content: false,
      is_filtered_content_bh: false,
      is_filtered_content_account: false,
      is_spoof_warning: false,
      source: "source:chat:web",
      "source_tags[0]": "source:chat",
      log_message_type: "log:subscribe",
      status: "0",
      offline_threading_id: messageAndOTID,
      message_id: messageAndOTID,
      threading_id: utils.generateThreadingID(ctx.clientID),
      manual_retry_cnt: "0",
      thread_fbid: threadID,
    };

    // userID ভ্যালিডেশন এবং ফর্ম ডেটা বিল্ড
    userID.forEach((id, index) => {
      const idType = utils.getType(id);
      if (idType !== "Number" && idType !== "String") {
        throw new utils.CustomError({
          error: `Elements of userID should be of type Number or String and not ${idType}.`,
        });
      }
      form[`log_message_data[added_participants][${index}]`] = "fbid:" + id;
    });

    defaultFuncs
      .post("https://www.facebook.com/messaging/send/", ctx.jar, form)
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(function (resData) {
        if (!resData) {
          throw new utils.CustomError({ error: "Add to group failed." });
        }
        if (resData.error) {
          throw new utils.CustomError(resData);
        }
        return callback();
      })
      .catch(function (err) {
        utils.error("addUserToGroup", err);
        return callback(err);
      });

    return returnPromise;
  };
};
