"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function logout(callback) {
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

    const form = {
      pmid: "0",
    };

    defaultFuncs
      .post(
        "https://www.facebook.com/bluebar/modern_settings_menu/?help_type=364455653583099&show_contextual_help=1",
        ctx.jar,
        form,
      )
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(resData => {
        // অপশনাল চেইনিং ব্যবহার করে ক্র্যাশ সেফটি নিশ্চিত করা হলো
        const instances = resData?.jsmods?.instances?.[0]?.[2]?.[0] || [];
        const elem = instances.find(v => v.value === "logout");

        if (!elem) throw { error: "Logout element not found in settings." };

        const markupList = resData?.jsmods?.markup || [];
        const markupItem = markupList.find(v => v[0] === elem.markup.__m);
        
        if (!markupItem) throw { error: "Logout markup not found." };

        const html = markupItem[1].__html;

        const logoutForm = {
          fb_dtsg: utils.getFrom(html, '"fb_dtsg" value="', '"'),
          ref: utils.getFrom(html, '"ref" value="', '"'),
          h: utils.getFrom(html, '"h" value="', '"'),
        };

        return defaultFuncs
          .post("https://www.facebook.com/logout.php", ctx.jar, logoutForm)
          .then(utils.saveCookies(ctx.jar));
      })
      .then(res => {
        if (!res?.headers?.location) {
          throw { error: "An error occurred when logging out." };
        }

        return defaultFuncs
          .get(res.headers.location, ctx.jar)
          .then(utils.saveCookies(ctx.jar));
      })
      .then(() => {
        ctx.loggedIn = false;
        utils.log("logout", "Logged out successfully.");
        callback();
      })
      .catch(err => {
        utils.error("logout", err);
        return callback(err);
      });

    return returnPromise;
  };
};
