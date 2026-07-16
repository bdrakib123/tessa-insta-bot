"use strict";

var utils = require("../utils");

module.exports = function(defaultFuncs, api, ctx) {
  return function shareContact(text, senderID, threadID, callback) {
    var resolveFunc = function () {};
    var rejectFunc = function () {};
    const returnPromise = new Promise(function (resolve, reject) {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    if (!callback) {
      callback = function (err, data) {
        if (err) {
          return rejectFunc(err);
        }
        resolveFunc(data);
      };
    }

    if (!ctx.mqttClient) {
      return callback(new Error('Not connected to MQTT'));
    }

    if (!senderID || !threadID) {
      return callback({ error: "senderID and threadID are required." });
    }

    // safe initialization of request counters
    if (ctx.wsReqNumber === undefined || ctx.wsReqNumber === null) {
      ctx.wsReqNumber = 0;
    }
    if (ctx.wsTaskNumber === undefined || ctx.wsTaskNumber === null) {
      ctx.wsTaskNumber = 0;
    }

    ctx.wsReqNumber += 1;
    ctx.wsTaskNumber += 1;

    const queryPayload = {
      contact_id: senderID.toString(),
      sync_group: 1,
      text: text || "",
      thread_id: threadID.toString()
    };

    const query = {
      failure_count: null,
      label: '359',
      payload: JSON.stringify(queryPayload),
      queue_name: 'messenger_contact_sharing', // xma_open_contact_share
      task_id: Math.floor(Math.random() * 1001),
    };

    const context = {
      app_id: '2220391788200892',
      payload: {
        tasks: [query],
        epoch_id: parseInt(utils.generateOfflineThreadingID()),
        version_id: '7214102258676893',
      },
      request_id: ctx.wsReqNumber,
      type: 3,
    };

    context.payload = JSON.stringify(context.payload);

    // safe callback mapping to prevent crashes
    if (typeof callback === 'function') {
      if (!ctx.callback_Task) {
        ctx.callback_Task = {};
      }
      ctx.callback_Task[ctx.wsReqNumber] = { callback, type: "shareContact" };
      
      // also fallback to reqCallbacks if your bot utilizes it
      if (ctx.reqCallbacks) {
        ctx.reqCallbacks[ctx.wsReqNumber] = callback;
      }
    }

    ctx.mqttClient.publish(
      '/ls_req', 
      JSON.stringify(context), 
      { qos: 1, retain: false },
      function (err, data) {
        if (err) {
          utils.error("shareContact", err);
          return callback(err);
        }
        // If not using callback listeners in state, trigger immediately
        if (!ctx.callback_Task && !ctx.reqCallbacks) {
          callback(null, data);
        }
      }
    );

    return returnPromise;
  };
};
