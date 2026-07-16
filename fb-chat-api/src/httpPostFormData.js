"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function httpPostFormData(url, form, customHeader, callback, notAPI) {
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

    if (utils.getType(callback) === "Boolean") {
      notAPI = callback;
      callback = null;
    }

    if (!callback) {
      callback = (err, data) => {
        if (err) return rejectFunc(err);
        resolveFunc(data);
      };
    }

    // রিকোয়েস্ট মেথড ডিসিশন (API নাকি সাধারণ POST Form Data রিকোয়েস্ট)
    const requestPromise = notAPI
      ? utils.postFormData(url, ctx.jar, form, ctx.globalOptions, ctx, customHeader)
      : defaultFuncs.postFormData(url, ctx.jar, form, null, customHeader);

    requestPromise
      .then(resData => {
        callback(null, resData.body.toString());
      })
      .catch(err => {
        utils.error("httpPostFormData", err);
        return callback(err);
      });

    return returnPromise;
  };
};
