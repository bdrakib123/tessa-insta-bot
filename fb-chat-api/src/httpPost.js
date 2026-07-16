"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function httpPost(url, form, customHeader, callback, notAPI) {
    let resolveFunc = () => {};
    let rejectFunc = () => {};

    const returnPromise = new Promise((resolve, reject) => {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    // আর্গুমেন্ট শিফটিং লজিক অপ্টিমাইজেশন
    const formType = utils.getType(form);
    if (formType === "Function" || formType === "AsyncFunction") {
      callback = form;
      form = {};
    }

    const headerType = utils.getType(customHeader);
    if (headerType === "Function" || headerType === "AsyncFunction") {
      callback = customHeader;
      customHeader = {};
    }

    customHeader = customHeader || {};

    if (!callback) {
      callback = (err, data) => {
        if (err) return rejectFunc(err);
        resolveFunc(data);
      };
    }

    // রিকোয়েস্ট মেথড ডিসিশন (API নাকি সাধারণ POST রিকোয়েস্ট)
    const requestPromise = notAPI
      ? utils.post(url, ctx.jar, form, ctx.globalOptions, ctx, customHeader)
      : defaultFuncs.post(url, ctx.jar, form, {}, customHeader);

    requestPromise
      .then(resData => {
        callback(null, resData.body.toString());
      })
      .catch(err => {
        utils.error("httpPost", err);
        return callback(err);
      });

    return returnPromise;
  };
};
