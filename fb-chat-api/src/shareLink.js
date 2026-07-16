"use strict";

var utils = require("../utils");

module.exports = function (defaultFuncs, api, ctx) {
	return async function shareLink(text, url, threadID, callback) {
		var resolveFunc = function () {};
		var rejectFunc = function () {};
		var returnPromise = new Promise(function (resolve, reject) {
			resolveFunc = resolve;
			rejectFunc = reject;
		});

		if (!callback) {
			callback = function (err, data) {
				if (err) return rejectFunc(err);
				resolveFunc(data);
			};
		}

		if (!ctx.mqttClient) {
			return callback({ error: "Not connected to MQTT" });
		}

		if (!threadID) {
			return callback({ error: "ThreadID is required." });
		}

		if (!url) {
			return callback({ error: "URL is required." });
		}

		// safe initialization of request counters
		if (ctx.req_ID === undefined || ctx.req_ID === null) {
			ctx.req_ID = 0;
		}
		if (!ctx.callback_Task) {
			ctx.callback_Task = {};
		}

		const currentReqID = ++ctx.req_ID;
		const threadIDStr = threadID.toString();

		const payload = {
			"app_id": "2220391788200892",
			"payload": JSON.stringify({
				tasks: [{
					label: 46,
					payload: JSON.stringify({
						"otid": utils.generateOfflineThreadingID(),
						"source": 524289,
						"sync_group": 1,
						"send_type": 6,
						"mark_thread_read": 0,
						"url": url,
						"text": text || "",
						"thread_id": threadIDStr,
						"initiating_source": 0
					}),
					queue_name: threadIDStr,
					task_id: Math.floor(Math.random() * 1001),
					failure_count: null,
				}],
				epoch_id: parseInt(utils.generateOfflineThreadingID()),
				version_id: '7191105584331330',
			}),
			"request_id": currentReqID,
			"type": 3
		};

		ctx.callback_Task[currentReqID] = {
			callback,
			type: "shareLink"
		};

		// fallback trigger to reqCallbacks if used by the library
		if (ctx.reqCallbacks) {
			ctx.reqCallbacks[currentReqID] = callback;
		}

		ctx.mqttClient.publish(
			'/ls_req',
			JSON.stringify(payload),
			{
				qos: 1,
				retain: false,
			},
			function (err, data) {
				if (err) {
					utils.error("shareLink", err);
					// clean up callback store on error
					delete ctx.callback_Task[currentReqID];
					if (ctx.reqCallbacks) delete ctx.reqCallbacks[currentReqID];
					return callback(err);
				}
				// if there is no global listener, execute immediately on success
				if (!ctx.reqCallbacks && ctx.callback_Task[currentReqID]) {
					callback(null, data);
				}
			}
		);

		return returnPromise;
	};
};
