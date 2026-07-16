"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function changeBio(bio, publish, callback) {
    let resolveFunc = () => {};
    let rejectFunc = () => {};
    const returnPromise = new Promise((resolve, reject) => {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    const publishType = utils.getType(publish);
    const bioType = utils.getType(bio);

    // কলব্যাক হ্যান্ডেল করা হচ্ছে
    if (!callback) {
      if (publishType === "Function" || publishType === "AsyncFunction") {
        callback = publish;
        publish = false; // যেহেতু এটি আসলে কলব্যাক ছিল, তাই পাবলিশকে ডিফল্ট করা হলো
      } else {
        callback = function (err) {
          if (err) return rejectFunc(err);
          resolveFunc();
        };
      }
    }

    // টাইপ ভ্যালিডেশন ও ডিফল্ট ভ্যালু সেটআপ
    if (utils.getType(publish) !== "Boolean") {
      publish = false;
    }

    if (bioType !== "String") {
      bio = "";
      publish = false;
    }

    const form = {
      fb_api_caller_class: "RelayModern",
      fb_api_req_friendly_name: "ProfileCometSetBioMutation",
      doc_id: "2725043627607610",
      variables: JSON.stringify({
        input: {
          bio: bio,
          publish_bio_feed_story: publish,
          actor_id: ctx.userID,
          client_mutation_id: Math.round(Math.random() * 1024).toString(),
        },
        hasProfileTileViewID: false,
        profileTileViewID: null,
        scale: 1,
      }),
      av: ctx.userID,
    };

    defaultFuncs
      .post("https://www.facebook.com/api/graphql/", ctx.jar, form)
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(function (resData) {
        if (resData.errors) {
          throw resData;
        }
        return callback();
      })
      .catch(function (err) {
        utils.error("changeBio", err);
        return callback(err);
      });

    return returnPromise;
  };
};
