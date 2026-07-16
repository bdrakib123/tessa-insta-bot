"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function searchForThread(name, callback) {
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

    const tmpForm = {
      client: "web_messenger",
      query: name,
      offset: 0,
      limit: 21,
      index: "fbid",
    };

    defaultFuncs
      .post(
        "https://www.facebook.com/ajax/mercury/search_threads.php",
        ctx.jar,
        tmpForm,
      )
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(resData => {
        if (resData?.error) {
          throw resData;
        }
        
        const threads = resData?.payload?.mercury_payload?.threads;
        if (!threads || threads.length === 0) {
          return callback({ error: `Could not find thread named: ${name}` });
        }
        
        return callback(null, threads.map(utils.formatThread));
      })
      .catch(err => {
        utils.error("searchForThread", err);
        return callback(err);
      });

    return returnPromise;
  };
};
