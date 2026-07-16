"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function resolvePhotoUrl(photoID, callback) {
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

    defaultFuncs
      .get("https://www.facebook.com/mercury/attachments/photo", ctx.jar, {
        photo_id: photoID,
      })
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(resData => {
        if (resData?.error) {
          throw resData;
        }

        // ক্র্যাশ এড়াতে সেফটি চেক
        const photoUrl = resData?.jsmods?.require?.[0]?.[3]?.[0];

        if (!photoUrl) {
          throw { error: "Could not resolve photo URL. The structure might have changed." };
        }

        return callback(null, photoUrl);
      })
      .catch(err => {
        utils.error("resolvePhotoUrl", err);
        return callback(err);
      });

    return returnPromise;
  };
};
