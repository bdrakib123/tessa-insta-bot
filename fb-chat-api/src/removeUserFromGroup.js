"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function removeUserFromGroup(userID, threadID, callback) {
    // ইনপুট ভ্যালিডেশন
    if (!callback && (utils.getType(threadID) === "Function" || utils.getType(threadID) === "AsyncFunction")) {
      throw { error: "Please pass a threadID as a second argument." };
    }
    
    if (utils.getType(threadID) !== "Number" && utils.getType(threadID) !== "String") {
      throw { error: `threadID should be Number or String, received ${utils.getType(threadID)}.` };
    }
    
    if (utils.getType(userID) !== "Number" && utils.getType(userID) !== "String") {
      throw { error: `userID should be Number or String, received ${utils.getType(userID)}.` };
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
      uid: userID,
      tid: threadID,
    };

    defaultFuncs
      .post("https://www.facebook.com/chat/remove_participants", ctx.jar, form)
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(resData => {
        if (!resData) {
          throw { error: "Remove from group failed." };
        }
        if (resData?.error) {
          throw resData;
        }

        return callback(null, true);
      })
      .catch(err => {
        utils.error("removeUserFromGroup", err);
        return callback(err);
      });

    return returnPromise;
  };
};
