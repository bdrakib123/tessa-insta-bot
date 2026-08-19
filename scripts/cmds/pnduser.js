const sleep = ms =>
	new Promise(resolve => setTimeout(resolve, ms));

module.exports = {
	config: {
		name: "pnduser",
		aliases: ["ap"],
		version: "3.0",
		author: "Rakib",
		countDown: 5,
		role: 1,

		description: {
			en: "View pending group members"
		},

		category: "box chat",

		guide: {
			en:
				"{pn} - View pending members\n" +
				"{pn} all - Try to add all pending members\n" +
				"Reply with a number to process that member"
		}
	},

	onStart: async function ({
		message,
		api,
		event,
		args,
		commandName
	}) {
		try {
			const threadID = String(event.threadID);

			const info = await api.getThreadInfo(
				threadID
			);

			const queue = Array.isArray(
				info?.approvalQueue
			)
				? info.approvalQueue
				: [];

			if (!queue.length) {
				return message.reply(
					"📭 | There are currently no users in the approval queue."
				);
			}

			/*
			 * NOTE:
			 * wonfca@1.0.6 does NOT expose a dedicated
			 * approve-pending-group-member API.
			 *
			 * handleMessageRequest() is for Messenger
			 * message requests, NOT group approval.
			 *
			 * Therefore we cannot honestly report
			 * "Approved" without Facebook confirming it.
			 */

			if (
				args.length &&
				String(args[0]).toLowerCase() === "all"
			) {
				return processAll({
					message,
					api,
					threadID,
					queue
				});
			}

			if (args.length) {
				return message.reply(
`❌ | Invalid command.

Use:
• pnduser
• pnduser all

Or reply to the pending list with a number.`
				);
			}

			const users = [];

			for (let i = 0; i < queue.length; i++) {
				const pending = queue[i];

				const uid = getUID(pending);

				if (!uid)
					continue;

				const name =
					await getUserName(
						api,
						uid,
						pending
					);

				users.push({
					index: i + 1,
					uid,
					name
				});
			}

			if (!users.length) {
				return message.reply(
					"❌ | No valid pending user IDs were found."
				);
			}

			let msg =
`╭────『 PENDING USERS 』────╮
│ 👥 Total: ${users.length}
│
│ Reply with a number
│ to process that user.
╰──────────────────────────╯

`;

			for (const user of users) {
				msg +=
					`〔 ${user.index} 〕 ${user.name}\n` +
					`🆔 ${user.uid}\n\n`;
			}

			msg +=
`━━━━━━━━━━━━━━━━━━
💡 Reply: 1 / 2 / 3...
💡 All: pnduser all`;

			if (msg.length > 10000) {
				msg =
					msg.slice(0, 9900) +
					"\n\n⚠️ List truncated.";
			}

			const sent =
				await message.reply(msg);

			global.GoatBot.onReply.set(
				sent.messageID,
				{
					commandName,
					messageID: sent.messageID,
					threadID,
					author: String(event.senderID),
					users
				}
			);

		} catch (error) {
			console.error(
				"[PNDUSER] onStart:",
				error
			);

			return message.reply(
`❌ | Failed to read approval queue.

${error?.message || "Unknown error"}`
			);
		}
	},

	onReply: async function ({
		message,
		api,
		event,
		Reply
	}) {
		try {
			if (
				String(event.senderID) !==
				String(Reply.author)
			) {
				return;
			}

			const input =
				String(event.body || "").trim();

			const number =
				Number.parseInt(input, 10);

			if (
				!Number.isInteger(number) ||
				number < 1 ||
				number > Reply.users.length
			) {
				return message.reply(
`⚠️ | Invalid number.

Available:
1-${Reply.users.length}`
				);
			}

			const selected =
				Reply.users[number - 1];

			if (!selected) {
				return message.reply(
					"❌ | Pending user not found."
				);
			}

			/*
			 * Refresh queue before processing.
			 * This prevents stale reply data.
			 */
			const freshInfo =
				await api.getThreadInfo(
					String(event.threadID)
				);

			const freshQueue =
				Array.isArray(
					freshInfo?.approvalQueue
				)
					? freshInfo.approvalQueue
					: [];

			const stillPending =
				freshQueue.some(
					user =>
						String(getUID(user)) ===
						String(selected.uid)
				);

			if (!stillPending) {
				try {
					await api.unsendMessage(
						Reply.messageID,
						event.threadID
					);
				} catch {}

				return message.reply(
`ℹ️ | ${selected.name} is no longer in the pending queue.

The list was outdated.`
				);
			}

			/*
			 * IMPORTANT:
			 * Do NOT call addUserToGroup() here and claim
			 * that the pending request was approved.
			 *
			 * wonfca 1.0.6 does not expose the actual
			 * group approval action.
			 */
			return message.reply(
`⚠️ | Pending approval detected.

👤 ${selected.name}
🆔 ${selected.uid}

❌ This FCA version does not expose a verified
"approve pending group member" API.

So I won't falsely report this user as approved.

The user is still waiting in Facebook's
group approval queue.`
			);

		} catch (error) {
			console.error(
				"[PNDUSER] onReply:",
				error
			);

			return message.reply(
`❌ | Failed to process pending user.

${error?.message || "Unknown error"}`
			);
		}
	}
};


/*
 * ==================================================
 * PROCESS ALL
 * ==================================================
 */

async function processAll({
	message,
	api,
	threadID,
	queue
}) {
	const users = [];

	for (const pending of queue) {
		const uid = getUID(pending);

		if (!uid)
			continue;

		const name =
			await getUserName(
				api,
				uid,
				pending
			);

		users.push({
			uid,
			name
		});
	}

	if (!users.length) {
		return message.reply(
			"❌ | No valid pending users found."
		);
	}

	let msg =
`╭──『 PENDING APPROVAL 』──╮
│ 👥 Pending: ${users.length}
│
│ ⚠️ Approval action is not
│ available in wonfca@1.0.6.
╰──────────────────────────╯

`;

	for (let i = 0; i < users.length; i++) {
		msg +=
			`${i + 1}. ${users[i].name}\n` +
			`🆔 ${users[i].uid}\n\n`;
	}

	msg +=
		"❌ No users were falsely marked as approved.";

	return message.reply(msg);
}


/*
 * ==================================================
 * GET UID
 * ==================================================
 */

function getUID(user) {
	if (!user)
		return null;

	const uid =
		user.requesterID ??
		user.requesterId ??
		user.userID ??
		user.userId ??
		user.uid ??
		user.id;

	return uid
		? String(uid)
		: null;
}


/*
 * ==================================================
 * GET USER NAME
 * ==================================================
 */

async function getUserName(
	api,
	uid,
	queueUser
) {
	const queueName =
		queueUser?.name ||
		queueUser?.fullName ||
		queueUser?.displayName;

	if (
		queueName &&
		String(queueName).toLowerCase() !== "null"
	) {
		return String(queueName);
	}

	try {
		if (
			typeof api.getUserInfo ===
			"function"
		) {
			const result =
				await api.getUserInfo([
					String(uid)
				]);

			const data =
				result?.[String(uid)] ||
				result?.[uid];

			if (data) {
				const name =
					data.name ||
					data.fullName ||
					data.firstName;

				if (name) {
					return String(name);
				}
			}

			if (Array.isArray(result)) {
				const data =
					result.find(
						item =>
							String(
								item?.id ??
								item?.uid ??
								item?.userID
							) === String(uid)
					);

				if (data?.name)
					return String(data.name);
			}
		}
	} catch (error) {
		console.log(
			`[PNDUSER] getUserInfo ${uid}:`,
			error?.message || error
		);
	}

	return `Facebook User (${uid})`;
}
