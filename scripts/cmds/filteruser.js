function sleep(time) {
	return new Promise(resolve => setTimeout(resolve, time));
}

module.exports = {
	config: {
		name: "filteruser",
		version: "2.0",
		aliases: ["filter", "flt"],
		author: "NTKhang & Rakib",
		countDown: 5,
		role: 1,
		description: {
			vi: "Lọc thành viên nhóm theo số tin nhắn hoặc tài khoản đã vô hiệu hóa",
			en: "Filter group members by message count or deactivated accounts"
		},
		category: "box chat",
		guide: {
			vi: "   {pn} — Xóa tài khoản đã vô hiệu hóa\n   {pn} [số tin nhắn] — Xóa thành viên có ít hơn số tin nhắn",
			en: "   {pn} — Remove deactivated accounts\n   {pn} [number] — Remove members with fewer messages"
		}
	},

	langs: {
		vi: {
			confirm: "⚠️ | Bạn có chắc chắn muốn xóa thành viên có số tin nhắn nhỏ hơn %1 không?\nThả cảm xúc vào tin nhắn này để xác nhận.",
			kickByBlock: "✅ | Đã xóa %1 tài khoản đã vô hiệu hóa.",
			kickByMsg: "✅ | Đã xóa %1 thành viên có số tin nhắn nhỏ hơn %2.",
			kickError: "❌ | Không thể xóa %1 thành viên:\n%2",
			noBlock: "✅ | Không tìm thấy tài khoản đã vô hiệu hóa.",
			noMsg: "✅ | Không có thành viên nào có số tin nhắn nhỏ hơn %1.",
			noAdmin: "⚠️ | Bot cần được cấp quyền quản trị nhóm trước."
		},

		en: {
			confirm: "⚠️ | Are you sure you want to remove members with fewer than %1 messages?\nReact to this message to confirm.",
			kickByBlock: "✅ | Successfully removed %1 deactivated accounts.",
			kickByMsg: "✅ | Successfully removed %1 members with fewer than %2 messages.",
			kickError: "❌ | Failed to remove %1 members:\n%2",
			noBlock: "✅ | No deactivated accounts found.",
			noMsg: "✅ | No members have fewer than %1 messages.",
			noAdmin: "⚠️ | Bot needs group admin permission first."
		}
	},

	onStart: async function ({
		api,
		args,
		threadsData,
		message,
		event,
		commandName,
		getLang
	}) {
		const threadID = String(event.threadID);
		const botID = String(api.getCurrentUserID());

		let threadInfo;

		try {
			threadInfo = await api.getThreadInfo(threadID);
		}
		catch (error) {
			return message.reply("❌ Failed to get fresh group information.");
		}

		const adminIDs = (threadInfo.adminIDs || []).map(admin =>
			String(typeof admin === "object" ? admin.id : admin)
		);

		// Bot must be admin
		if (!adminIDs.includes(botID)) {
			return message.reply(getLang("noAdmin"));
		}

		// =====================================================
		// NO ARGUMENT = REMOVE ONLY DEACTIVATED ACCOUNTS
		// =====================================================

		if (!args[0]) {
			const deactivatedMembers = (threadInfo.userInfo || []).filter(user => {
				const userID = String(user.id || "");
				const userType = String(user.type || "");

				return (
					userID &&
					userID !== botID &&
					!adminIDs.includes(userID) &&
					userType === "UnavailableMessagingActor"
				);
			});

			if (deactivatedMembers.length === 0) {
				return message.reply(getLang("noBlock"));
			}

			const success = [];
			const errors = [];

			for (const user of deactivatedMembers) {
				const userID = String(user.id);

				try {
					await api.removeUserFromGroup(userID, threadID);
					success.push(user.name || userID);
				}
				catch (error) {
					errors.push(user.name || userID);
				}

				await sleep(700);
			}

			let result = "";

			if (success.length) {
				result += getLang("kickByBlock", success.length) + "\n";
			}

			if (errors.length) {
				result += getLang(
					"kickError",
					errors.length,
					errors.join("\n")
				);
			}

			return message.reply(result.trim());
		}

		// =====================================================
		// NUMBER = FILTER LOW MESSAGE USERS
		// =====================================================

		const minimum = Number(args[0]);

		if (!Number.isInteger(minimum) || minimum < 0) {
			return message.SyntaxError();
		}

		message.reply(
			getLang("confirm", minimum),
			(err, info) => {
				if (err || !info?.messageID) {
					return;
				}

				global.GoatBot.onReaction.set(info.messageID, {
					author: String(event.senderID),
					messageID: info.messageID,
					minimum,
					commandName
				});
			}
		);
	},

	// =========================================================
	// REACTION CONFIRMATION
	// =========================================================

	onReaction: async function ({
		api,
		Reaction,
		event,
		threadsData,
		message,
		getLang
	}) {
		const {
			minimum = 1,
			author
		} = Reaction;

		if (String(event.userID) !== String(author)) {
			return;
		}

		const threadID = String(event.threadID);
		const botID = String(api.getCurrentUserID());

		let threadInfo;

		try {
			threadInfo = await api.getThreadInfo(threadID);
		}
		catch (error) {
			return message.reply("❌ Failed to get fresh group information.");
		}

		const adminIDs = (threadInfo.adminIDs || []).map(admin =>
			String(typeof admin === "object" ? admin.id : admin)
		);

		// Bot must still be admin
		if (!adminIDs.includes(botID)) {
			return message.reply(getLang("noAdmin"));
		}

		let threadData;

		try {
			threadData = await threadsData.get(threadID);
		}
		catch (error) {
			return message.reply("❌ Failed to get thread data.");
		}

		const members = Array.isArray(threadData?.members)
			? threadData.members
			: [];

		/*
		 * IMPORTANT:
		 * Only members that are currently in the group,
		 * are not the bot and are not admins can be kicked.
		 */

		const membersCountLess = members.filter(member => {
			const userID = String(member.userID || "");
			const count = Number(member.count);

			if (!userID) return false;
			if (userID === botID) return false;
			if (!member.inGroup) return false;
			if (adminIDs.includes(userID)) return false;

			// Invalid count is NOT considered low activity.
			if (!Number.isFinite(count)) return false;

			return count < minimum;
		});

		if (membersCountLess.length === 0) {
			return message.reply(getLang("noMsg", minimum));
		}

		const success = [];
		const errors = [];

		for (const member of membersCountLess) {
			const userID = String(member.userID);

			/*
			 * Fresh safety check before every kick.
			 * Prevents kicking someone who became admin
			 * while the operation was running.
			 */
			if (userID === botID || adminIDs.includes(userID)) {
				continue;
			}

			try {
				await api.removeUserFromGroup(userID, threadID);
				success.push(member.name || userID);
			}
			catch (error) {
				errors.push(member.name || userID);
			}

			await sleep(700);
		}

		let result = "";

		if (success.length) {
			result += getLang(
				"kickByMsg",
				success.length,
				minimum
			) + "\n";
		}

		if (errors.length) {
			result += getLang(
				"kickError",
				errors.length,
				errors.join("\n")
			);
		}

		if (!result) {
			result = getLang("noMsg", minimum);
		}

		return message.reply(result.trim());
	}
};