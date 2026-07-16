"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function changeCover(image, callback) {
    let cb;
    const rt = new Promise((resolve, reject) => {
      cb = (error, url) => (error ? reject(error) : resolve(url));
    });

    if (typeof image === "function") {
      callback = image;
      image = null;
    }
    
    if (typeof callback === "function") {
      cb = callback;
    }

    // ইমেজ রিডেবল স্ট্রিম কিনা তা চেক করা হচ্ছে
    if (!utils.isReadableStream(image)) {
      const error = "image should be a readable stream, not " + utils.getType(image);
      utils.error("changeCover", error);
      cb(error);
      return rt;
    }

    // অ্যাসিনক্রোনাস কাজগুলো প্রপারলি হ্যান্ডেল করার জন্য IIFE async ফাংশন
    (async () => {
      try {
        // ১. কভার ফটো ফেসবুকে আপলোড করা
        const uploadRes = await defaultFuncs.postFormData(
          "https://www.facebook.com/profile/picture/upload/",
          ctx.jar,
          {
            profile_id: ctx.userID,
            photo_source: 57,
            av: ctx.userID,
            file: image,
          }
        );

        const checkedUpload = utils.parseAndCheckLogin(ctx, defaultFuncs)(uploadRes);
        if (checkedUpload.error || checkedUpload.errors || !checkedUpload.payload) {
          throw checkedUpload;
        }

        // ২. গ্রাফকিউএল মিউটেশন ভেরিয়েবল রেডি করা
        const timestamp = Date.now();
        const vari = {
          input: {
            attribution_id_v2: `ProfileCometCollectionRoot.react,comet.profile.collection.photos_by,unexpected,${timestamp},770083,,;ProfileCometCollectionRoot.react,comet.profile.collection.photos_albums,unexpected,${timestamp},470774,,;ProfileCometCollectionRoot.react,comet.profile.collection.photos,unexpected,${timestamp},94740,,;ProfileCometCollectionRoot.react,comet.profile.collection.saved_reels_on_profile,unexpected,${timestamp},89669,,;ProfileCometCollectionRoot.react,comet.profile.collection.reels_tab,unexpected,${timestamp},152201,,`,
            cover_photo_id: checkedUpload.payload.fbid,
            focus: { x: 0.5, y: 1 },
            target_user_id: ctx.userID,
            actor_id: ctx.userID,
            client_mutation_id: Math.round(Math.random() * 19).toString(),
          },
          scale: 1,
          contextualProfileContext: null,
        };

        // ৩. ফেসবুক গ্রাফকিউএল এন্ডপয়েন্টে কভার আপডেট রিকোয়েস্ট পাঠানো
        const mutationRes = await defaultFuncs.post(
          "https://www.facebook.com/api/graphql",
          ctx.jar,
          {
            doc_id: 8247793861913071,
            server_timestamps: true,
            fb_api_req_friendly_name: "ProfileCometCoverPhotoUpdateMutation",
            variables: JSON.stringify(vari),
          }
        );

        const checkedMutation = utils.parseAndCheckLogin(ctx, defaultFuncs)(mutationRes);
        if (checkedMutation.errors) {
          throw checkedMutation;
        }

        // সফল হলে নতুন কভার ফটোর URL রিটার্ন করা হচ্ছে
        const coverUrl = checkedMutation.data.user_update_cover_photo.user.cover_photo.photo.url;
        return cb(null, coverUrl);
      } catch (err) {
        utils.error("changeCover", err);
        return cb(err);
      }
    })();

    return rt;
  };
};
