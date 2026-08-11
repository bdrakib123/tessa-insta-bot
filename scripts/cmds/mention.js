module.exports = {
	config: {
		name: "mention",
		aliases: ["everyone"],
		version: "2.0",
		author: "Rakib",
		countDown: 5,
		role: 0,
		shortDescription: {
			en: "Mention replied user or everyone"
		},
		longDescription: {
			en: "Reply to a user to mention them, or use 'mention everyone' to tag all members."
		},
		category: "utility",
		guide: {
			en: "{pn} (reply)\n{pn} everyone"
		}
	},

	onStart: async function ({
		message,
		event,
		args,
		api,
		usersData
	}) {
		try {

			// ==========================================
			// MENTION EVERYONE
			// ==========================================

			if (
				args[0] &&
				args[0].toLowerCase() === "everyone"
			) {
				try {
					const threadInfo =
						await api.getThreadInfo(event.threadID);

					if (!threadInfo) {
						return message.reply(
							"❌ | Group information পাওয়া যায়নি।"
						);
					}

					/*
					 * Get member list.
					 *
					 * Different FCA versions may return:
					 * userInfo
					 * participantIDs
					 * participantIds
					 */

					let members = [];

					if (Array.isArray(threadInfo.userInfo)) {
						members = threadInfo.userInfo
							.map(user => ({
								id: user?.id || user?.userID,
								name: user?.name
							}))
							.filter(user => user.id);
					}

					/*
					 * If userInfo is unavailable,
					 * use participantIDs.
					 */

					if (
						members.length === 0 &&
						Array.isArray(threadInfo.participantIDs)
					) {
						members = threadInfo.participantIDs.map(id => ({
							id: String(id),
							name: null
						}));
					}

					if (
						members.length === 0 &&
						Array.isArray(threadInfo.participantIds)
					) {
						members = threadInfo.participantIds.map(id => ({
							id: String(id),
							name: null
						}));
					}

					if (members.length === 0) {
						return message.reply(
							"❌ | Group members পাওয়া যায়নি।"
						);
					}

					// ==========================================
					// GET BOT UID
					// ==========================================

					let botID;

					try {
						botID = await api.getCurrentUserID();
					} catch {}

					if (!botID) {
						botID =
							api.currentUserID ||
							api.userID;
					}

					botID = botID
						? String(botID)
						: null;

					const mentions = [];
					const names = [];

					// ==========================================
					// CREATE MENTIONS
					// ==========================================

					for (const user of members) {
						const uid = String(user.id);

						// Don't mention bot itself
						if (botID && uid === botID) {
							continue;
						}

						let name = user.name;

						/*
						 * New FCA may return null name.
						 * Get name from GoatBot usersData.
						 */

						if (
							!name ||
							name === "null" ||
							name === "undefined"
						) {
							try {
								const data =
									await usersData.get(uid);

								name =
									data?.name ||
									data?.fullName;
							} catch {}
						}

						/*
						 * Final fallback
						 */

						if (
							!name ||
							name === "null" ||
							name === "undefined"
						) {
							name = `User ${uid}`;
						}

						name = String(name);

						mentions.push({
							id: uid,
							tag: name
						});

						names.push(`@${name}`);
					}

					if (mentions.length === 0) {
						return message.reply(
							"❌ | Mention করার মতো কোনো member পাওয়া যায়নি।"
						);
					}

					/*
					 * Put all tags in message body.
					 *
					 * IMPORTANT:
					 * tag must match the mention object's
					 * exact text.
					 */

					const body =
`📢 @Everyone

${names.join("\n")}`;

					return message.reply({
						body,
						mentions
					});

				} catch (error) {
					console.error(
						"[MENTION EVERYONE]",
						error
					);

					return message.reply(
`❌ | সবাইকে মেনশন করা যায়নি।

${error.message}`
					);
				}
			}

			// ==========================================
			// MENTION REPLIED USER
			// ==========================================

			if (event.type === "message_reply") {
				const uid =
					event.messageReply?.senderID;

				if (!uid) {
					return message.reply(
						"❌ | Reply করা user-এর ID পাওয়া যায়নি।"
					);
				}

				let name;

				try {
					const userData =
						await usersData.get(uid);

					name =
						userData?.name ||
						userData?.fullName;
				} catch {}

				name =
					name ||
					event.messageReply?.senderName ||
					"User";

				return message.reply({
					body: `🎯 @${name}`,
					mentions: [
						{
							id: String(uid),
							tag: String(name)
						}
					]
				});
			}

			// ==========================================
			// INVALID USAGE
			// ==========================================

			return message.reply(
`❌ | সঠিকভাবে ব্যবহার করো:

• কোনো মেসেজে Reply করে:
mention

• সবাইকে মেনশন করতে:
mention everyone`
			);

		} catch (error) {
			console.error(
				"[MENTION]",
				error
			);

			return message.reply(
				"❌ | Mention command failed."
			);
		}
	}
};