const { findUid } = global.utils;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

module.exports = {
	config: {
		name: "adduser",
		version: "2.0",
		author: "Rakib",
		countDown: 5,
		role: 1,
		description: {
			en: "Add user to group chat"
		},
		category: "box chat",
		guide: {
			en: "{pn} [facebook profile link | uid]"
		}
	},

	langs: {
		en: {
			alreadyInGroup: "Already in group",
			successAdd: "✅ Successfully added %1 user(s) to the group.",
			waitApproval: "⏳ %1 user(s) were sent for group approval.",
			failedAdd: "❌ Failed to add %1 user(s):",
			invalidLink: "Please enter a valid Facebook profile link.",
			cannotGetUid: "Cannot get UID of this user.",
			linkNotExist: "This Facebook profile does not exist.",
			cannotAddUser: "Facebook did not confirm that this user was added.",
			verificationFailed: "Add request was sent, but membership could not be verified."
		}
	},

	onStart: async function ({
		message,
		api,
		event,
		args,
		threadsData,
		getLang
	}) {
		if (!args.length) {
			return message.reply(
				"❌ Please provide a Facebook profile link or UID."
			);
		}

		const threadID = String(event.threadID);
		const botID = String(api.getCurrentUserID());

		let threadData;

		try {
			threadData = await threadsData.get(threadID);
		} catch (error) {
			console.error("[ADDUSER] threadsData.get:", error);
			return message.reply("❌ Failed to load group information.");
		}

		const members = Array.isArray(threadData?.members)
			? threadData.members
			: [];

		const approvalMode = Boolean(threadData?.approvalMode);

		const regExMatchFB =
			/(?:https?:\/\/)?(?:www\.)?(?:facebook|fb|m\.facebook)\.(?:com|me)\/(?:(?:\w)*#!\/)?(?:pages\/)?(?:[\w\-]*\/)*([\w\-\.]+)(?:\/)?/i;

		const failed = [];
		const added = [];
		const sentForApproval = [];

		function pushFailed(input, reason) {
			failed.push({
				input: String(input),
				reason: reason || getLang("cannotAddUser")
			});
		}

		async function verifyMember(uid) {
			/*
			 * Give Facebook/FCA a little time to update.
			 */
			for (let attempt = 1; attempt <= 3; attempt++) {
				try {
					const info = await api.getThreadInfo(threadID);

					/*
					 * Most FCA versions expose participantIDs.
					 */
					if (Array.isArray(info?.participantIDs)) {
						const found = info.participantIDs.some(
							id => String(id) === String(uid)
						);

						if (found)
							return true;
					}

					/*
					 * Some versions expose userInfo.
					 */
					if (info?.userInfo && typeof info.userInfo === "object") {
						if (info.userInfo[String(uid)])
							return true;
					}

					/*
					 * Some versions expose participants.
					 */
					if (Array.isArray(info?.participants)) {
						const found = info.participants.some(user =>
							String(
								user?.userID ??
								user?.id ??
								user?.uid
							) === String(uid)
						);

						if (found)
							return true;
					}

				} catch (error) {
					console.error(
						`[ADDUSER] Verification attempt ${attempt}:`,
						error?.message || error
					);
				}

				if (attempt < 3)
					await sleep(1500);
			}

			return false;
		}

		for (const item of args) {
			const input = String(item).trim();

			if (!input)
				continue;

			let uid = null;

			/*
			 * Direct UID
			 */
			if (/^\d+$/.test(input)) {
				uid = input;
			}

			/*
			 * Facebook profile URL
			 */
			else if (regExMatchFB.test(input)) {
				for (let attempt = 1; attempt <= 10; attempt++) {
					try {
						uid = await findUid(input);
						break;
					} catch (error) {
						const name = error?.name;

						if (
							name === "SlowDown" ||
							name === "CannotGetData"
						) {
							if (attempt < 10)
								await sleep(1000);

							continue;
						}

						pushFailed(
							input,
							name === "InvalidLink"
								? getLang("invalidLink")
								: name === "CannotGetData"
								? getLang("cannotGetUid")
								: name === "LinkNotExist"
								? getLang("linkNotExist")
								: error?.message || getLang("cannotGetUid")
						);

						break;
					}
				}
			}

			else {
				pushFailed(
					input,
					getLang("invalidLink")
				);

				continue;
			}

			if (!uid)
				continue;

			uid = String(uid);

			/*
			 * Never try to add the bot itself.
			 */
			if (uid === botID) {
				pushFailed(
					input,
					"Bot is already in this group."
				);
				continue;
			}

			/*
			 * Local cache check.
			 */
			const cachedMember = members.find(
				member =>
					String(member?.userID) === uid &&
					member?.inGroup
			);

			if (cachedMember) {
				pushFailed(
					input,
					getLang("alreadyInGroup")
				);
				continue;
			}

			/*
			 * Fresh check before adding.
			 */
			try {
				const freshInfo = await api.getThreadInfo(threadID);

				if (Array.isArray(freshInfo?.participantIDs)) {
					const alreadyThere =
						freshInfo.participantIDs.some(
							id => String(id) === uid
						);

					if (alreadyThere) {
						pushFailed(
							input,
							getLang("alreadyInGroup")
						);
						continue;
					}
				}
			} catch (error) {
				console.error(
					"[ADDUSER] Fresh member check:",
					error?.message || error
				);
			}

			/*
			 * Actual add operation.
			 */
			try {
				console.log(
					`[ADDUSER] Trying to add ${uid} -> ${threadID}`
				);

				const result = await api.addUserToGroup(
					uid,
					threadID
				);

				console.log(
					`[ADDUSER] FCA response for ${uid}:`,
					result
				);

				/*
				 * IMPORTANT:
				 * addUserToGroup() in wonfca can resolve after
				 * MQTT acknowledgement, not necessarily after
				 * the member appears in the group.
				 *
				 * Therefore verify with fresh thread info.
				 */
				const verified = await verifyMember(uid);

				if (verified) {
					added.push(uid);
				}
				else if (approvalMode) {
					/*
					 * The request may now be waiting for group approval.
					 * Do NOT call it successfully added.
					 */
					sentForApproval.push(uid);
				}
				else {
					pushFailed(
						input,
						getLang("verificationFailed")
					);
				}

			} catch (error) {
				console.error(
					`[ADDUSER] Failed ${uid}:`,
					error
				);

				pushFailed(
					input,
					error?.message ||
					getLang("cannotAddUser")
				);
			}

			await sleep(800);
		}

		let msg = "";

		if (added.length) {
			msg += getLang(
				"successAdd",
				added.length
			) + "\n\n";
		}

		if (sentForApproval.length) {
			msg += getLang(
				"waitApproval",
				sentForApproval.length
			) + "\n";
			msg += `🆔 ${sentForApproval.join(", ")}\n\n`;
		}

		if (failed.length) {
			msg += getLang(
				"failedAdd",
				failed.length
			) + "\n";

			for (const item of failed) {
				msg +=
					`• ${item.input}\n` +
					`  └ ${item.reason}\n`;
			}
		}

		if (!msg) {
			msg = "❌ No users were processed.";
		}

		return message.reply(msg.trim());
	}
};
