"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function handleFriendRequest(userID, accept, callback) {
    if (utils.getType(accept) !== "Boolean") {
      throw {
        error: "Please pass a boolean as a second argument.",
      };
    }

    let resolveFunc = () => {};
    let rejectFunc = () => {};
    const returnPromise = new Promise((resolve, reject) => {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    if (!callback) {
      callback = (err, data) => {
        if (err) {
          return rejectFunc(err);
        }
        resolveFunc(data);
      };
    }

    const form = {
      viewer_id: ctx.userID,
      "frefs[0]": "jwl",
      floc: "friend_center_requests",
      ref: "/reqs.php",
      action: accept ? "confirm" : "reject",
    };

    defaultFuncs
      .post("https://www.facebook.com/requests/friends/ajax/", ctx.jar, form)
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(resData => {
        // এরর চেকিং ফিক্স করা হলো (error এবং err দুটোই কভার করা হয়েছে)
        const error = resData?.error || resData?.err;
        if (error) {
          throw { error };
        }

        return callback(null, true);
      })
      .catch(err => {
        utils.error("handleFriendRequest", err);
        return callback(err);
      });

    return returnPromise;
  };
};
