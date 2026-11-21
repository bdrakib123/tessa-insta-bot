if (!global.client.busyList)
	global.client.busyList = {};

module.exports = {
	config: {
		name: "busy",
		version: "1.6",
		author: "NTKhang",
		countDown: 5,
		role: 0,
		description: {
			vi: "bật chế độ không làm phiền, khi bạn được tag bot sẽ thông báo",
			en: "turn on do not disturb mode, when you are tagged bot will notify"
		},
		category: "box chat",
		guide: {
			vi: "   {pn} [để trống | <lý do>]: bật chế độ không làm phiền"
				+ "\n   {pn} off: tắt chế độ không làm phiền",
			en: "   {pn} [empty | <reason>]: turn on do not disturb mode"
				+ "\n   {pn} off: turn off do not disturb mode"
		}
	},

	langs: {
		vi: {
			turnedOff: "✅ | Đã tắt chế độ không làm phiền",
			turnedOn: "✅ | Đã bật chế độ không làm phiền",
			turnedOnWithReason: "✅ | Đã bật chế độ không làm phiền với lý do: %1",
			turnedOnWithoutReason: "✅ | Đã bật chế độ không làm phiền",
			alreadyOn: "Hiện tại người dùng %1 đang bận",
			alreadyOnWithReason: "Hiện tại người dùng %1 đang bận với lý do: %2"
		},
		en: {
			turnedOff: "✅ | Do not disturb mode has been turned off",
			turnedOn: "✅ | Do not disturb mode has been turned on",
			turnedOnWithReason: "✅ | Do not disturb mode has been turned on with reason: %1",
			turnedOnWithoutReason: "✅ | Do not disturb mode has been turned on",
			alreadyOn: "User %1 is currently busy",
			alreadyOnWithReason: "User %1 is currently busy with reason: %2"
		}
	},

	onStart: async function ({ args, message, event, getLang, usersData }) {
		const { senderID } = event;

		if (args[0] == "off") {
			const { data } = await usersData.get(senderID);
			delete data.busy;
			await usersData.set(senderID, data, "data");
			return message.reply(getLang("turnedOff"));
		}

		const reason = args.join(" ") || "";
		await usersData.set(senderID, reason, "data.busy");
		return message.reply(
			reason ?
				getLang("turnedOnWithReason", reason) :
				getLang("turnedOnWithoutReason")
		);
	},

	onChat: async ({ api, event, message, getLang }) => {
		const targets = new Map();
		const mentions = event.mentions || {};

		for (const [userID, displayName] of Object.entries(mentions)) {
			targets.set(String(userID), String(displayName || userID).replace("@", ""));
		}

		// Instagram event payloads do not always expose Messenger-style
		// mention metadata. Resolve visible @handles when that metadata is absent.
		if (targets.size === 0 && typeof api.getUserProfile === "function") {
			const handles = [...new Set((String(event.body || "").match(/(?:^|\\s)@([A-Za-z0-9._]{1,30})/g) || [])
				.map(value => value.trim().slice(1)))].slice(0, 5);
			for (const handle of handles) {
				try {
					const profile = await api.getUserProfile(handle);
					const userID = profile?.id || profile?.pk || profile?.user_id;
					if (userID != null) targets.set(String(userID), profile?.username || handle);
				} catch (_) {}
			}
		}

		for (const [userID, displayName] of targets) {
			const userData = (global.db?.allUserData || []).find(item => String(item.userID) === userID);
			if (!userData || !Object.prototype.hasOwnProperty.call(userData.data || {}, "busy")) continue;

			const reasonBusy = String(userData.data.busy || "").trim();
			return message.reply(
				reasonBusy
					? getLang("alreadyOnWithReason", displayName, reasonBusy)
					: getLang("alreadyOn", displayName)
			);
		}
	}
};