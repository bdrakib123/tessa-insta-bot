const { resolveExplicitTarget } = require("../../bot/utils/igTarget");
const { writeFileSync } = require("fs-extra");

module.exports = {
	config: {
		name: "admin",
		version: "1.1",
		author: "Hoon",
		countDown: 5,
		role: 5,

		description: {
			vi: "Thêm, xóa, sửa quyền admin",
			en: "Add, remove, edit admin role"
		},

		category: "box chat",

		guide: {
			vi:
				"   {pn} [add | -a] <uid | @tag>: Thêm quyền admin cho người dùng" +
				"\n          {pn} [remove | -r] <uid | @tag>: Xóa quyền admin của người dùng" +
				"\n          {pn} [list | -l]: Liệt kê danh sách admin",

			en:
				"   {pn} [add | -a] <uid | @tag>: Add admin role for user" +
				"\n          {pn} [remove | -r] <uid | @tag>: Remove admin role of user" +
				"\n          {pn} [list | -l]: List all admins"
		}
	},

	langs: {
		vi: {
			added: "✅ | Đã thêm quyền admin cho %1 người dùng:\n%2",
			alreadyAdmin: "\n⚠️ | %1 người dùng đã có quyền admin từ trước rồi:\n%2",
			missingIdAdd: "⚠️ | Vui lòng nhập ID hoặc tag người dùng muốn thêm quyền admin",

			removed: "✅ | Đã xóa quyền admin của %1 người dùng:\n%2",
			notAdmin: "⚠️ | %1 người dùng không có quyền admin:\n%2",
			missingIdRemove: "⚠️ | Vui lòng nhập ID hoặc tag người dùng muốn xóa quyền admin",

			listAdmin: "👑 | Danh sách admin:\n%1"
		},

		en: {
			added: "✅ | Added admin role for %1 users:\n%2",
			alreadyAdmin: "\n⚠️ | %1 users already have admin role:\n%2",
			missingIdAdd: "⚠️ | Please enter ID or tag user to add admin role",

			removed: "✅ | Removed admin role of %1 users:\n%2",
			notAdmin: "⚠️ | %1 users don't have admin role:\n%2",
			missingIdRemove: "⚠️ | Please enter ID or tag user to remove admin role",

			listAdmin: "👑 | List of admins:\n%1"
		}
	},

	onStart: async function ({
		api,
		message,
		args,
		usersData,
		event,
		getLang
	}) {
		const config = global.GoatBot.config;
		if (!Array.isArray(config.adminBot)) config.adminBot = [];
		config.adminBot = config.adminBot.map(String);

		// =====================================================
		// ADD ADMIN
		// =====================================================

		switch (args[0]) {

			case "add":
			case "-a": {

				let uids = [];

				/*
				 * 1. Mention
				 * admin add @user
				 */
				if (Object.keys(event.mentions || {}).length > 0) {

					uids = Object.keys(event.mentions);

				}

				/*
				 * 2. Reply
				 * admin add
				 * + reply to user's message
				 */
				else if (event.messageReply?.senderID) {

					uids = [event.messageReply.senderID];

				}

				/*
				 * 3. Direct UID
				 * admin add 100012345678
				 */
				else {

					uids = args
						.slice(1)
						.filter(uid => /^\d+$/.test(String(uid)))
						.map(String);
					if (uids.length === 0 && args[1]) {
						const resolved = await resolveExplicitTarget({ api, event, args: [args[1]] });
						if (resolved) uids = [String(resolved)];
					}

				}

				// No UID found
				if (uids.length === 0) {
					return message.reply(
						getLang("missingIdAdd")
					);
				}

				// Remove duplicate UID
				uids = [...new Set(uids.map(String))];

				const notAdminIds = [];
				const adminIds = [];

				const ownerBot = (config.ownerBot || []).map(String);

                                for (const uid of uids) {
                                        if (
                                                ownerBot.includes(String(uid)) ||
                                                config.adminBot.includes(uid)
                                        )
                                                adminIds.push(uid);
                                        else
                                                notAdminIds.push(uid);
                                }

				// Add new admins
				config.adminBot.push(...notAdminIds);

				// Get names
				const getNames = await Promise.all(
					uids.map(async uid => ({
						uid,
						name: await usersData.getName(uid)
					}))
				);

				// Save config
				writeFileSync(
					global.client.dirConfig,
					JSON.stringify(config, null, 2)
				);

				return message.reply(

					notAdminIds.length > 0
						? getLang(
							"added",
							notAdminIds.length,
							getNames
								.filter(({ uid }) =>
									notAdminIds.includes(uid)
								)
								.map(({ uid, name }) =>
									`• ${name} (${uid})`
								)
								.join("\n")
						)
						: ""

					+

					adminIds.length > 0
						? getLang(
							"alreadyAdmin",
							adminIds.length,
							adminIds
								.map(uid => `• ${uid}`)
								.join("\n")
						)
						: ""
				);
			}


			// =================================================
			// REMOVE ADMIN
			// =================================================

			case "remove":
			case "-r": {

				let uids = [];

				/*
				 * 1. Mention
				 */
				if (Object.keys(event.mentions || {}).length > 0) {

					uids = Object.keys(event.mentions);

				}

				/*
				 * 2. Reply
				 */
				else if (event.messageReply?.senderID) {

					uids = [event.messageReply.senderID];

				}

				/*
				 * 3. Direct UID
				 */
				else {

					uids = args
						.slice(1)
						.filter(uid => /^\d+$/.test(String(uid)))
						.map(String);
					if (uids.length === 0 && args[1]) {
						const resolved = await resolveExplicitTarget({ api, event, args: [args[1]] });
						if (resolved) uids = [String(resolved)];
					}

				}

				// No UID
				if (uids.length === 0) {
					return message.reply(
						getLang("missingIdRemove")
					);
				}

				// Remove duplicates
				uids = [...new Set(uids)];

				const notAdminIds = [];
				const adminIds = [];

				for (const uid of uids) {

					if (config.adminBot.includes(uid))
						adminIds.push(uid);
					else
						notAdminIds.push(uid);
				}

				// Remove admins
				const ownerBot = (config.ownerBot || []).map(String);

                                for (const uid of adminIds) {

                                        if (ownerBot.includes(String(uid)))
                                                continue;

                                        const index = config.adminBot.indexOf(uid);

                                        if (index !== -1) {
                                                config.adminBot.splice(index, 1);
					}
				}

				// Get names
				const getNames = await Promise.all(
					adminIds.map(async uid => ({
						uid,
						name: await usersData.getName(uid)
					}))
				);

				// Save config
				writeFileSync(
					global.client.dirConfig,
					JSON.stringify(config, null, 2)
				);

				return message.reply(

					adminIds.length > 0
						? getLang(
							"removed",
							adminIds.length,
							getNames
								.map(({ uid, name }) =>
									`• ${name} (${uid})`
								)
								.join("\n")
						)
						: ""

					+

					notAdminIds.length > 0
						? getLang(
							"notAdmin",
							notAdminIds.length,
							notAdminIds
								.map(uid => `• ${uid}`)
								.join("\n")
						)
						: ""
				);
			}


			// =================================================
			// LIST ADMINS
			// =================================================

			case "list":
			case "-l": {

				const getNames = await Promise.all(
					config.adminBot.map(async uid => ({
						uid,
						name: await usersData.getName(uid)
					}))
				);

				return message.reply(
					getLang(
						"listAdmin",
						getNames
							.map(({ uid, name }) =>
								`• ${name} (${uid})`
							)
							.join("\n")
					)
				);
			}


			// =================================================
			// DEFAULT
			// =================================================

			default:
				return message.SyntaxError();
		}
	}
};