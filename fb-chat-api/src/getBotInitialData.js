"use strict";

const utils = require("../utils");

module.exports = (defaultFuncs, api, ctx) => {
  return function getAccountInfo(callback) {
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

    utils.log("Fetching account info...");

    // ফেসবুক প্রোফাইল পেজ থেকে সোর্স কোড নিয়ে আসা হচ্ছে
    api.httpGet(`https://www.facebook.com/profile.php?id=${ctx.userID}`, null, {
      customUserAgent: utils.windowsUserAgent
    }, (err, data) => {
      // বাগ ফিক্স: অ্যাসিনক্রোনাস ব্লকে সরাসরি throw করার বদলে কলব্যাকে এরর পাঠানো হচ্ছে
      if (err) {
        return callback(err);
      }

      // সোর্স কোড থেকে CurrentUserInitialData ম্যাচ করা হচ্ছে
      const profileMatch = data.match(/"CurrentUserInitialData",\[\],\{(.*?)\},(.*?)\]/);
      
      if (profileMatch && profileMatch[1]) {
        try {
          const accountJson = JSON.parse(`{${profileMatch[1]}}`);
          
          // প্রপার্টি ফরম্যাটিং
          accountJson.name = accountJson.NAME;
          accountJson.uid = accountJson.USER_ID;
          
          delete accountJson.NAME;
          delete accountJson.USER_ID;

          return callback(null, { ...accountJson });
        } catch (parseError) {
          return callback(parseError);
        }
      } else {
        return callback(null, { 
          error: "Something went wrong. Maybe its possible that it has a limitation due to spam requests. You can try again later." 
        });
      }
    }, true);

    return returnPromise;
  };
};
