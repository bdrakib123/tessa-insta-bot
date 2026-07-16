"use strict";

const utils = require("../utils");

// সার্চ রেজাল্টের ডাটা ফরম্যাট করার হেল্পার ফাংশন
function formatData(data) {
  return {
    userID: data.uid ? utils.formatID(data.uid.toString()) : null,
    photoUrl: data.photo,
    indexRank: data.index_rank,
    name: data.text,
    isVerified: data.is_verified,
    profileUrl: data.path,
    category: data.category,
    score: data.score,
    type: data.type,
  };
}

module.exports = function (defaultFuncs, api, ctx) {
  return function getUserID(name, callback) {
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
      value: name.toLowerCase(),
      viewer: ctx.userID,
      rsp: "search",
      context: "search",
      path: "/home.php",
      request_id: utils.getGUID(),
    };

    defaultFuncs
      .get("https://www.facebook.com/ajax/typeahead/search.php", ctx.jar, form)
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(resData => {
        if (resData.error) {
          throw resData;
        }

        // অপশনাল চেইনিং ব্যবহার করে ক্র্যাশ সেফটি নিশ্চিত করা হলো
        const entries = resData.payload?.entries || [];

        callback(null, entries.map(formatData));
      })
      .catch(err => {
        utils.error("getUserID", err);
        return callback(err);
      });

    return returnPromise;
  };
};
