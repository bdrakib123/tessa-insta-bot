"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function setTitle(newTitle, threadID, callback) {
    let resolveFunc = function () {};
    let rejectFunc = function () {};
    const returnPromise = new Promise(function (resolve, reject) {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    if (!callback) {
      if (
        utils.getType(threadID) === "Function" ||
        utils.getType(threadID) === "AsyncFunction"
      ) {
        callback = threadID;
        threadID = undefined;
      } else {
        callback = function (err, data) {
          if (err) {
            return rejectFunc(err);
          }
          resolveFunc(data);
        };
      }
    }

    if (!threadID) {
      return callback({ error: "Please pass a threadID as a second argument." });
    }

    const titleStr = newTitle !== null && newTitle !== undefined ? newTitle.toString() : "";
    const threadIDStr = threadID.toString();
    const messageAndOTID = utils.generateOfflineThreadingID();

    const form = {
      client: "mercury",
      action_type: "ma-type:log-message",
      author: "fbid:" + (ctx.userID),
      author_email: "",
      coordinates: "",
      timestamp: Date.now(),
      timestamp_absolute: "Today",
      timestamp_relative: utils.generateTimestampRelative(),
      timestamp_time_passed: "0",
      is_unread: false,
      is_cleared: false,
      is_forward: false,
      is_filtered_content: false,
      is_spoof_warning: false,
      source: "source:chat:web",
      "source_tags[0]": "source:chat",
      status: "0",
      offline_threading_id: messageAndOTID,
      message_id: messageAndOTID,
      threading_id: utils.generateThreadingID(ctx.clientID),
      manual_retry_cnt: "0",
      thread_fbid: threadIDStr,
      thread_name: titleStr,
      thread_id: threadIDStr,
      log_message_type: "log:thread-name",
    };

    defaultFuncs
      .post(
        "https://www.facebook.com/messaging/set_thread_name/",
        ctx.jar,
        form,
      )
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(function (resData) {
        if (!resData) {
          throw { error: "setTitle returned empty response." };
        }

        if (resData.error && resData.error === 1545012) {
          throw { error: "Cannot change chat title: Not member of chat." };
        }

        if (resData.error && resData.error === 1545003) {
          throw { error: "Cannot set title of single-user chat." };
        }

        if (resData.error) {
          throw resData;
        }

        return callback(null);
      })
      .catch(function (err) {
        utils.error("setTitle", err);
        return callback(err);
      });

    return returnPromise;
  };
};
