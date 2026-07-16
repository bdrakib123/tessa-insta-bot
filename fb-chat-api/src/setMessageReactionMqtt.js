'use strict';

const utils = require('../utils');

module.exports = function (defaultFuncs, api, ctx) {
  return function setMessageReactionMqtt(reaction, messageID, threadID, callback) {
    // safe callback check
    if (typeof callback !== 'function') {
      callback = function () {};
    }

    if (!ctx.mqttClient) {
      return callback({ error: 'Not connected to MQTT' });
    }

    if (!messageID || !threadID) {
      return callback({ error: 'messageID and threadID are required.' });
    }

    ctx.wsReqNumber += 1;
    ctx.wsTaskNumber += 1;

    const taskPayload = {
      thread_key: threadID.toString(),
      timestamp_ms: Date.now(),
      message_id: messageID.toString(),
      reaction: reaction || "", // reaction খালি হলে রিমুভ হবে
      actor_id: ctx.userID.toString(),
      reaction_style: null,
      sync_group: 1,
      send_attribution: Math.random() < 0.5 ? 65537 : 524289
    };

    const task = {
      failure_count: null,
      label: '29',
      payload: JSON.stringify(taskPayload),
      queue_name: JSON.stringify(['reaction', messageID.toString()]),
      task_id: ctx.wsTaskNumber,
    };

    const content = {
      app_id: '2220391788200892',
      payload: JSON.stringify({
        data_trace_id: null,
        epoch_id: parseInt(utils.generateOfflineThreadingID()),
        tasks: [task],
        version_id: '7158486590867448',
      }),
      request_id: ctx.wsReqNumber,
      type: 3,
    };

    if (ctx.reqCallbacks) {
      ctx.reqCallbacks[ctx.wsReqNumber] = callback;
    }

    ctx.mqttClient.publish(
      '/ls_req', 
      JSON.stringify(content), 
      { qos: 1, retain: false }, 
      function (err, data) {
        if (err) {
          utils.error("setMessageReactionMqtt", err);
          return callback(err);
        }
        // যদি reqCallbacks রেজিস্টার্ড না থাকে, তবে পাবলিশের সাথে সাথে কলব্যাক ফায়ার করবে
        if (!ctx.reqCallbacks) {
          callback(null, data);
        }
      }
    );
  };
};
