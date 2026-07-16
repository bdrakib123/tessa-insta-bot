"use strict";

const utils = require("../utils");
const EventEmitter = require("node:events");

// নোটিফিকেশন ডাটা ফরম্যাট করার হেল্পার ফাংশন
function format(res, globalCallback) {
  const checkMinutes = (date_1, date_2) => {
    const ms_1 = date_1.getTime();
    const ms_2 = date_2.getTime();
    return Math.ceil((ms_2 - ms_1) / (60 * 1000));
  };

  const edges = res?.notifications_page?.edges || [];

  for (const index of edges) {
    if (index.node?.row_type !== "NOTIFICATION") continue;

    const notifData = index.node.notif;
    if (!notifData) continue;

    const timestamp = notifData.creation_time?.timestamp;
    
    // ১ মিনিটের মধ্যে আসা নোটিফিকেশনগুলো ফিল্টার করা হচ্ছে
    if (timestamp && checkMinutes(new Date(timestamp * 1000), new Date()) <= 1) {
      globalCallback(null, {
        // বাগ ফিক্স: res.node এর পরিবর্তে index.node (বা notifData) ব্যবহার করা হলো যেন ক্র্যাশ না করে
        id: notifData.id,
        noti_id: notifData.notif_id,
        body: notifData.body?.text || "",
        url: notifData.url,
        timestamp: timestamp * 1000
      });
    }
  }
}

module.exports = function (defaultFuncs, api, ctx) {
  let globalCallback, interval;

  function MessageRepeat() {
    interval = setInterval(() => {
      return defaultFuncs
        .post("https://www.facebook.com/api/graphql/", ctx.jar, {
          fb_api_req_friendly_name: "CometNotificationsRootQuery",
          doc_id: 6663491207045267,
          variables: JSON.stringify({
            count: 5,
            environment: "MAIN_SURFACE",
            filter_tokens: ["Cg8CZnQPA2FsbAE="],
            scale: 1
          }),
          server_timestamps: true
        })
        .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
        .then(res => {
          if (res.error || res.errors) {
            throw res;
          }
          return format(res.data?.viewer, globalCallback);
        })
        .catch(err => {
          utils.error("listenNotification", err);
          clearInterval(interval);
          interval = undefined;
          return globalCallback(err);
        });
    }, 60 * 1000);
  }

  return function notification(callback) {
    class MessageEmitter extends EventEmitter {
      stop() {
        globalCallback = () => {};

        if (interval) {
          clearInterval(interval);
          interval = undefined;
        }
        Message.emit("stop", new Date());
      }
    }

    const Message = new MessageEmitter();

    if (typeof callback === "function") {
      globalCallback = callback;
    } else {
      globalCallback = (error, message) => 
        error ? Message.emit("error", error) : Message.emit("message", message);
    }

    MessageRepeat();
    return Message;
  };
};
