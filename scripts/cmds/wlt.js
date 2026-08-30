const { client } = global;
const { writeFileSync } = require("fs-extra");

module.exports = {
	config: {
		name: "whitelistthread",
		aliases: ["wlt"],
		version: "2.0",
		author: "NTKhang",
		countDown: 5,
		role: 2,
		description: {
			en: "Add, remove, edit whiteListThreadIds role"
		},
		category: "admin",

		guide: {
			en:
				"   {pn} [add | -a | +] [<tid>...]: Add whitelist thread"
				+ "\n   {pn} [remove | rm | -r | -] [<tid>...]: Remove whitelist thread"
				+ "\n   {pn} [list | -l]: List all whitelist threads"
				+ "\n   {pn} [mode | -m] <on|off>: Turn whitelist mode on/off"
				+ "\n   {pn} [mode | -m] noti <on|off>: Turn notification on/off"
		}
	},

	langs: {
		en: {
			added:
				"\n╭─✦✅ | 𝙰𝚍𝚍𝚎𝚍 %1 𝚝𝚑𝚛𝚎𝚊𝚍/𝚜\n%2",

			alreadyAdmin:
				"╭✦⚠️ | 𝙰𝚕𝚛𝚎𝚊𝚍𝚢 𝚊𝚍𝚍𝚎𝚍 %1 𝚝𝚑𝚛𝚎𝚊𝚍𝚜\n%2\n",

			missingAdd:
				"⚠️ | 𝙿𝚕𝚎𝚊𝚜𝚎 𝚎𝚗𝚝𝚎𝚛 𝚃𝙸𝙳 𝚝𝚘 𝚊𝚍𝚍 𝚠𝚑𝚒𝚝𝚎𝙻𝚒𝚜𝚝𝚃𝚑𝚛𝚎𝚊𝚍 𝚛𝚘𝚕𝚎",

			removed:
				"\n╭✦✅ | 𝚁𝚎𝚖𝚘𝚟𝚎𝚍 %1 𝚝𝚑𝚛𝚎𝚊𝚍/𝚜\n%2",

			notAdmin:
				"╭✦❎ | 𝙳𝚒𝚍𝚗'𝚝 𝚊𝚍𝚍𝚎𝚍 %1 𝚝𝚑𝚛𝚎𝚊𝚍/𝚜\n%2\n",

			missingIdRemove:
				"⚠️ | 𝙿𝚕𝚎𝚊𝚜𝚎 𝚎𝚗𝚝𝚎𝚛 𝚃𝙸𝙳 𝚝𝚘 𝚛𝚎𝚖𝚘𝚟𝚎 𝚠𝚑𝚒𝚝𝚎𝙻𝚒𝚜𝚝𝚃𝚑𝚛𝚎𝚊𝚍 𝚛𝚘𝚕𝚎",

			listAdmin:
				"╭✦✨ | 𝙻𝚒𝚜𝚝 𝚘𝚏 𝚃𝚑𝚛𝚎𝚊𝚍𝙸𝚍𝚜\n%1\n╰─────────────────⧕",

			turnedOn:
				"✅ | 𝚃𝚞𝚛𝚗𝚎𝚍 𝚘𝚗 𝚝𝚑𝚎 𝚖𝚘𝚍𝚎 𝚘𝚗𝚕𝚢 𝚠𝚑𝚒𝚝𝚎𝙻𝚒𝚜𝚝𝚃𝚑𝚛𝚎𝚊𝚍𝙸𝚍𝚜 𝚌𝚊𝚗 𝚞𝚜𝚎 𝚋𝚘𝚝",

			turnedOff:
				"❎ | 𝚃𝚞𝚛𝚗𝚎𝚍 𝚘𝚏𝚏 𝚝𝚑𝚎 𝚖𝚘𝚍𝚎 𝚘𝚗𝚕𝚢 𝚠𝚑𝚒𝚝𝚎𝙻𝚒𝚜𝚝𝚃𝚑𝚛𝚎𝚊𝚍𝙸𝚍𝚜 𝚌𝚊𝚗 𝚞𝚜𝚎 𝚋𝚘𝚝",

			turnedOnNoti:
				"✅ | 𝚃𝚞𝚛𝚗𝚎𝚍 𝚘𝚗 𝚝𝚑𝚎 𝚗𝚘𝚝𝚒𝚏𝚒𝚌𝚊𝚝𝚒𝚘𝚗 𝚠𝚑𝚎𝚗 𝚝𝚑𝚛𝚎𝚊𝚍 𝚒𝚜 𝚗𝚘𝚝 𝚠𝚑𝚒𝚝𝚎𝙻𝚒𝚜𝚝𝚃𝚑𝚛𝚎𝚊𝚍𝙸𝚍𝚜",

			turnedOffNoti:
				"❎ | 𝚃𝚞𝚛𝚗𝚎𝚍 𝚘𝚏𝚏 𝚝𝚑𝚎 𝚗𝚘𝚝𝚒𝚏𝚒𝚌𝚊𝚝𝚒𝚘𝚗 𝚠𝚑𝚎𝚗 𝚝𝚑𝚛𝚎𝚊𝚍 𝚒𝚜 𝚗𝚘𝚝 𝚠𝚑𝚒𝚝𝚎𝙻𝚒𝚜𝚝𝚃𝚑𝚛𝚎𝚊𝚍𝙸𝚍𝚜"
		}
	},

	onStart: async function ({

		message,
		args,
		event,
		getLang,
		api
	}) {

                // Always use the latest runtime config.
                // Avoid stale config after config reload.
                const config = global.GoatBot.config;


		/*
		 * Make sure config structure exists
		 */
		if (!config.whiteListModeThread) {
			config.whiteListModeThread = {
				enable: false,
				whiteListThreadIds: []
			};
		}

		if (!Array.isArray(config.whiteListModeThread.whiteListThreadIds)) {
			config.whiteListModeThread.whiteListThreadIds = [];
		}

		/*
		 * Normalize existing TIDs to strings
		 */
		config.whiteListModeThread.whiteListThreadIds =
			config.whiteListModeThread.whiteListThreadIds.map(String);

		const command = String(args[0] || "").toLowerCase();

		switch (command) {

			// ==========================================
			// ADD
			// ==========================================

			case "add":
			case "-a":
			case "+": {

				let tids = args
					.slice(1)
					.filter(arg => /^\d+$/.test(String(arg)))
					.map(String);

				/*
				 * No TID = current thread
				 */
				if (tids.length === 0) {
					tids = [String(event.threadID)];
				}

				/*
				 * Remove duplicate TIDs
				 */
				tids = [...new Set(tids)];

				const notAdminIds = [];
				const alreadyAdded = [];

				for (const tid of tids) {

					if (
						config.whiteListModeThread.whiteListThreadIds
							.includes(tid)
					) {
						alreadyAdded.push(tid);
					} else {
						notAdminIds.push(tid);
					}
				}

				/*
				 * Add new TIDs
				 */
				config.whiteListModeThread.whiteListThreadIds.push(
					...notAdminIds
				);

				/*
				 * Get thread names safely
				 */
				const addedNames = await getThreadNames(
					api,
					notAdminIds
				);

				/*
				 * Get already added names too
				 */
				const alreadyNames = await getThreadNames(
					api,
					alreadyAdded
				);

				/*
				 * Save config
				 */
				saveConfig();

				let reply = "";

				if (notAdminIds.length > 0) {

					reply += getLang(
						"added",
						notAdminIds.length,
						notAdminIds
							.map(tid => {

								const item =
									addedNames.find(
										x => x.tid === tid
									);

								const name =
									item?.name ||
									"Unknown Group";

								return (
									`├‣ 𝚃𝙷𝚁𝙴𝙰𝙳 𝙽𝙰𝙼𝙴: ${name}\n` +
									`╰‣ 𝚃𝙷𝚁𝙴𝙰𝙳 𝙸𝙳: ${tid}`
								);
							})
							.join("\n")
					);
				}

				if (alreadyAdded.length > 0) {

					reply += getLang(
						"alreadyAdmin",
						alreadyAdded.length,
						alreadyAdded
							.map(tid => {

								const item =
									alreadyNames.find(
										x => x.tid === tid
									);

								const name =
									item?.name ||
									"Unknown Group";

								return (
									`├‣ 𝚃𝙷𝚁𝙴𝙰𝙳 𝙽𝙰𝙼𝙴: ${name}\n` +
									`╰‣ 𝚃𝙷𝚁𝙴𝙰𝙳 𝙸𝙳: ${tid}`
								);
							})
							.join("\n")
					);
				}

				return message.reply(
					reply || "⚠️ | No thread found."
				);
			}

			// ==========================================
			// REMOVE
			// ==========================================

			case "remove":
			case "rm":
			case "-r":
			case "-": {

				let tids = args
					.slice(1)
					.filter(arg => /^\d+$/.test(String(arg)))
					.map(String);

				if (tids.length === 0) {
					tids = [String(event.threadID)];
				}

				tids = [...new Set(tids)];

				const removed = [];
				const notFound = [];

				for (const tid of tids) {

					if (
						config.whiteListModeThread.whiteListThreadIds
							.includes(tid)
					) {
						removed.push(tid);
					} else {
						notFound.push(tid);
					}
				}

				/*
				 * Remove
				 */
				config.whiteListModeThread.whiteListThreadIds =
					config.whiteListModeThread.whiteListThreadIds
						.filter(tid => !removed.includes(tid));

				const removedNames = await getThreadNames(
					api,
					removed
				);

				const notFoundNames = await getThreadNames(
					api,
					notFound
				);

				saveConfig();

				let reply = "";

				if (removed.length > 0) {

					reply += getLang(
						"removed",
						removed.length,
						removed
							.map(tid => {

								const item =
									removedNames.find(
										x => x.tid === tid
									);

								const name =
									item?.name ||
									"Unknown Group";

								return (
									`├‣ 𝚃𝙷𝚁𝙴𝙰𝙳 𝙽𝙰𝙼𝙴: ${name}\n` +
									`╰‣ 𝚃𝙷𝚁𝙴𝙰𝙳 𝙸𝙳: ${tid}`
								);
							})
							.join("\n")
					);
				}

				if (notFound.length > 0) {

					reply += getLang(
						"notAdmin",
						notFound.length,
						notFound
							.map(tid => {

								const item =
									notFoundNames.find(
										x => x.tid === tid
									);

								const name =
									item?.name ||
									"Unknown Group";

								return (
									`├‣ 𝚃𝙷𝚁𝙴𝙰𝙳 𝙽𝙰𝙼𝙴: ${name}\n` +
									`╰‣ 𝚃𝙷𝚁𝙴𝙰𝙳 𝙸𝙳: ${tid}`
								);
							})
							.join("\n")
					);
				}

				return message.reply(
					reply || "⚠️ | No thread found."
				);
			}

			// ==========================================
			// LIST
			// ==========================================

			case "list":
			case "-l": {

				const tids =
					config.whiteListModeThread.whiteListThreadIds;

				if (tids.length === 0) {
					return message.reply(
						"📭 | Whitelist thread list is empty."
					);
				}

				const threadNames =
					await getThreadNames(api, tids);

				const list = tids
					.map((tid, index) => {

						const item =
							threadNames.find(
								x => x.tid === tid
							);

						const name =
							item?.name ||
							"Unknown Group";

						return (
							`╭─〔 ${index + 1} 〕\n` +
							`├‣ 𝚃𝙷𝚁𝙴𝙰𝙳 𝙽𝙰𝙼𝙴: ${name}\n` +
							`╰‣ 𝚃𝙷𝚁𝙴𝙰𝙳 𝙸𝙳: ${tid}`
						);
					})
					.join("\n");

				return message.reply(
					getLang("listAdmin", list)
				);
			}

			// ==========================================
			// MODE
			// ==========================================

			case "mode":
			case "m":
			case "-m": {

				let isSetNoti = false;
				let index = 1;

				if (
					String(args[1] || "").toLowerCase() === "noti"
				) {
					isSetNoti = true;
					index = 2;
				}

				const option =
					String(args[index] || "").toLowerCase();

				const value =
					option === "on"
						? true
						: option === "off"
							? false
							: null;

				if (value === null) {
					return message.reply(
						"⚠️ | Please specify `on` or `off`."
					);
				}

				if (isSetNoti) {

					config.hideNotiMessage.whiteListModeThread =
						!value;

					await message.reply(
						getLang(
							value
								? "turnedOnNoti"
								: "turnedOffNoti"
						)
					);

				} else {

					config.whiteListModeThread.enable =
						value;

					await message.reply(
						getLang(
							value
								? "turnedOn"
								: "turnedOff"
						)
					);
				}

				saveConfig();

				return;
			}

			// ==========================================
			// DEFAULT
			// ==========================================

			default:
				return message.reply(
					getLang("missingAdd")
				);
		}
	}
};


/*
 * ==================================================
 * GET THREAD NAME
 * ==================================================
 *
 * New FCA versions may return different fields.
 *
 */

async function getThreadName(api, tid) {

	try {

		if (
			!api ||
			typeof api.getThreadInfo !== "function"
		) {
			return "Unknown Group";
		}

		const info =
			await api.getThreadInfo(String(tid));

		if (!info) {
			return "Unknown Group";
		}

		/*
		 * Try all common fields
		 */
		const possibleNames = [
			info.threadName,
			info.name,
			info.thread_name,
			info.title,
			info.chatName,
			info.threadTitle,
			info.subject
		];

		for (const value of possibleNames) {

			if (
				value !== null &&
				value !== undefined &&
				String(value).trim() !== "" &&
				String(value).toLowerCase() !== "null"
			) {
				return String(value).trim();
			}
		}

		/*
		 * Some FCA structures can contain
		 * thread info inside thread.
		 */
		if (info.thread) {

			const nestedNames = [
				info.thread.threadName,
				info.thread.name,
				info.thread.title
			];

			for (const value of nestedNames) {

				if (
					value !== null &&
					value !== undefined &&
					String(value).trim() !== ""
				) {
					return String(value).trim();
				}
			}
		}

		return "Unknown Group";

	} catch (error) {

		console.log(
			`[WLT] Failed to get name for ${tid}:`,
			error.message
		);

		return "Unknown Group";
	}
}


/*
 * ==================================================
 * GET MULTIPLE THREAD NAMES
 * ==================================================
 */

async function getThreadNames(api, tids) {

	if (!Array.isArray(tids) || tids.length === 0) {
		return [];
	}

	const results = [];

	/*
	 * Do requests concurrently
	 */
	await Promise.all(
		tids.map(async tid => {

			const name =
				await getThreadName(api, tid);

			results.push({
				tid: String(tid),
				name
			});
		})
	);

	/*
	 * Keep original TID order
	 */
	return tids.map(tid => {

		const found =
			results.find(
				item =>
					item.tid === String(tid)
			);

		return {
			tid: String(tid),
			name:
				found?.name ||
				"Unknown Group"
		};
	});
}


/*
 * ==================================================
 * SAVE CONFIG
 * ==================================================
 */

function saveConfig() {

	try {
                const config = global.GoatBot.config;

		writeFileSync(
			client.dirConfig,
			JSON.stringify(
				config,
				null,
				2
			)
		);

	} catch (error) {

		console.error(
			"[WLT] Failed to save config:",
			error
		);
	}
}
