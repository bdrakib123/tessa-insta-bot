"use strict";

const { generateOfflineThreadingID, getGUID } = require("../utils.js");

// নিরাপদ ফাংশন চেকিং (আগের Reflect.apply বাগটি ফিক্স করা হয়েছে)
function isCallable(func) {
  return typeof func === "function";
}

module.exports = function (defaultFuncs, api, ctx) {
  return function changeBlockedStatusMqtt(userID, status, type, callback) {
    if (!ctx.mqttClient) {
      throw new Error("Not connected to MQTT");
    }

    ctx.wsReqNumber += 1;
    ctx.wsTaskNumber += 1;

    let userBlockAction;

    // টাইপ ও স্টেটাসের ওপর ভিত্তি করে অ্যাকশন আইডি নির্ধারণ
    if (type === "messenger") {
      userBlockAction = status ? 1 : 0; // 1 = Block, 0 = Unblock
    } else if (type === "facebook") {
      userBlockAction = status ? 3 : 2; // 3 = Block, 2 = Unblock
    } else {
      throw new Error("Invalid type");
    }

    const taskPayload = {
      blockee_id: userID,
      request_id: getGUID(),
      user_block_action: userBlockAction,
    };

    const task = {
      failure_count: null,
      label: "334",
      payload: JSON.stringify(taskPayload),
      queue_name: "native_sync_block",
      task_id: ctx.wsTaskNumber,
    };

    const content = {
      app_id: "2220391788200892",
      payload: JSON.stringify({
        tasks: [task],
        epoch_id: parseInt(generateOfflineThreadingID(), 10), // radix 10 যোগ করা হয়েছে সেফটির জন্য
        version_id: "25393437286970779",
      }),
      request_id: ctx.wsReqNumber,
      type: 3,
    };

    if (isCallable(callback)) {
      ctx.reqCallbacks[ctx.wsReqNumber] = callback;
    }

    // MQTT ব্রোকারে রিকোয়েস্ট পাবলিশ করা হচ্ছে
    ctx.mqttClient.publish("/ls_req", JSON.stringify(content), {
      qos: 1,
      retain: false,
    });
  };
};
