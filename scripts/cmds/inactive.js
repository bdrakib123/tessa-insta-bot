module.exports = {
	config: {
		name: "inactive",
		aliases: ["unactive", "clean"],
		version: "2.0",
		author: "Hoon",
		countDown: 5,
		role: 1,

		shortDescription: {
			en: "List or kick inactive members"
		},

		longDescription: {
			en: "List or remove members based on their exact message count"
		},

		category: "group",

		guide: {
			en: "{pn} list <count>\n{pn} kick <count}"
		}
	},

	onStart: async function ({
		api,
		event,
		threadsData,
		message
	}) {
		const { threadID, senderID } = event;

		try {
			const args = event.body.trim().split(/\s+/);

			if (args.length < 3) {
				return message.reply(
					"❌ Usage:\n\n" +
					"• inactive list 1\n" +
					"• inactive kick 1"
				);
			}

			const action = args[1].toLowerCase();
			const targetCount = Number(args[2]);

			if (!["list", "kick"].includes(action)) {
				return message.reply(
					"❌ Use:\n" +
					"• inactive list <count>\n" +
					"• inactive kick <count>"
				);
			}

			if (
				!Number.isInteger(targetCount) ||
				targetCount < 0
			) {
				return message.reply(
					"❌ Count must be a valid number."
				);
			}

			/*
			========================================
			GET GROUP INFO
			========================================
			*/

			const threadInfo =
				await api.getThreadInfo(threadID);

			const threadData =
				await threadsData.get(threadID);

			const members =
				threadData.members || [];

			const participantIDs =
				threadInfo.participantIDs || [];

			/*
			========================================
			FIND EXACT COUNT USERS
			========================================
			*/

			const matchedUsers =
				members.filter(user => {
					if (!user || !user.userID)
						return false;

					const isMember =
						participantIDs.includes(
							user.userID
						) ||
						participantIDs.includes(
							String(user.userID)
						);

					if (!isMember)
						return false;

					const count =
						Number(user.count);

					return (
						Number.isFinite(count)
							? count
							: 0
					) === targetCount;
				});

			/*
			Stable order
			*/

			matchedUsers.sort((a, b) =>
				String(a.userID).localeCompare(
					String(b.userID)
				)
			);

			/*
			========================================
			LIST
			========================================
			*/

			if (action === "list") {
				if (matchedUsers.length === 0) {
					return message.reply(
						`❌ No members found with exactly ${targetCount} message(s).`
					);
				}

				const PAGE_SIZE = 50;

				const pageUsers =
					matchedUsers.slice(
						0,
						PAGE_SIZE
					);

				let list = "";

				for (
					let i = 0;
					i < pageUsers.length;
					i++
				) {
					const user =
						pageUsers[i];

					const name =
						user.name ||
						user.nickname ||
						"Unknown";

					list +=
						`${i + 1}. ${name}\n` +
						`   └─ UID: ${user.userID}\n` +
						`   └─ Count: ${Number(user.count) || 0}\n\n`;
				}

				const totalPages =
					Math.ceil(
						matchedUsers.length /
						PAGE_SIZE
					);

				let text =
					`📊 INACTIVE LIST\n\n` +
					`🎯 Exact count: ${targetCount}\n` +
					`👥 Total found: ${matchedUsers.length}\n` +
					`📄 Page: 1/${totalPages}\n\n` +
					list;

				if (
					matchedUsers.length >
					PAGE_SIZE
				) {
					text +=
						`━━━━━━━━━━━━━━\n` +
						`👉 Reply to this message for next 50 users.`;
				} else {
					text +=
						`━━━━━━━━━━━━━━\n` +
						`✅ All matching users shown.`;
				}

				const sent =
					await message.reply(text);

				/*
				Only list uses pagination
				*/

				if (
					matchedUsers.length >
					PAGE_SIZE
				) {
					global.GoatBot.onReply.set(
						sent.messageID,
						{
							commandName:
								this.config.name,

							messageID:
								sent.messageID,

							threadID,

							author:
								senderID,

							action: "list",

							targetCount,

							users:
								matchedUsers,

							page: 1,

							pageSize:
								PAGE_SIZE
						}
					);
				}

				return;
			}

			/*
			========================================
			KICK
			========================================
			*/

			const botID =
				api.getCurrentUserID();

			const botAdmin =
				threadInfo.adminIDs.some(
					item =>
						item.id == botID
				);

			if (!botAdmin) {
				return message.reply(
					"❌ Bot must be admin to remove members."
				);
			}

			if (matchedUsers.length === 0) {
				return message.reply(
					`✅ No members found with exactly ${targetCount} message(s).`
				);
			}

			let success = 0;
			let failed = 0;
			let skipped = 0;

			/*
			IMPORTANT:
			Kick-এর ক্ষেত্রে কোনো 50 limit নেই।
			*/

			for (const user of matchedUsers) {
				/*
				Bot নিজেকে kick করবে না
				*/

				if (
					String(user.userID) ===
					String(botID)
				) {
					skipped++;
					continue;
				}

				/*
				Group admin-কে kick করবে না
				*/

				const isAdmin =
					threadInfo.adminIDs.some(
						item =>
							String(item.id) ===
							String(user.userID)
					);

				if (isAdmin) {
					skipped++;
					continue;
				}

				try {
					/*
					পুরনো working unactive
					code-এর exact method
					*/

					await api.removeUserFromGroup(
						user.userID,
						threadID
					);

					success++;

					await new Promise(
						resolve =>
							setTimeout(
								resolve,
								1000
							)
					);

				} catch (e) {
					failed++;

					console.log(
						`[INACTIVE] Failed to remove ${user.userID}:`,
						e.message
					);
				}
			}

			return message.reply(
				`🧹 INACTIVE CLEANUP\n\n` +
				`🎯 Exact count: ${targetCount}\n` +
				`👥 Found: ${matchedUsers.length}\n` +
				`✅ Removed: ${success}\n` +
				`⏭️ Skipped: ${skipped}\n` +
				`❌ Failed: ${failed}`
			);

		} catch (err) {
			console.log(err);

			return message.reply(
				"❌ Error: " + err.message
			);
		}
	},

	/*
	========================================
	REPLY PAGINATION
	========================================
	*/

	onReply: async function ({
		event,
		message,
		Reply
	}) {
		try {
			if (
				!Reply ||
				Reply.action !== "list"
			) {
				return;
			}

			/*
			শুধু যে user list চালিয়েছে
			সে next page দেখতে পারবে
			*/

			if (
				Reply.author &&
				String(event.senderID) !==
					String(Reply.author)
			) {
				return;
			}

			const users =
				Reply.users || [];

			const pageSize =
				Reply.pageSize || 50;

			const nextPage =
				(Reply.page || 1) + 1;

			const start =
				(nextPage - 1) *
				pageSize;

			const end =
				start + pageSize;

			const pageUsers =
				users.slice(
					start,
					end
				);

			if (
				pageUsers.length === 0
			) {
				return message.reply(
					`✅ This is the last page.\n\n` +
					`👥 Total: ${users.length}`
				);
			}

			const totalPages =
				Math.ceil(
					users.length /
					pageSize
				);

			let list = "";

			for (
				let i = 0;
				i < pageUsers.length;
				i++
			) {
				const user =
					pageUsers[i];

				const serial =
					start + i + 1;

				const name =
					user.name ||
					user.nickname ||
					"Unknown";

				list +=
					`${serial}. ${name}\n` +
					`   └─ UID: ${user.userID}\n` +
					`   └─ Count: ${Number(user.count) || 0}\n\n`;
			}

			let text =
				`📊 INACTIVE LIST\n\n` +
				`🎯 Exact count: ${Reply.targetCount}\n` +
				`👥 Total found: ${users.length}\n` +
				`📄 Page: ${nextPage}/${totalPages}\n\n` +
				list;

			if (
				end < users.length
			) {
				text +=
					`━━━━━━━━━━━━━━\n` +
					`👉 Reply to this message for next 50 users.`;
			} else {
				text +=
					`━━━━━━━━━━━━━━\n` +
					`✅ This is the last page.`;
			}

			const sent =
				await message.reply(text);

			/*
			More page থাকলে
			পরের reply register হবে
			*/

			if (
				end < users.length
			) {
				global.GoatBot.onReply.set(
					sent.messageID,
					{
						commandName:
							this.config.name,

						messageID:
							sent.messageID,

						threadID:
							event.threadID,

						author:
							Reply.author,

						action: "list",

						targetCount:
							Reply.targetCount,

						users,

						page: nextPage,

						pageSize
					}
				);
			}

		} catch (err) {
			console.log(err);

			return message.reply(
				"❌ Error: " + err.message
			);
		}
	}
};
