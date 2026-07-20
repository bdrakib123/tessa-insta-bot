module.exports = {
	config: {
		name: "vip",
		version: "1.0",
		author: "Rakib",
		role: 2,
		category: "config",
		shortDescription: "Temporary VIP manager",
		guide: {
			en: "{pn} add [uid / mention / reply]\n{pn} rm [uid / mention / reply]\n{pn} list"
		}
	},

	onStart: async function ({ args, message, usersData, event }) {
		if (!global.GoatBot.config.premiumUsers)
			global.GoatBot.config.premiumUsers = [];

		const vip = global.GoatBot.config.premiumUsers;

		// UID বের করার হেলপার ফাংশন (Reply, Mention, অথবা Direct Args থেকে)
		function getTargetUID() {
			// ১. রিপ্লাই করা থাকলে সেখান থেকে UID নিবে
			if (event.type === "message_reply") {
				return event.messageReply.senderID;
			}
			// ২. মেনশন করা থাকলে প্রথম মেনশন থেকে UID নিবে
			if (Object.keys(event.mentions || {}).length > 0) {
				return Object.keys(event.mentions)[0];
			}
			// ৩. কোনো UID সরাসরি লিখে দিলে সেটা নিবে
			if (args[1] && !isNaN(args[1])) {
				return args[1];
			}
			return null;
		}

		switch ((args[0] || "").toLowerCase()) {

			case "add": {
				const uid = getTargetUID();
				if (!uid)
					return message.reply("⚠️ | অনুগ্রহ করে একজন ব্যবহারকারীকে মেনশন করুন, মেসেজে রিপ্লাই দিন অথবা UID প্রদান করুন।");

				if (vip.includes(uid))
					return message.reply("✅ | এই ব্যবহারকারী ইতিমধ্যেই VIP তালিকায় আছেন।");

				vip.push(uid);

				let name = uid;
				try {
					const user = await usersData.get(uid);
					if (user?.name)
						name = user.name;
				} catch {}

				return message.reply(
`👑 VIP Added

Name: ${name}
UID: ${uid}

⚠️ Temporary VIP only.
It will reset after bot restart.`
				);
			}

			case "rm":
			case "remove": {
				const uid = getTargetUID();
				if (!uid)
					return message.reply("⚠️ | অনুগ্রহ করে একজন ব্যবহারকারীকে মেনশন করুন, মেসেজে রিপ্লাই দিন অথবা UID প্রদান করুন।");

				const index = vip.indexOf(uid);

				if (index === -1)
					return message.reply("❌ | এই ব্যবহারকারী VIP তালিকায় নেই।");

				vip.splice(index, 1);

				let name = uid;
				try {
					const user = await usersData.get(uid);
					if (user?.name)
						name = user.name;
				} catch {}

				return message.reply(
`✅ VIP Removed

Name: ${name}
UID: ${uid}`
				);
			}

			case "list": {
				if (!vip.length)
					return message.reply("📭 VIP list is empty.");

				let text = "👑 Temporary VIP Users\n\n";

				for (let i = 0; i < vip.length; i++) {
					let name = vip[i];
					try {
						const user = await usersData.get(vip[i]);
						if (user?.name)
							name = user.name;
					} catch {}

					text += `${i + 1}. ${name}\n${vip[i]}\n\n`;
				}

				text += "⚠️ These VIPs will be removed after bot restart.";

				return message.reply(text);
			}

			default:
				return message.reply(
`👑 VIP Manager

${global.GoatBot.config.prefix}vip add [uid / reply / mention]
${global.GoatBot.config.prefix}vip rm [uid / reply / mention]
${global.GoatBot.config.prefix}vip list`
				);
		}
	}
};
