"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function changeBlockedStatus(userID, block, callback) {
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

    // ব্লক স্টেটাসের ওপর ভিত্তি করে এন্ডপয়েন্ট পাথ নির্ধারণ
    const endpointAction = block ? "" : "un";

    defaultFuncs
      .post(
        `https://www.facebook.com/messaging/${endpointAction}block_messages/`,
        ctx.jar,
        { fbid: userID }
      )
      .then(utils.saveCookies(ctx.jar))
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(function (resData) {
        if (resData.error) {
          throw resData;
        }
        return callback();
      })
      .catch(function (err) {
        utils.error("changeBlockedStatus", err);
        return callback(err);
      });

    return returnPromise;
  };
};
