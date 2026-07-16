"use strict";

const utils = require("../utils");
const log = require("npmlog");

module.exports = function (defaultFuncs, api, ctx) {
	/**
	 * Refreshes the fb_dtsg and jazoest values.
	 */
	return function refreshFb_dtsg(obj, callback) {
		let resolveFunc = () => {};
		let rejectFunc = () => {};
		const returnPromise = new Promise((resolve, reject) => {
			resolveFunc = resolve;
			rejectFunc = reject;
		});

		// আর্গুমেন্ট শিফটিং লজিক
		if (utils.getType(obj) === "Function" || utils.getType(obj) === "AsyncFunction") {
			callback = obj;
			obj = {};
		}

		obj = obj || {};

		if (utils.getType(obj) !== "Object") {
			throw new utils.CustomError("The first parameter must be an object or a callback function");
		}

		if (!callback) {
			callback = (err, data) => {
				if (err) return rejectFunc(err);
				resolveFunc(data);
			};
		}

		// টোকেন রিফ্রেশ লজিক
		if (Object.keys(obj).length === 0) {
			utils
				.get('https://m.facebook.com/', ctx.jar, null, ctx.globalOptions, { noRef: true })
				.then(resData => {
					const html = resData.body;
					const fb_dtsg = utils.getFrom(html, 'name="fb_dtsg" value="', '"');
					const jazoest = utils.getFrom(html, 'name="jazoest" value="', '"');
					
					if (!fb_dtsg) {
						throw new utils.CustomError("Could not find fb_dtsg in HTML after requesting https://m.facebook.com/");
					}

					ctx.fb_dtsg = fb_dtsg;
					ctx.jazoest = jazoest;
					
					callback(null, {
						data: { fb_dtsg, jazoest },
						message: "refreshed fb_dtsg and jazoest"
					});
				})
				.catch(err => {
					log.error("refreshFb_dtsg", err);
					return callback(err);
				});
		} else {
			// ম্যানুয়ালি টোকেন সেট করার লজিক
			Object.keys(obj).forEach(key => {
				ctx[key] = obj[key];
			});
			callback(null, {
				data: obj,
				message: `refreshed ${Object.keys(obj).join(", ")}`
			});
		}

		return returnPromise;
	};
};
