"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function handleMessageRequest(threadID, accept, callback) {
    if (utils.getType(accept) !== "Boolean") {
      throw {
        error: "Please pass a boolean as a second argument.",
      };
    }

    let resolveFunc = () => {};
    let rejectFunc = () => {};
    const returnPromise = new Promise((resolve, reject) => {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    if (!callback) {
      callback = (err, friendList) => {
        if (err) {
          return rejectFunc(err);
        }
        resolveFunc(friendList);
      };
    }

    const form = {
      client: "mercury",
    };

    if (utils.getType(threadID) !== "Array") {
      threadID = [threadID];
    }

    const messageBox = accept ? "inbox" : "other";

    // ওল্ড-স্কুল for লুপের জায়গায় মডার্ন forEach ব্যবহার করা হলো
    threadID.forEach((id, index) => {
      form[`${messageBox}[${index}]`] = id;
    });

    defaultFuncs
      .post(
        "https://www.facebook.com/ajax/mercury/move_thread.php",
        ctx.jar,
        form,
      )
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(resData => {
        if (resData.error) {
          throw resData;
        }

        return callback(null, true);
      })
      .catch(err => {
        utils.error("handleMessageRequest", err);
        return callback(err);
      });

    return returnPromise;
  };
};
