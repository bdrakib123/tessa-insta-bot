"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function createNewGroup(participantIDs, groupTitle, callback) {
    // groupTitle-এর জায়গায় ফাংশন পাস করলে তা কলব্যাক হিসেবে সেট হচ্ছে
    if (utils.getType(groupTitle) === "Function") {
      callback = groupTitle;
      groupTitle = null;
    }

    if (utils.getType(participantIDs) !== "Array") {
      throw { error: "createNewGroup: participantIDs should be an array." };
    }

    if (participantIDs.length < 2) {
      throw {
        error: "createNewGroup: participantIDs should have at least 2 IDs.",
      };
    }

    let resolveFunc = () => {};
    let rejectFunc = () => {};
    const returnPromise = new Promise((resolve, reject) => {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    if (!callback) {
      callback = function (err, threadID) {
        if (err) return rejectFunc(err);
        resolveFunc(threadID);
      };
    }

    // map() ব্যবহার করে দ্রুত এবং ক্লিন উপায়ে পার্টিসিপেন্ট অবজেক্ট অ্যারে তৈরি
    const pids = participantIDs.map(id => ({ fbid: id }));
    pids.push({ fbid: ctx.userID }); // বটের নিজের আইডি যুক্ত করা হলো

    const form = {
      fb_api_caller_class: "RelayModern",
      fb_api_req_friendly_name: "MessengerGroupCreateMutation",
      av: ctx.userID,
      doc_id: "577041672419534",
      variables: JSON.stringify({
        input: {
          entry_point: "jewel_new_group",
          actor_id: ctx.userID,
          participants: pids,
          client_mutation_id: Math.round(Math.random() * 1024).toString(),
          thread_settings: {
            name: groupTitle,
            joinable_mode: "PRIVATE",
            thread_image_fbid: null,
          },
        },
      }),
    };

    defaultFuncs
      .post("https://www.facebook.com/api/graphql/", ctx.jar, form)
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(function (resData) {
        if (resData.errors) {
          throw resData;
        }
        // সফলভাবে গ্রুপ তৈরি হলে নতুন থ্রেড আইডি (Thread ID) রিটার্ন করা হচ্ছে
        return callback(
          null,
          resData.data.messenger_group_thread_create.thread.thread_key.thread_fbid
        );
      })
      .catch(function (err) {
        utils.error("createNewGroup", err);
        return callback(err);
      });

    return returnPromise;
  };
};
