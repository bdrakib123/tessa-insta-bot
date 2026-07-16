"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function changeAdminStatus(threadID, adminIDs, adminStatus, callback) {
    const threadIDType = utils.getType(threadID);
    const adminIDsType = utils.getType(adminIDs);
    const adminStatusType = utils.getType(adminStatus);

    if (threadIDType !== "String") {
      throw new utils.CustomError({
        error: "changeAdminStatus: threadID must be a string",
      });
    }

    if (adminIDsType === "String") {
      adminIDs = [adminIDs];
    } else if (utils.getType(adminIDs) !== "Array") { // রি-চেক করা হচ্ছে যদি স্ট্রিং না হয়
      throw new utils.CustomError({
        error: "changeAdminStatus: adminIDs must be an array or string",
      });
    }

    if (adminStatusType !== "Boolean") {
      throw new utils.CustomError({
        error: "changeAdminStatus: adminStatus must be a boolean", // বাগ ফিক্স করা হয়েছে
      });
    }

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

    const callbackType = utils.getType(callback);
    if (callbackType !== "Function" && callbackType !== "AsyncFunction") {
      throw new utils.CustomError({
        error: "changeAdminStatus: callback is not a function",
      });
    }

    const form = {
      thread_fbid: threadID,
      add: adminStatus,
    };

    // forEach ব্যবহার করে দ্রুত ফর্ম ডেটা রেডি করা হচ্ছে
    adminIDs.forEach((u, i) => {
      form[`admin_ids[${i}]`] = u;
    });

    defaultFuncs
      .post(
        "https://www.facebook.com/messaging/save_admins/?dpr=1",
        ctx.jar,
        form
      )
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(function (resData) {
        if (resData.error) {
          switch (resData.error) {
            case 1976004:
              throw new utils.CustomError({
                error: "Cannot alter admin status: you are not an admin.",
                rawResponse: resData,
              });
            case 1357031:
              throw new utils.CustomError({
                error: "Cannot alter admin status: this thread is not a group chat.",
                rawResponse: resData,
              });
            default:
              throw new utils.CustomError({
                error: "Cannot alter admin status: unknown error.",
                rawResponse: resData,
              });
          }
        }
        return callback();
      })
      .catch(function (err) {
        utils.error("changeAdminStatus", err);
        return callback(err);
      });

    return returnPromise;
  };
};
