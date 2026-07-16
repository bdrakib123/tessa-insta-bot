"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function getAccess(authCode = "", callback) {
    let cb;
    const url = "https://business.facebook.com/";
    const Referer = url + "security/twofactor/reauth/?twofac_next=" + encodeURIComponent(url + "content_management") + "&type=avoid_bypass&app_id=0&save_device=0";
    
    const rt = new Promise((resolve, reject) => {
      cb = (error, token) => (token ? resolve(token) : reject(error));
    });

    // ইনপুট ওভারলোড হ্যান্ডেল করা হচ্ছে
    if (typeof authCode === "function") {
      callback = authCode;
      authCode = "";
    }
    if (typeof callback === "function") {
      cb = callback;
    }

    // অলরেডি টোকেন থাকলে নতুন করে রিকোয়েস্ট না পাঠিয়ে সরাসরি রিটার্ন করা হচ্ছে
    if (ctx.access_token) {
      cb(null, ctx.access_token);
      return rt;
    }

    utils
      .get(url + "content_management", ctx.jar, null, ctx.globalOptions, null, {
        noRef: true,
        Origin: url,
      })
      .then((res) => {
        const html = res.body;
        return utils.getFrom(html, '["LSD",[],{"token":"', '"}');
      })
      .then((lsd) => {
        
        // ২FA কোড সাবমিট করার ইন্টারনাল হেল্পার ফাংশন
        function submitCode(code) {
          let pCb;
          const rtPromise = new Promise((resolve) => {
            pCb = (error, token) => resolve(cb(error, token));
          });

          if (typeof code !== "string") {
            pCb({
              error: "submitCode",
              lerror: "code must be string",
              continue: submitCode,
            });
            return rtPromise;
          }

          defaultFuncs
            .post(
              url + "security/twofactor/reauth/enter/",
              ctx.jar,
              {
                approvals_code: code,
                save_device: true,
                lsd,
              },
              ctx.globalOptions,
              null,
              { Referer, Origin: url }
            )
            .then((res) => {
              const responseText = res.body.split(";").pop() || "{}";
              const { payload } = JSON.parse(responseText);
              
              if (payload && !payload.codeConfirmed) {
                throw {
                  error: "submitCode",
                  lerror: payload.message,
                  continue: submitCode,
                };
              }
              return;
            })
            .then(() => {
              return utils.get(url + "content_management", ctx.jar, null, ctx.globalOptions, null, { noRef: true });
            })
            .then((res) => {
              const html = res.body;
              const tokenExec = /"accessToken":"(\S+)","clientID":/g.exec(html);
              return [html, tokenExec];
            })
            .then((res) => {
              if (!res[1]) {
                throw {
                  error: "token-undefined",
                  htmlData: res[0],
                };
              }
              ctx.access_token = res[1][1];
              return pCb(null, res[1][1]);
            })
            .catch((err) => {
              utils.error("getAccess", err.error || err);
              return pCb(err);
            });

          return rtPromise;
        }

        const codeStr = authCode.toString();
        if (codeStr.length === 6 && !isNaN(codeStr)) {
          submitCode(codeStr);
        } else if (typeof callback === "function") {
          throw {
            error: "submitCode",
            continue: submitCode,
          };
        } else {
          throw {
            error: "authentication code must be string or number or callback must be a function to continue",
          };
        }
      })
      .catch((err) => {
        utils.error("getAccess", typeof callback === "function" ? err.error || err : err);
        return cb(err);
      });

    return rt;
  };
};
