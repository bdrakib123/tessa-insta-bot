"use strict";

var utils = require("../utils");
// @NethWs3Dev

module.exports = function (defaultFuncs, api, ctx) {
	let count_req = 0;

	return async function sendTypingIndicatorV2(sendTyping, threadID, callback) {
		if (typeof callback !== "function") {
			callback = function () {};
		}

		if (!threadID) {
			return callback({ error: "ThreadID is required." });
		}

		if (!ctx.mqttClient) {
			return callback({ error: "MQTT Client is not initialized." });
		}

		var wsContent = {
			app_id: 2220391788200892,
			payload: JSON.stringify({
				label: 3,
				payload: JSON.stringify({
					thread_key: threadID.toString(),
					is_group_thread: +(threadID.toString().length >= 16),
					is_typing: +sendTyping,
					attribution: 0
				}),
				version: 5849951561777440
			}),
			request_id: ++count_req,
			type: 4
		};

		try {
			await new Promise((resolve, reject) => {
				ctx.mqttClient.publish('/ls_req', JSON.stringify(wsContent), { qos: 1, retain: false }, (err, _packet) => {
					if (err) {
						reject(err);
					} else {
						resolve();
					}
				});
			});
			callback(null);
		} catch (err) {
			utils.error("sendTypingIndicatorV2", err);
			callback(err);
		}
	};
};
