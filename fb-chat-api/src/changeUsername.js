'use strict';

var utils = require('../utils');

module.exports = function (defaultFuncs, api, ctx) {
  return function changeUsername(username, callback) {
    var resolveFunc = function () {};
    var rejectFunc = function () {};
    var returnPromise = new Promise(function (resolve, reject) {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    // কলব্যাক ডিফাইন করা না থাকলে প্রমিজ হ্যান্ডলার সেট করা হচ্ছে
    if (typeof callback !== 'function') {
      callback = function (err, data) {
        if (err) {
          return rejectFunc(err);
        }
        resolveFunc(data);
      };
    }

    // প্রথম প্যারামিটার হিসেবে ভুলবশত ফাংশন পাস করলে তা হ্যান্ডেল করা
    if (typeof username === 'function') {
      var errorMsg = 'username must be a string, and not ' + utils.getType(username);
      utils.error('changeUsername', errorMsg);
      return username({ error: errorMsg });
    }

    if (typeof username !== 'string') {
      var errorMsg = 'username must be a string, and not ' + utils.getType(username);
      utils.error('changeUsername', errorMsg);
      return callback({ error: errorMsg });
    }

    var form = {
      fb_api_caller_class: 'RelayModern',
      fb_api_req_friendly_name: 'useFXIMUpdateUsernameMutation',
      variables: JSON.stringify({
        client_mutation_id: utils.getGUID(),
        family_device_id: "device_id_fetch_datr",
        identity_ids: [ctx.userID.toString()],
        username: username,
        interface: "FB_WEB"
      }),
      server_timestamps: true,
      doc_id: "5737739449613305" // doc_id সাধারণত স্ট্রিং হিসেবে নিরাপদ
    };

    defaultFuncs
      .post('https://accountscenter.facebook.com/api/graphql/', ctx.jar, form, null, null, {
        Origin: 'https://accountscenter.facebook.com',
        Referer: `https://accountscenter.facebook.com/profiles/${ctx.userID}/username/?entrypoint=fb_account_center`
      })
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(function (res) {
        if (!res) {
          throw { error: "changeUsername returned empty response." };
        }
        if (res.errors) {
          throw res;
        }
        
        // রেসপন্স ডাটার ভেতরের এরর অবজেক্ট সেফলি চেক করা
        var updateResult = res.data && res.data.fxim_update_identity_username;
        if (updateResult && updateResult.error) {
          throw updateResult.error;
        }
        
        return callback(null, res);
      })
      .catch(function (err) {
        utils.error('changeUsername', err);
        return callback(err);
      });
    
    return returnPromise;
  };
};
