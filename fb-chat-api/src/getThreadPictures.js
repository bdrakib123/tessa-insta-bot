"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function getThreadPictures(threadID, offset, limit, callback) {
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

    const initialForm = {
      thread_id: threadID,
      offset: offset,
      limit: limit,
    };

    defaultFuncs
      .post(
        "https://www.facebook.com/ajax/messaging/attachments/sharedphotos.php",
        ctx.jar,
        initialForm,
      )
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(resData => {
        if (resData.error) {
          throw resData;
        }
        
        // প্রতিটি ইমেজের জন্য আলাদা আলাদা রিকোয়েস্ট পাঠানো হচ্ছে
        return Promise.all(
          (resData.payload?.imagesData || []).map(image => {
            // বাগ ফিক্স: ভেতরের ফর্মকে লোকাল কনস্ট্যান্ট করা হলো যেন ডাটা ওভাররাইট না হয়
            const innerForm = {
              thread_id: threadID,
              image_id: image.fbid,
            };
            
            return defaultFuncs
              .post(
                "https://www.facebook.com/ajax/messaging/attachments/sharedphotos.php",
                ctx.jar,
                innerForm,
              )
              .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
              .then(innerResData => {
                if (innerResData.error) {
                  throw innerResData;
                }
                
                // অপশনাল চেইনিং ব্যবহার করে ক্র্যাশ সেফটি নিশ্চিত করা হলো
                const requireData = innerResData.jsmods?.require?.[0]?.[3]?.[1];
                if (!requireData) return null;

                const queryThreadID = requireData.query_metadata?.query_path?.[0]?.message_thread;
                const imageData = requireData.query_results?.[queryThreadID]?.message_images?.edges?.[0]?.node?.image2;
                
                return imageData;
              });
          }),
        );
      })
      .then(resData => {
        // নাল ভ্যালুগুলো ফিল্টার করে শুধু ভ্যালিড ইমেজ ডাটা পাঠানো হচ্ছে
        callback(null, resData.filter(img => img !== null));
      })
      .catch(err => {
        utils.error("Error in getThreadPictures", err);
        callback(err);
      });

    return returnPromise;
  };
};
