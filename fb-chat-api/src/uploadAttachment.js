"use strict";

const utils = require("../utils");
// @NethWs3Dev

module.exports = function (defaultFuncs, api, ctx) {
  function upload(attachments, callback) {
    callback = callback || function () {};
    const uploads = [];

    // create an array of promises
    for (let i = 0; i < attachments.length; i++) {
      if (!utils.isReadableStream(attachments[i])) {
        // Use a standard microtask delay or immediate callback instead of throwing synchronously
        const errorMsg = "Attachment should be a readable stream and not " + utils.getType(attachments[i]) + ".";
        return callback({ error: errorMsg });
      }

      const form = {
        upload_1024: attachments[i],
        voice_clip: "true",
      };

      uploads.push(
        defaultFuncs
          .postFormData(
            "https://upload.facebook.com/ajax/mercury/upload.php",
            ctx.jar,
            form,
            {},
          )
          .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
          .then(function (resData) {
            if (!resData) {
              throw { error: "Upload returned empty response." };
            }
            if (resData.error) {
              throw resData;
            }

            // We have to return the data unformatted unless we want to change it
            // back in sendMessage.
            return resData.payload.metadata[0];
          }),
      );
    }

    // resolve all promises
    Promise.all(uploads)
      .then(function (resData) {
        callback(null, resData);
      })
      .catch(function (err) {
        utils.error("uploadAttachment", err);
        return callback(err);
      });
  }

  return function uploadAttachment(attachments, callback) {
    let resolveFunc = function () {};
    let rejectFunc = function () {};
    const returnPromise = new Promise(function (resolve, reject) {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    if (!callback) {
      callback = function (err, info) {
        if (err) {
          return rejectFunc(err);
        }
        resolveFunc(info);
      };
    }

    // safe input checking
    const isStream = utils.isReadableStream(attachments);
    const isArray = utils.getType(attachments) === "Array";

    if (!attachments || (!isStream && !isArray) || (isArray && attachments.length === 0)) {
      return callback({ error: "Please pass an attachment or an array of attachments." });
    }

    let normalizedAttachments = attachments;
    if (!isArray) {
      normalizedAttachments = [attachments];
    }

    upload(normalizedAttachments, (err, info) => {
      if (err) {
        return callback(err);
      }
      callback(null, info);
    });

    return returnPromise;
  };
};
