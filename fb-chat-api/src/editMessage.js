"use strict";


const utils = require("../utils.js");

// নিরাপদ ফাংশন চেকিং (Reflect.apply বাগ ফিক্স করা হয়েছে)
function canBeCalled(func) {
  return typeof func === "function";
}

/**
 * A function for editing bot's messages.
 * @param {string} text - The text with which the bot will edit its messages.
 * @param {string} messageID - The message ID of the message the bot will edit.
 * @param {Object} callback - Callback for the function.
 */
module.exports = function (defaultFuncs, api, ctx) {
  return function editMessage(text, messageID, callback) {
    if (!ctx.mqttClient) {
      throw new Error("Not connected to MQTT");
    }

    ctx.wsReqNumber += 1;
    ctx.wsTaskNumber += 1;

    const queryPayload = {
      message_id: messageID,
      text: text,
    };

    const query = {
      failure_count: null,
      label: "742",
      payload: JSON.stringify(queryPayload),
      queue_name: "edit_message",
      task_id: ctx.wsTaskNumber,
    };

    // utils অবজেক্ট থেকে সঠিক ফাংশনটি কল করা হচ্ছে এবং Radix 10 ব্যবহার করা হয়েছে
    const offlineThreadingID = utils.generateOfflineThreadingID 
      ? utils.generateOfflineThreadingID() 
      : utils.generateOfflineThreadingId();

    const context = {
      app_id: "2220391788200892",
      payload: JSON.stringify({
        data_trace_id: null,
        epoch_id: parseInt(offlineThreadingID, 10), // বাগ ফিক্স করা হয়েছে
        tasks: [query],
        version_id: "6903494529735864",
      }),
      request_id: ctx.wsReqNumber,
      type: 3,
    };

    if (canBeCalled(callback)) {
      ctx.reqCallbacks[ctx.wsReqNumber] = callback;
    }

    // MQTT ব্রোকারে লাইটস্পিড রিকোয়েস্ট পাঠানো হচ্ছে
    ctx.mqttClient.publish("/ls_req", JSON.stringify(context), {
      qos: 1,
      retain: false,
    });
  };
};
