"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function changeThreadColor(color, threadID, callback) {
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

    // কালার ভ্যালিডেশন এবং ফরম্যাটিং (Bug Fix)
    let validatedColor = color;
    if (color !== null && color !== undefined) {
      validatedColor = !isNaN(color) ? color.toString().toLowerCase() : color.toLowerCase();
    }

    const form = {
      dpr: 1,
      queries: JSON.stringify({
        o0: {
          doc_id: "1727493033983591",
          query_params: {
            data: {
              actor_id: ctx.userID,
              client_mutation_id: "0",
              source: "SETTINGS",
              theme_id: validatedColor,
              thread_id: threadID,
            },
          },
        },
      }),
    };

    defaultFuncs
      .post("https://www.facebook.com/api/graphqlbatch/", ctx.jar, form)
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(function (resData) {
        // এরর রেজাল্ট চেক করা হচ্ছে
        if (resData[resData.length - 1]?.error_results > 0) {
          throw new utils.CustomError(resData[0].o0.errors);
        }
        return callback();
      })
      .catch(function (err) {
        utils.error("changeThreadColor", err);
        return callback(err);
      });

    return returnPromise;
  };
};
