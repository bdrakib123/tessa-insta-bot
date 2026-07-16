"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function getThreadList(start, end, type, callback) {
    // প্রমিজ সাপোর্ট অ্যাড করার জন্য হ্যান্ডলার তৈরি
    let resolveFunc = () => {};
    let rejectFunc = () => {};
    const returnPromise = new Promise((resolve, reject) => {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    // আর্গুমেন্ট শিফটিং এবং কলব্যাক ডিটেকশন
    if (typeof type === "function") {
      callback = type;
      type = "inbox";
    }
    
    if (!callback && typeof end === "function") {
      callback = end;
      end = start + 20;
      type = "inbox";
    }

    if (!callback) {
      callback = (err, data) => {
        if (err) return rejectFunc(err);
        resolveFunc(data);
      };
    }

    // টাইপ ও রেঞ্জ ভ্যালিডেশন
    if (typeof start !== "number" || typeof end !== "number") {
      return callback({ error: "getThreadList: start and end must be numbers." });
    }

    type = type || "inbox";
    if (type === "archived") {
      type = "action:archived";
    } else if (type !== "inbox" && type !== "pending" && type !== "other" && type !== "action:archived") {
      return callback({
        error: "type can only be one of the following: inbox, pending, archived, other",
      });
    }

    if (end <= start) {
      end = start + 20;
    }

    const form = {
      client: "mercury"
    };

    form[`${type}[offset]`] = start;
    form[`${type}[limit]`] = end - start;

    if (ctx.globalOptions.pageID) {
      form.request_user_id = ctx.globalOptions.pageID;
    }

    defaultFuncs
      .post(
        "https://www.facebook.com/ajax/mercury/threadlist_info.php",
        ctx.jar,
        form
      )
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(resData => {
        if (resData.error) {
          throw resData;
        }
        return callback(
          null,
          (resData.payload?.threads || []).map(utils.formatThread)
        );
      })
      .catch(err => {
        utils.error("getThreadList", err);
        return callback(err);
      });

    return returnPromise;
  };
};
