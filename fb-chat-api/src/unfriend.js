"use strict";

var utils = require("../utils");

module.exports = function(defaultFuncs, api, ctx) {
  return function unFriend(userID, callback) {
    var resolveFunc = function(){};
    var rejectFunc = function(){};
    var returnPromise = new Promise(function (resolve, reject) {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    if (!callback) {
      callback = function (err, data) {
        if (err) {
          return rejectFunc(err);
        }
        resolveFunc(data);
      };
    }

    if (!userID) {
      return callback({ error: "unFriend: userID is required." });
    }

    var form = {
      uid: userID.toString(),
      unref: "bd_friends_tab",
      floc: "friends_tab",
      "nctr[_mod]": "pagelet_timeline_app_collection_" + ctx.userID + ":2356318349:2"
    };

    defaultFuncs
      .post(
        "https://www.facebook.com/ajax/profile/removefriendconfirm.php",
        ctx.jar,
        form
      )
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(function(resData) {
        if (!resData) {
          throw { error: "unFriend returned empty response." };
        }
        if (resData.error) {
          throw resData;
        }

        return callback(null, resData);
      })
      .catch(function(err) {
        utils.error("unFriend", err);
        return callback(err);
      });

    return returnPromise;
  };
};
