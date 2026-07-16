"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function getThreadHistory(threadID, amount, timestamp, callback) {
    let resolveFunc = () => {};
    let rejectFunc = () => {};
    
    const returnPromise = new Promise((resolve, reject) => {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    // কলব্যাক না থাকলে প্রমিজ হ্যান্ডলার সেট করা হচ্ছে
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
    api.getUserInfo(threadID, (err, res) => {
      if (err) {
        return callback(err);
      }
      
      const key = Object.keys(res).length > 0 ? "user_ids" : "thread_fbids";
      form[`messages[${key}][${threadID}][offset]`] = 0;
      form[`messages[${key}][${threadID}][timestamp]`] = timestamp;
      form[`messages[${key}][${threadID}][limit]`] = amount;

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
            throw { error: "Could not retrieve thread history." };
          }

          // কোনো মেসেজ হিস্ট্রি না থাকলে খালি অ্যারে দিয়ে ক্র্যাশ আটকানো হচ্ছে
          if (!resData.payload.actions) {
            resData.payload.actions = [];
          }

          const userIDs = {};
          resData.payload.actions.forEach(v => {
            userIDs[v.author.split(":").pop()] = "";
          });

          // মেসেজদাতাদের নাম বের করার জন্য সবার ইউজার ইনফো ফেচ করা হচ্ছে
          api.getUserInfo(Object.keys(userIDs), (err, data) => {
            if (err) return callback(err);

            resData.payload.actions.forEach(v => {
              const senderID = v.author.split(":").pop();
              const sender = data[senderID];
              
              v.sender_name = sender ? sender.name : "Facebook User";
              v.sender_fbid = v.author;
              delete v.author;
            });

            callback(
              null,
              resData.payload.actions.map(utils.formatHistoryMessage)
            );
          });
        })
        .catch(err => {
          utils.error("getThreadHistory", err);
          return callback(err);
        });
    });

    return returnPromise;
  };
};
