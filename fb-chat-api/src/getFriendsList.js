"use strict";

const utils = require("../utils");

// ফেসবুকের জেন্ডার কনস্ট্যান্টস ম্যাপিং
const GENDERS = {
  0: "unknown",
  1: "female_singular",
  2: "male_singular",
  3: "female_singular_guess",
  4: "male_singular_guess",
  5: "mixed",
  6: "neuter_singular",
  7: "unknown_singular",
  8: "female_plural",
  9: "male_plural",
  10: "neuter_plural",
  11: "unknown_plural",
};

// ফ্রেন্ড লিস্টের ডেটা ফরম্যাট করার হেল্পার ফাংশন
function formatData(obj) {
  return Object.keys(obj).map(key => {
    const user = obj[key];
    return {
      alternateName: user.alternateName,
      firstName: user.firstName,
      gender: GENDERS[user.gender] || "unknown",
      userID: utils.formatID(user.id.toString()),
      isFriend: !!user.is_friend, // ডাবল নেগেশন ব্যবহার করে ক্লিন ট্রু/ফলস কনভার্সন
      fullName: user.name,
      profilePicture: user.thumbSrc,
      type: user.type,
      profileUrl: user.uri,
      vanity: user.vanity,
      isBirthday: !!user.is_birthday,
    };
  });
}

module.exports = function (defaultFuncs, api, ctx) {
  return function getFriendsList(callback) {
    let resolveFunc = () => {};
    let rejectFunc = () => {};
    const returnPromise = new Promise((resolve, reject) => {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    if (!callback) {
      callback = (err, friendList) => {
        if (err) return rejectFunc(err);
        resolveFunc(friendList);
      };
    }

    defaultFuncs
      .postFormData(
        "https://www.facebook.com/chat/user_info_all",
        ctx.jar,
        {},
        { viewer: ctx.userID }
      )
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(resData => {
        if (!resData) {
          throw { error: "getFriendsList returned empty object." };
        }
        if (resData.error) {
          throw resData;
        }
        return callback(null, formatData(resData.payload));
      })
      .catch(err => {
        utils.error("getFriendsList", err);
        return callback(err);
      });

    return returnPromise;
  };
};
