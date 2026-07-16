"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function follow(senderID, boolean, callback) {
    let resolveFunc = () => {};
    let rejectFunc = () => {};
    const returnPromise = new Promise((resolve, reject) => {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    // কলব্যাক না থাকলে প্রমিজ রিজেক্ট/রিসলভ সেট করা
    if (typeof callback !== "function") {
      callback = (err, data) => {
        if (err) return rejectFunc(err);
        resolveFunc(data);
      };
    }

    // ভেরিয়েবল নির্ধারণ (ফলো বনাম আনফলো লজিক)
    const friendlyName = boolean ? "CometUserFollowMutation" : "CometUserUnfollowMutation";
    const inputPayload = boolean 
      ? {
          attribution_id_v2: "ProfileCometTimelineListViewRoot.react,comet.profile.timeline.list,via_cold_start,1717249218695,723451,250100865708545,,",
          is_tracking_encrypted: true,
          subscribe_location: "PROFILE",
          subscribee_id: senderID,
          tracking: null,
          actor_id: ctx.userID,
          client_mutation_id: "1",
        }
      : {
          attribution_id_v2: "ProfileCometTimelineListViewRoot.react,comet.profile.timeline.list,tap_search_bar,1717294006136,602597,250100865708545,,",
          is_tracking_encrypted: true,
          subscribe_location: "PROFILE",
          tracking: null,
          unsubscribee_id: senderID,
          actor_id: ctx.userID,
          client_mutation_id: "10",
        };

    const variablesPayload = boolean 
      ? { input: inputPayload, scale: 1 }
      : { action_render_location: "WWW_COMET_FRIEND_MENU", input: inputPayload, scale: 1 };

    const form = {
      av: ctx.userID,
      fb_api_req_friendly_name: friendlyName,
      fb_api_caller_class: "RelayModern",
      doc_id: "25472099855769847",
      variables: JSON.stringify(variablesPayload),
    };

    // প্রপার সেশন জারের সাথে ফেসবুক গ্রাফকিউএল-এ রিকোয়েস্ট পাঠানো হচ্ছে
    defaultFuncs
      .post("https://www.facebook.com/api/graphql/", ctx.jar, form)
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then((resData) => {
        if (resData.errors) throw resData;
        return callback(null, resData);
      })
      .catch((err) => {
        utils.error("follow", err);
        return callback(err);
      });

    return returnPromise;
  };
};
