"use strict";

var utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
  return function stopListenMqtt(callback) {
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
      return callback(new Error("Not connected to MQTT"));
    }

    utils.log("stopListenMqtt", "Stopping...");

    try {
      ctx.mqttClient.unsubscribe("/webrtc");
      ctx.mqttClient.unsubscribe("/rtc_multi");
      ctx.mqttClient.unsubscribe("/onevc");
      ctx.mqttClient.publish("/browser_close", "{}");
      
      ctx.mqttClient.end(false, function (...data) {
        utils.log("stopListenMqtt", "Stopped");
        ctx.mqttClient = null;
        return callback(null, data);
      });
    } catch (err) {
      utils.error("stopListenMqtt", err);
      return callback(err);
    }

    return returnPromise;
  };
};
