"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function getThreadInfo(threadID, callback) {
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
      client: "mercury"
    };

    // ইউজার নাকি পেজ/গ্রুপ থ্রেড তা যাচাই করার জন্য ইউজার ইনফো ফেচ করা হচ্ছে
    api.getUserInfo(threadID, (err, userRes) => {
      if (err) {
        return callback(err);
      }
      
      const key = Object.keys(userRes).length > 0 ? "user_ids" : "thread_fbids";
      form[`threads[${key}][0]`] = threadID;

      // টাইপো ঠিক করা হলো: pageId -> pageID
      if (ctx.globalOptions.pageID) {
        form.request_user_id = ctx.globalOptions.pageID;
      }

      defaultFuncs
        .post(
          "https://www.facebook.com/ajax/mercury/thread_info.php",
          ctx.jar,
          form
        )
        .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
        .then(resData => {
          if (resData.error) {
            throw resData;
          } else if (!resData.payload) {
            throw { error: "Could not retrieve thread Info." };
          }
          
          const threadData = resData.payload.threads?.[0];
          const userData = userRes[threadID];

          if (threadData == null) {
            throw { error: "ThreadData is null" };
          }

          // থ্রেডের নাম ও ছবি ইউজার ডাটা অনুযায়ী আপডেট করা হচ্ছে
          threadData.name = userData?.name ?? threadData.name;
          threadData.image_src = userData?.thumbSrc ?? threadData.image_src;

          callback(null, utils.formatThread(threadData));
        })
        .catch(err => {
          utils.error("getThreadInfo", err);
          return callback(err);
        });
    });

    return returnPromise;
  };
};
