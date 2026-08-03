module.exports = {
	config: {
		name: "off",
		version: "1.0",
		author: "Rakib",
		role: 1, // প্রয়োজনে ১/২/৪ করে নিতে পারেন
		countDown: 5,
		shortDescription: "নির্দিষ্ট সময়ের জন্য বটকে ঘুম পাড়ানোর সিস্টেম",
		category: "System"
	},

	onLoad: async function ({ api }) {
		// ==============================
		// GLOBAL DATA INITIALIZE
		// ==============================
		if (!global.__OFF_DATA__) {
			global.__OFF_DATA__ = {};
		}

		// আগে থেকেই Hook থাকলে আবার বসাবে না
		if (global.__OFF_HOOK_INSTALLED__) {
			console.log("[OFF] Hook already installed.");
			return;
		}

		// api না পাওয়া গেলে Hook install হবে না
		if (!api || typeof api.sendMessage !== "function") {
			console.log("[OFF] ❌ api.sendMessage পাওয়া যায়নি। Hook install হয়নি.");
			return;
		}

		const originalSendMessage = api.sendMessage.bind(api);

		// Global Message Interceptor / Hook
		api.sendMessage = function (...args) {
			let msgThreadID = null;

			if (typeof args[1] === "string" || typeof args[1] === "number") {
				msgThreadID = String(args[1]);
			} else if (args[1]?.threadID) {
				msgThreadID = String(args[1].threadID);
			} else if (args[0]?.threadID) {
				msgThreadID = String(args[0].threadID);
			}

			if (!msgThreadID) {
				return originalSendMessage(...args);
			}

			const groupData = global.__OFF_DATA__[msgThreadID];

			// ==============================
			// SLEEP CHECK
			// ==============================
			if (groupData && groupData.sleepUntil) {
				const currentTime = Date.now();

				// সময় পার না হওয়া পর্যন্ত বট কোনো মেসেজ সেন্ড করবে না
				if (currentTime < groupData.sleepUntil) {
					return;
				}
			}

			return originalSendMessage(...args);
		};

		global.__OFF_HOOK_INSTALLED__ = true;

		console.log("====================================");
		console.log("[OFF] ✅ Sleep System Hook Installed");
		console.log("====================================");
	},

	onStart: async function ({ api, event, args }) {
		const threadID = String(event.threadID);

		if (!global.__OFF_DATA__) {
			global.__OFF_DATA__ = {};
		}

		// ডিফল্ট টাইম: ৫ মিনিট
		let minutes = 5;

		// ইনপুট মিনিট রিড করা
		if (args[0]) {
			const inputMin = parseInt(args[0]);
			if (!isNaN(inputMin) && inputMin > 0) {
				minutes = inputMin;
			}
		}

		const sleepMs = minutes * 60 * 1000;
		const replyMsg = `𝐎𝐤 𝐁𝐨𝐬𝐬 𝐚𝐦𝐢 ${minutes} 𝐦𝐢𝐧𝐮𝐭𝐞 𝐠𝐮𝐦𝐚𝐥𝐚𝐦 𝐚𝐩𝐧𝐢𝐨 𝐠𝐮𝐦𝐚𝐧.`;

		// প্রথমে নিশ্চিতকরণ মেসেজ পাঠাবে, তারপর ওই গ্রুপের জন্য বট অফ হবে
		return api.sendMessage(replyMsg, threadID, () => {
			global.__OFF_DATA__[threadID] = {
				sleepUntil: Date.now() + sleepMs
			};
		}, event.messageID);
	}
};
