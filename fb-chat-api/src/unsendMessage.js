"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function unsendMessage(messageID, callback) {
    let resolveFunc = function () {};
    let rejectFunc = function () {};
    const returnPromise = new Promise(function (resolve, reject) {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    if (!callback) {
      callback = function (err, data) {
        if (err) {
          return rejectFunc(err);
        }
        resolveFunc(data);
      };
    }

    if (!messageID) {
      return callback({ error: "unsendMessage: messageID is required." });
    }

    const form = {
      message_id: messageID.toString(),
    };

    defaultFuncs
      .post("https://www.facebook.com/messaging/unsend_message/", ctx.jar, form)
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(function (resData) {
        if (!resData) {
          throw { error: "unsendMessage returned empty response." };
        }
        if (resData.error) {
          throw resData;
        }

        return callback(null, resData);
      })
      .catch(function (err) {
        utils.error("unsendMessage", err);
        return callback(err);
      });

    return returnPromise;
  };
};
