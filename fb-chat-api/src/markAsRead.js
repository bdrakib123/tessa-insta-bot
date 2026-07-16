"use strict";

const utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return async function markAsRead(threadID, read, callback) {
    // আর্গুমেন্ট শিফটিং ও ডিফল্ট ভ্যালু সেটআপ
    if (utils.getType(read) === "Function" || utils.getType(read) === "AsyncFunction") {
      callback = read;
      read = true;
    }
    
    read = read === undefined ? true : read;
    callback = callback || (() => {});

    // পেজ আইডি থাকলে HTTP রিকোয়েস্ট (Legacy method)
    if (typeof ctx.globalOptions.pageID !== "undefined") {
      const form = {
        source: "PagesManagerMessagesInterface",
        request_user_id: ctx.globalOptions.pageID,
        [`ids[${threadID}]`]: read,
        watermarkTimestamp: Date.now(),
        shouldSendReadReceipt: true,
        commerce_last_message_type: ""
      };

      try {
        const resData = await defaultFuncs
          .post("https://www.facebook.com/ajax/mercury/change_read_status.php", ctx.jar, form)
          .then(utils.saveCookies(ctx.jar))
          .then(utils.parseAndCheckLogin(ctx, defaultFuncs));

        if (resData?.error) {
          throw resData.error;
        }

        callback();
        return null;
      } catch (err) {
        utils.error("markAsRead", err);
        callback(err);
        return err;
      }
    } 
    // MQTT এর মাধ্যমে রিড রিকোয়েস্ট (Modern method)
    else {
      try {
        if (!ctx.mqttClient) {
          throw { error: "You can only use this function after you start listening." };
        }

        await new Promise((resolve, reject) => {
          ctx.mqttClient.publish(
            "/mark_thread",
            JSON.stringify({
              threadID,
              mark: "read",
              state: read,
            }),
            { qos: 1, retain: false },
            (err) => (err ? reject(err) : resolve())
          );
        });

        callback();
        return null;
      } catch (err) {
        utils.error("markAsRead", err);
        callback(err);
        return err;
      }
    }
  };
};
