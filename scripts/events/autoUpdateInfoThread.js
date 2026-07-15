const { writeFileSync } = require("fs-extra");
const { config } = global.GoatBot;

async function updateWhitelist(threadID, api) {
	const { config } = global.GoatBot;

	if (!config.whiteListModeThread)
		return;

	try {
		const info = await api.getThreadInfo(threadID);

		// config.adminBot-এর সব আইডিকে স্ট্রিং-এ রূপান্তর
		const adminBot = (config.adminBot || []).map(String);

		// গ্রুপের সব মেম্বার আইডির মধ্যে কোনো বট অ্যাডমিন আছে কি না তা চেক করা
		const hasBotAdmin = (info.participantIDs || [])
			.map(String)
			.some(uid => adminBot.includes(uid));

		const list = config.whiteListModeThread.whiteListThreadIds;
		const tid = String(threadID);

		if (hasBotAdmin) {
			if (!list.includes(tid))
				list.push(tid);
		}
		else {
			config.whiteListModeThread.whiteListThreadIds =
				list.filter(id => id !== tid);
		}

		writeFileSync(global.client.dirConfig, JSON.stringify(config, null, 2));
	}
	catch (e) {
		console.log("Auto whitelist error:", e);
	}
}

module.exports = {
	config: {
		name: "autoUpdateThreadInfo",
		version: "1.7",
		author: "NTKhang & Rakib",
		category: "events"
	},

	onLoad: async ({ api }) => {
		try {
			// বটের সচল সব থ্রেড বা গ্রুপের লিস্ট নিয়ে আসা
			const listThread = await api.getThreadList(100, null, ["INBOX"]);
			// শুধুমাত্র গ্রুপ চ্যাট ফিল্টার করা
			const groupThreads = listThread.filter(thread => thread.isGroup && thread.isSubscribed);

			console.log(`[Whitelist AutoCheck] Scanning ${groupThreads.length} groups...`);
			
			for (const thread of groupThreads) {
				await updateWhitelist(thread.threadID, api);
			}
			
			console.log("[Whitelist AutoCheck] Scan completed successfully.");
		} catch (error) {
			console.log("[Whitelist AutoCheck Error]:", error);
		}
	},

	onStart: async ({ threadsData, event, api }) => {
		const types = ["log:subscribe", "log:unsubscribe", "log:thread-admins", "log:thread-name", "log:thread-image", "log:thread-icon", "log:thread-color", "log:user-nickname"];
		if (!types.includes(event.logMessageType))
			return;
		const { threadID, logMessageData, logMessageType } = event;
		const threadInfo = await threadsData.get(event.threadID);
		// eslint-disable-next-line prefer-const
		let { members, adminIDs } = threadInfo;
		switch (logMessageType) {
			case "log:subscribe":
				return async function () {
					const { addedParticipants } = event.logMessageData;
					const threadInfo_Fca = await api.getThreadInfo(threadID);
					threadsData.refreshInfo(threadID, threadInfo_Fca);

					for (const user of addedParticipants) {
						let oldData = members.find(member => member.userID === user.userFbId);
						const isOldMember = oldData ? true : false;
						oldData = oldData || {};
						const { userInfo, nicknames } = threadInfo_Fca;

						const newData = {
							userID: user.userFbId,
							name: user.fullName,
							gender: userInfo.find(u => u.id == user.userFbId)?.gender,
							nickname: nicknames[user.userFbId] || null,
							inGroup: true,
							count: oldData.count || 0
						};

						if (!isOldMember)
							members.push(newData);
						else {
							const index = members.findIndex(member => member.userID === user.userFbId);
							members[index] = newData;
						}
					}
					await threadsData.set(threadID, members, "members");
					await updateWhitelist(threadID, api);
				};

			case "log:unsubscribe":
				return async function () {
					const oldData = members.find(member => member.userID === logMessageData.leftParticipantFbId);
					if (oldData) {
						oldData.inGroup = false;
						await threadsData.set(threadID, members, "members");
						await updateWhitelist(threadID, api);
					}
				};

			case "log:thread-admins":
				return async function () {
					if (logMessageData.ADMIN_EVENT == "add_admin")
						adminIDs.push(logMessageData.TARGET_ID);
					else
						adminIDs = adminIDs.filter(uid => uid != logMessageData.TARGET_ID);
					adminIDs = [...new Set(adminIDs)];
					await threadsData.set(threadID, adminIDs, "adminIDs");
					await updateWhitelist(threadID, api);
				};

			case "log:thread-name":
				return async function () {
					const threadName = logMessageData.name;
					await threadsData.set(threadID, threadName, "threadName");
				};
			case "log:thread-image":
				return async function () {
					await threadsData.set(threadID, logMessageData.url, "imageSrc");
				};
			case "log:thread-icon":
				return async function () {
					await threadsData.set(threadID, logMessageData.thread_icon, "emoji");
				};
			case "log:thread-color":
				return async function () {
					await threadsData.set(threadID, logMessageData.theme_id, "threadThemeID");
				};
			case "log:user-nickname":
				return async function () {
					const { participant_id, nickname } = logMessageData;
					const oldData = members.find(member => member.userID === participant_id);
					if (oldData) {
						oldData.nickname = nickname;
						await threadsData.set(threadID, members, "members");
					}
				};
			default:
				return null;
		}

	}
};
