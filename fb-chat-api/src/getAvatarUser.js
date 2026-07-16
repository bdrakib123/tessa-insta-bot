"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  
  // ইন্টারনাল হেল্পার ফাংশন: ইউজারের অ্যাভাটার ইউআরএল ফেচ করা
  function handleAvatar(userIDs, height, width) {
    let cb;
    const rtPromise = new Promise((resolve, reject) => {
      cb = (error, data) => (data ? resolve(data) : reject(error));
    });

    // map() ব্যবহার করে প্রতিটি ইউজারের জন্য গ্রাফ এপিআই রিকোয়েস্ট প্রমিজ তৈরি করা হচ্ছে
    const uploads = userIDs.map((v) => {
      return defaultFuncs
        .get(`https://graph.facebook.com/${v}/picture?height=${height}&width=${width}&redirect=false&access_token=${ctx.access_token}`, ctx.jar)
        .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
        .then((res) => ({
          userID: v,
          url: res?.data?.url || null
        }))
        .catch((err) => {
          // বাগ ফিক্স: কোনো নির্দিষ্ট আইডি এরর খেলে সম্পূর্ণ চেইন ব্রেক না করে নাল রিটার্ন করবে
          utils.error("getAvatarUser [Internal]", `Failed to fetch avatar for ${v}: ${err.message || err}`);
          return { userID: v, url: null };
        });
    });

    // Promise.all এর মাধ্যমে সব রিকোয়েস্ট একসাথে এক্সিকিউট করা হচ্ছে
    Promise.all(uploads)
      .then((res) => {
        const resultObj = res.reduce((Obj, { userID, url }) => {
          if (url) Obj[userID] = url; // শুধু ভ্যালিড ইউআরএলগুলো অবজেক্টে যোগ হবে
          return Obj;
        }, {});
        return cb(null, resultObj);
      })
      .catch((err) => cb(err));

    return rtPromise;
  }
  
  return function getAvatarUser(userIDs, size = [1500, 1500], callback) {
    let cb;
    const rtPromise = new Promise((resolve, reject) => {
      cb = (err, res) => (res ? resolve(res) : reject(err));
    });

    // সাইজ প্যারামিটার ফরম্যাটিং ও ভ্যালিডেশন
    if (typeof size === "string" || typeof size === "number") {
      size = [size, size];
    } else if (Array.isArray(size) && size.length === 1) {
      size = [size[0], size[0]];
    }

    if (typeof size === "function") {
      callback = size;
      size = [1500, 1500];
    }
    
    if (typeof callback === "function") {
      cb = callback;
    }
    
    if (!Array.isArray(userIDs)) {
      userIDs = [userIDs];
    }
    
    const [height, width] = size;
    
    // অ্যাক্সেস টোকেন চেক (EAAB টোকেন ছাড়া গ্রাফ এপিআই কাজ করবে না)
    if (!ctx.access_token) {
      utils.error("getAvatarUser", "Cant get access_token");
      cb("Cant get access_token");
      return rtPromise;
    }
    
    handleAvatar(userIDs, height, width)
      .then((res) => cb(null, res))
      .catch((err) => {
        utils.error("getAvatarUser", err);
        return cb(err);
      });

    return rtPromise;
  };
};
