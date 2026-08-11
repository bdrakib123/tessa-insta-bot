const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

module.exports = {
	config: {
		name: "pnduser",
		aliases: ["ap"],
		version: "2.0",
		author: "Rakib",
		countDown: 5,
		role: 1,

		description: {
			en: "View and approve pending group members"
		},

		category: "box chat",

		guide: {
			en:
				"{pn} - View pending members\n" +
				"{pn} all - Approve all pending members\n" +
				"Reply with a number to approve that member"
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

			// ==========================================
			// GET THREAD INFO
			// ==========================================

			const info = await api.getThreadInfo(threadID);

			const queue = Array.isArray(info?.approvalQueue)
				? info.approvalQueue
				: [];

			if (queue.length === 0) {
				return message.reply(
					"📭 | There are currently no users in the approval queue."
				);
			}

			// ==========================================
			// ALL
			// ==========================================

			if (
				args.length > 0 &&
				String(args[0]).toLowerCase() === "all"
			) {
				const startMessage = await message.reply(
					`⏳ | Starting approval process...\n\n` +
					`👥 Pending: ${queue.length}\n` +
					`Please wait...`
				);

				let successCount = 0;
				let failCount = 0;

				const failedUsers = [];

				for (let i = 0; i < queue.length; i++) {
					const user = queue[i];

					const uid = getUID(user);

					if (!uid) {
						failCount++;

						failedUsers.push({
							uid: "Unknown",
							name: "Unknown User"
						});

						continue;
					}

					const name =
						await getUserName(
							api,
							uid,
							user
						);

					let success = false;

					/*
					 * Try more than once.
					 *
					 * Pending requests can sometimes fail
					 * because Facebook/FCA is slow.
					 */

					for (let attempt = 1; attempt <= 2; attempt++) {
						try {
							await api.addUserToGroup(
								String(uid),
								threadID
							);

							success = true;
							break;

						} catch (error) {
							console.error(
								`[PNDUSER] ${uid} attempt ${attempt}:`,
								error?.message || error
							);

							if (attempt < 2) {
								await sleep(2000);
							}
						}
					}

					if (success) {
						successCount++;
					} else {
						failCount++;

						failedUsers.push({
							uid,
							name
						});
					}

					/*
					 * Delay between users
					 */
					await sleep(1800);
				}

				/*
				 * Remove "processing" message
				 */
				try {
					await api.unsendMessage(
						startMessage.messageID,
						threadID
					);
				} catch {}

				let result =
`╭──『 APPROVAL COMPLETE 』──╮
│ 👥 Pending: ${queue.length}
│ ✅ Approved: ${successCount}
│ ❌ Failed: ${failCount}
╰──────────────────────────╯`;

				/*
				 * Show failed users
				 */
				if (failedUsers.length > 0) {
					result +=
						`\n\n❌ Failed Users:\n`;

					for (let i = 0; i < failedUsers.length; i++) {
						const user =
							failedUsers[i];

						result +=
							`${i + 1}. ${user.name}\n` +
							`UID: ${user.uid}\n`;
					}

					result +=
						`\n💡 You can try approving failed users individually by using their number from a fresh pnduser list.`;
				}

				return message.reply(result);
			}

			// ==========================================
			// INVALID ARGUMENT
			// ==========================================

			if (args.length > 0) {
				return message.reply(
`❌ | Invalid command.

Use:
• pnduser
• pnduser all

Or reply to the pending list with a number.`
				);
			}

			// ==========================================
			// GET USER IDs
			// ==========================================

			const users = [];

			for (let i = 0; i < queue.length; i++) {
				const user = queue[i];

				const uid = getUID(user);

				if (!uid) {
					continue;
				}

				const name =
					await getUserName(
						api,
						uid,
						user
					);

				users.push({
					index: i + 1,
					uid: String(uid),
					name
				});
			}

			if (users.length === 0) {
				return message.reply(
					"❌ | No valid pending user IDs were found."
				);
			}

			// ==========================================
			// BUILD LIST
			// ==========================================

			let msg =
`╭────『 PENDING USERS 』────╮
│ 👥 Total: ${users.length}
│
│ Reply with a number
│ to approve that user.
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

			/*
			 * Keep under Messenger limit
			 */
			if (msg.length > 10000) {
				msg = msg.slice(0, 9900) +
					"\n\n⚠️ List truncated.";
			}

			const sent = await message.reply(msg);

			// ==========================================
			// SAVE REPLY DATA
			// ==========================================

			global.GoatBot.onReply.set(
				sent.messageID,
				{
					commandName,
					messageID: sent.messageID,
					threadID,
					author: event.senderID,

					/*
					 * Save exact queue users.
					 * This prevents index mismatch later.
					 */
					users
				}
			);

			return;

		} catch (error) {
			console.error(
				"[PNDUSER] onStart:",
				error
			);

			return message.reply(
`❌ | Failed to process approval queue.

${error?.message || "Unknown error"}`
			);
		}
	},

	// ==============================================
	// REPLY
	// ==============================================

	onReply: async function ({
		message,
		api,
		event,
		Reply
	}) {
		try {

			/*
			 * Only original command user
			 */
			if (
				String(event.senderID) !==
				String(Reply.author)
			) {
				return;
			}

			const input =
				String(event.body || "").trim();

			const number =
				parseInt(input, 10);

			if (
				Number.isNaN(number) ||
				number <= 0
			) {
				return message.reply(
`⚠️ | Invalid number.

Reply with a number from:
1-${Reply.users.length}`
				);
			}

			if (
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

			const uid = String(selected.uid);
			const name = selected.name;

			/*
			 * Delete old pending list
			 */
			try {
				await api.unsendMessage(
					Reply.messageID,
					event.threadID
				);
			} catch {}

			/*
			 * Processing message
			 */
			const processing =
				await message.reply(
`⏳ | Approving pending user...

👤 ${name}
🆔 ${uid}`
				);

			let success = false;
			let lastError = null;

			/*
			 * Try twice
			 */
			for (
				let attempt = 1;
				attempt <= 2;
				attempt++
			) {
				try {

					await api.addUserToGroup(
						uid,
						String(event.threadID)
					);

					success = true;
					break;

				} catch (error) {

					lastError = error;

					console.error(
						`[PNDUSER] Reply attempt ${attempt}:`,
						error?.message || error
					);

					if (attempt < 2) {
						await sleep(2000);
					}
				}
			}

			/*
			 * Remove processing message
			 */
			try {
				await api.unsendMessage(
					processing.messageID,
					event.threadID
				);
			} catch {}

			if (success) {

				return message.reply(
`╭──『 APPROVED 』──╮
│ ✅ Successfully approved
│
│ 👤 ${name}
│ 🆔 ${uid}
╰─────────────────╯`
				);

			}

			return message.reply(
`❌ | Failed to approve user.

👤 ${name}
🆔 ${uid}

Reason:
${lastError?.message || "Unknown error"}

💡 Try running pnduser again and approve the user individually.`
			);

		} catch (error) {

			console.error(
				"[PNDUSER] onReply:",
				error
			);

			return message.reply(
`❌ | Approval failed.

${error?.message || "Unknown error"}`
			);
		}
	}
};


/*
 * ==================================================
 * GET UID
 * ==================================================
 */

function getUID(user) {
	if (!user) {
		return null;
	}

	const uid =
		user.requesterID ||
		user.requesterId ||
		user.userID ||
		user.userId ||
		user.uid ||
		user.id;

	if (!uid) {
		return null;
	}

	return String(uid);
}


/*
 * ==================================================
 * GET USER NAME
 * ==================================================
 */

async function getUserName(api, uid, queueUser) {

	/*
	 * First try name from approval queue
	 */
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

	/*
	 * Try FCA getUserInfo
	 */
	try {

		if (
			typeof api.getUserInfo ===
			"function"
		) {

			const result =
				await api.getUserInfo([String(uid)]);

			/*
			 * Common FCA response:
			 * {
			 *   "123": {
			 *      name: "Rakib"
			 *   }
			 * }
			 */

			const data =
				result?.[uid] ||
				result?.[String(uid)];

			if (data) {

				const name =
					data.name ||
					data.fullName ||
					data.firstName;

				if (
					name &&
					String(name).toLowerCase() !== "null"
				) {
					return String(name);
				}
			}
		}

	} catch (error) {

		console.log(
			`[PNDUSER] getUserInfo failed for ${uid}:`,
			error?.message || error
		);
	}

	/*
	 * Some FCA versions return an array
	 */
	try {

		if (
			typeof api.getUserInfo ===
			"function"
		) {

			const result =
				await api.getUserInfo([String(uid)]);

			if (Array.isArray(result)) {

				const data =
					result.find(
						item =>
							String(
								item?.id ||
								item?.uid
							) === String(uid)
					);

				const name =
					data?.name ||
					data?.fullName;

				if (name) {
					return String(name);
				}
			}
		}

	} catch {}

	/*
	 * Final fallback
	 */
	return `Facebook User (${uid})`;
}