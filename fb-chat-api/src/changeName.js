"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function changeName(input, format, callback) {
    let cb;
    const rt = new Promise((resolve, reject) => {
      cb = (error) => (error ? reject(error) : resolve());
    });

    // ইনপুট ওভারলোড হ্যান্ডেল করা হচ্ছে
    if (typeof input === "function") {
      callback = input;
      input = null;
    }
    
    if (typeof format === "function") {
      callback = format;
      format = "complete";
    }
    
    if (typeof callback === "function") {
      cb = callback;
    }

    // টাইপ ভ্যালিডেশন
    if (utils.getType(input) !== "Object") {
      const error = "name must be an object, not " + utils.getType(input);
      utils.error("changeName", error); // এখানে ওল্ড কোডের log বাগটি ফিক্স করা হয়েছে
      cb(error);
      return rt;
    }

    const { first_name, middle_name = "", last_name } = input;
    
    if (!first_name || !last_name) {
      utils.error("changeName", "name is not be accepted");
      cb("name is not be accepted");
      return rt;
    }

    // ফরম্যাট অনুযায়ী ফুল নেম জেনারেট করা
    const middlePart = middle_name !== "" ? middle_name + " " : "";
    let full_name = "";

    if (format === "complete") {
      full_name = `${last_name} ${middlePart}${first_name}`;
    } else if (format === "standard") {
      full_name = `${last_name} ${first_name}`;
    } else if (format === "reversed") {
      full_name = `${first_name} ${middlePart}${last_name}`;
    } else {
      full_name = `${last_name} ${middlePart}${first_name}`;
    }

    const form = {
      fb_api_caller_class: "RelayModern",
      fb_api_req_friendly_name: "useFXIMUpdateNameMutation",
      variables: JSON.stringify({
        client_mutation_id: utils.getGUID(),
        family_device_id: "device_id_fetch_datr",
        identity_ids: [ctx.userID],
        full_name,
        first_name,
        middle_name,
        last_name,
        interface: "FB_WEB",
      }),
      server_timestamps: true,
      doc_id: "5763510853763960",
    };

    // অ্যাসিনক্রোনাস রিকোয়েস্ট হ্যান্ডেল করার জন্য IIFE async ফাংশন
    (async () => {
      try {
        const res = await defaultFuncs.post(
          "https://accountscenter.facebook.com/api/graphql/",
          ctx.jar,
          form,
          null,
          null,
          {
            Origin: "https://accountscenter.facebook.com",
            Referer: `https://accountscenter.facebook.com/profiles/${ctx.userID}/name`,
          }
        );

        const checkedData = utils.parseAndCheckLogin(ctx, defaultFuncs)(res);

        if (checkedData.errors) {
          throw checkedData;
        } else if (checkedData.data?.fxim_update_identity_name?.error) {
          throw checkedData.data.fxim_update_identity_name.error;
        }

        return cb();
      } catch (err) {
        utils.error("changeName", err);
        return cb(err);
      }
    })();

    return rt;
  };
};
