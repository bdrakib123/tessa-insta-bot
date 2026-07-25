module.exports = {
	config: {
		name: "limit",
		version: "1.0",
		author: "Rakib",
		role: 4,
		countDown: 5,
		shortDescription: "২০ মিনিটে গ্রুপ-ভিত্তিক Message Limit System",
		category: "System"
	},

	onLoad: async function ({ api }) {
		// ==============================
		// GLOBAL DATA INITIALIZE
		// ==============================
		if (!global.__LIMIT_DATA__) {
			global.__LIMIT_DATA__ = {};
		}

		const DEFAULT_LIMIT = 40;
		const LIMIT_TIME = 20 * 60 * 1000;

		// আগে থেকেই Hook থাকলে আবার বসাবে না
		if (global.__LIMIT_HOOK_INSTALLED__) {
			console.log("[LIMIT] Hook already installed.");
			return;
		}

		// api পাওয়া না গেলে hook install করা সম্ভব না
		if (!api || typeof api.sendMessage !== "function") {
			console.log("[LIMIT] ❌ api.sendMessage পাওয়া যায়নি। Hook install হয়নি.");
			return;
		}

		const originalSendMessage = api.sendMessage.bind(api);

		// Original function backup
		global.__LIMIT_ORIGINAL_SEND_MESSAGE__ = originalSendMessage;

		api.sendMessage = function (...args) {
			/*
				api.sendMessage(message, threadID, callback/replyID...)
				
				সাধারণত args[1] = threadID
			*/

			let msgThreadID = null;

			if (
				typeof args[1] === "string" ||
				typeof args[1] === "number"
			) {
				msgThreadID = String(args[1]);
			}
			else if (args[1]?.threadID) {
				msgThreadID = String(args[1].threadID);
			}
			else if (args[0]?.threadID) {
				msgThreadID = String(args[0].threadID);
			}

			// Thread ID পাওয়া না গেলে স্বাভাবিক send
			if (!msgThreadID) {
				return originalSendMessage(...args);
			}

			// ==============================
			// AUTO CREATE GROUP LIMIT
			// ==============================
			if (!global.__LIMIT_DATA__[msgThreadID]) {
				global.__LIMIT_DATA__[msgThreadID] = {
					count: 0,
					startTime: Date.now(),
					maxLimit: DEFAULT_LIMIT,
					status: "on"
				};

				console.log(
					`[LIMIT] Group ${msgThreadID} automatically enabled | Limit: ${DEFAULT_LIMIT}/20min`
				);
			}

			const groupData = global.__LIMIT_DATA__[msgThreadID];

			// ==============================
			// LIMIT OFF
			// ==============================
			if (groupData.status === "off") {
				return originalSendMessage(...args);
			}

			const currentTime = Date.now();

			// ==============================
			// 20 MINUTE RESET
			// ==============================
			if (
				currentTime - groupData.startTime >= LIMIT_TIME
			) {
				groupData.count = 0;
				groupData.startTime = currentTime;

				console.log(
					`[LIMIT] Group ${msgThreadID}: Counter reset.`
				);
			}

			// ==============================
			// LIMIT REACHED
			// ==============================
			if (groupData.count >= groupData.maxLimit) {
				const remaining =
					LIMIT_TIME -
					(currentTime - groupData.startTime);

				const minutesLeft = Math.max(
					1,
					Math.ceil(remaining / 60000)
				);

				console.log(
					`[LIMIT] Group ${msgThreadID}: ` +
					`${groupData.count}/${groupData.maxLimit} reached. ` +
					`Silent for ~${minutesLeft} minute(s).`
				);

				// Message send করবে না
				return;
			}

			// ==============================
			// COUNT MESSAGE
			// ==============================
			groupData.count++;

			console.log(
				`[LIMIT] Group ${msgThreadID}: ` +
				`${groupData.count}/${groupData.maxLimit}`
			);

			return originalSendMessage(...args);
		};

		global.__LIMIT_HOOK_INSTALLED__ = true;

		console.log("====================================");
		console.log("[LIMIT] ✅ Message Limit Hook Installed");
		console.log("[LIMIT] Default Status : ON");
		console.log("[LIMIT] Default Limit  : 40");
		console.log("[LIMIT] Reset Time     : 20 Minutes");
		console.log("====================================");
	},

	onStart: async function ({ api, event, args }) {
		const threadID = String(event.threadID);
		const action = args[0]?.toLowerCase();

		const DEFAULT_LIMIT = 40;
		const LIMIT_TIME = 20 * 60 * 1000;

		// ==============================
		// CREATE GROUP DATA
		// ==============================
		if (!global.__LIMIT_DATA__) {
			global.__LIMIT_DATA__ = {};
		}

		if (!global.__LIMIT_DATA__[threadID]) {
			global.__LIMIT_DATA__[threadID] = {
				count: 0,
				startTime: Date.now(),
				maxLimit: DEFAULT_LIMIT,
				status: "on"
			};
		}

		const data = global.__LIMIT_DATA__[threadID];

		// সময় শেষ হয়ে থাকলে এখানেও reset
		const elapsed = Date.now() - data.startTime;

		if (elapsed >= LIMIT_TIME) {
			data.count = 0;
			data.startTime = Date.now();
		}

		// ==============================
		// /limit
		// ==============================
		if (!action) {
			const currentElapsed =
				Date.now() - data.startTime;

			const remaining = Math.max(
				0,
				LIMIT_TIME - currentElapsed
			);

			const minutesLeft =
				Math.ceil(remaining / 60000);

			const statusDisplay =
				data.status === "on"
					? "🟢 ON (সচল)"
					: "🔴 OFF (বন্ধ)";

			return api.sendMessage(
`📊 [ Group Message Limit ]

Status: ${statusDisplay}
Max Limit: ${data.maxLimit}টি / ২০ মিনিট
Messages: ${data.count}/${data.maxLimit}
Reset In: ${minutesLeft} মিনিট

⚙️ Commands:

/limit on
/limit on 20
/limit off
/limit reset`,
				threadID,
				event.messageID
			);
		}

		// ==============================
		// /limit on [number]
		// ==============================
		if (action === "on") {
			let customLimit = parseInt(args[1]);

			if (
				isNaN(customLimit) ||
				customLimit <= 0
			) {
				customLimit = DEFAULT_LIMIT;
			}

			data.status = "on";
			data.maxLimit = customLimit;
			data.count = 0;
			data.startTime = Date.now();

			return api.sendMessage(
				`✅ Limit System ON\n\n` +
				`📨 Limit: ${customLimit} messages\n` +
				`⏱️ Time: 20 minutes`,
				threadID,
				event.messageID
			);
		}

		// ==============================
		// /limit off
		// ==============================
		if (action === "off") {
			data.status = "off";

			return api.sendMessage(
				"🔴 এই গ্রুপের Limit System বন্ধ করা হয়েছে।\nএখন bot unlimited message পাঠাতে পারবে।",
				threadID,
				event.messageID
			);
		}

		// ==============================
		// /limit reset
		// ==============================
		if (action === "reset") {
			data.count = 0;
			data.startTime = Date.now();

			return api.sendMessage(
				`🔄 Limit counter reset করা হয়েছে.\n\n📨 0/${data.maxLimit}`,
				threadID,
				event.messageID
			);
		}

		return api.sendMessage(
`❌ ভুল ব্যবহার।

/limit
/limit on
/limit on 20
/limit off
/limit reset`,
			threadID,
			event.messageID
		);
	}
};
