"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  
  // ইমেজ আপলোড করার ইন্টারনাল হেল্পার ফাংশন
  async function handleUpload(image) {
    const form = {
      images_only: "true",
      "attachment[]": image,
    };

    const resData = await defaultFuncs.postFormData(
      "https://upload.facebook.com/ajax/mercury/upload.php",
      ctx.jar,
      form,
      {}
    );
    
    const checkedData = utils.parseAndCheckLogin(ctx, defaultFuncs)(resData);
    if (checkedData.error) throw checkedData;

    return checkedData.payload.metadata[0];
  }

  return function changeGroupImage(image, threadID, callback) {
    const threadIDType = utils.getType(threadID);

    if (!callback && (threadIDType === "Function" || threadIDType === "AsyncFunction")) {
      throw { error: "please pass a threadID as a second argument." };
    }

    if (!utils.isReadableStream(image)) {
      throw { error: "please pass a readable stream as a first argument." };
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

    // অ্যাসিনক্রোনাস কাজগুলো প্রপারলি প্রসেস করার জন্য IIFE async ফাংশন
    (async () => {
      try {
        const messageAndOTID = utils.generateOfflineThreadingID();
        const form = {
          client: "mercury",
          action_type: "ma-type:log-message",
          author: "fbid:" + ctx.userID,
          author_email: "",
          ephemeral_ttl_mode: "0",
          is_filtered_content: false,
          is_filtered_content_account: false,
          is_filtered_content_bh: false,
          is_filtered_content_invalid_app: false,
          is_filtered_content_quasar: false,
          is_forward: false,
          is_spoof_warning: false,
          is_unread: false,
          log_message_type: "log:thread-image",
          manual_retry_cnt: "0",
          message_id: messageAndOTID,
          offline_threading_id: messageAndOTID,
          source: "source:chat:web",
          "source_tags[0]": "source:chat",
          status: "0",
          thread_fbid: threadID,
          thread_id: "",
          timestamp: Date.now(),
          timestamp_absolute: "Today",
          timestamp_relative: utils.generateTimestampRelative(),
          timestamp_time_passed: "0",
        };

        // ১. ইমেজ আপলোড করে মেটাডাটা নেওয়া হচ্ছে
        const uploadPayload = await handleUpload(image);

        form["thread_image_id"] = uploadPayload["image_id"];
        form["thread_id"] = threadID;

        // ২. চ্যাট গ্রুপের ইমেজ সেট করার রিকোয়েস্ট
        const resData = await defaultFuncs.post(
          "https://www.facebook.com/messaging/set_thread_image/",
          ctx.jar,
          form
        );

        const checkedResult = utils.parseAndCheckLogin(ctx, defaultFuncs)(resData);
        if (checkedResult.error) throw checkedResult;

        return callback();
      } catch (err) {
        utils.error("changeGroupImage", err);
        return callback(err);
      }
    })();

    return returnPromise;
  };
};
