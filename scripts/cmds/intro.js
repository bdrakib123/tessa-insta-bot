module.exports = {
	config: {
		name: "intro",
		version: "1.0",
		author: "Hoon",
		countDown: 3,
		role: 3,
		shortDescription: {
			en: "Set or view user intro"
		},
		longDescription: {
			en: "Users can set their own intro and anyone can view it."
		},
		category: "user",
		guide: {
			en: "{pn} add <intro>\n"
				+ "{pn}\n"
				+ "{pn} del\n"
				+ "{pn} @mention\n"
				+ "Reply + {pn}"
		}
	},

	onStart: async function ({ api, message, event, args, usersData }) {
		let targetID = event.senderID;

		// Reply -> show intro
		if (event.messageReply) {
			targetID = event.messageReply.senderID;
			const user = await usersData.get(targetID);
			const intro = user?.data?.intro;

			return message.reply(
				intro
					? `📝 ${user.name}'s Intro:\n\n${intro}`
					: "❌ এই ইউজার এখনো কোনো ইন্ট্রো সেট করেনি।"
			);
		}

		// Mention -> show intro
		if (Object.keys(event.mentions || {}).length > 0) {
			targetID = Object.keys(event.mentions || {})[0];
			const user = await usersData.get(targetID);
			const intro = user?.data?.intro;

			return message.reply(
				intro
					? `📝 ${user.name}'s Intro:\n\n${intro}`
					: "❌ এই ইউজার এখনো কোনো ইন্ট্রো সেট করেনি।"
			);
		}

		// Instagram @handles and profile links are a fallback when the
		// normalized DM event does not include mention IDs.
		if (args[0] && (args[0].startsWith("@") || /instagram\\.com\\//i.test(args[0]))) {
			const link = args[0].match(/instagram\\.com\\/([A-Za-z0-9._]+)/i);
			const handle = link ? link[1] : args[0].replace(/^@/, "");
			try {
				const profile = await api.getUserProfile(handle);
				targetID = String(profile?.id || profile?.pk || profile?.user_id || "");
				if (!targetID) return message.reply("❌ Instagram user ID পাওয়া যায়নি।");
				const user = await usersData.get(targetID);
				const intro = user?.data?.intro;
				return message.reply(
					intro
						? `📝 ${user.name || profile.username || handle}'s Intro:\\n\\n${intro}`
						: "❌ এই ইউজার এখনো কোনো ইন্ট্রো সেট করেনি।"
				);
			} catch (error) {
				return message.reply("❌ Instagram profile পাওয়া যায়নি।");
			}
		}

		// No args -> own intro
		if (!args.length) {
			const user = await usersData.get(event.senderID);
			const intro = user?.data?.intro;

			return message.reply(
				intro
					? `📝 Your Intro:\n\n${intro}`
					: "❌ তুমি এখনো কোনো ইন্ট্রো সেট করোনি।\n\nব্যবহার:\nintro add <তোমার ইন্ট্রো>"
			);
		}

		const action = args[0].toLowerCase();

		// Add intro
		if (action === "add") {
			const intro = args.slice(1).join(" ").trim();

			if (!intro)
				return message.reply("⚠️ ব্যবহার:\nintro add <তোমার ইন্ট্রো>");

			const user = await usersData.get(event.senderID);

			await usersData.set(event.senderID, {
				data: {
					...(user.data || {}),
					intro
				}
			});

			return message.reply("✅ তোমার ইন্ট্রো সফলভাবে সেট হয়েছে।");
		}

		// Delete intro
		if (action === "del" || action === "delete" || action === "remove") {
			const user = await usersData.get(event.senderID);

			if (!user?.data?.intro)
				return message.reply("❌ তোমার কোনো ইন্ট্রো নেই।");

			delete user.data.intro;

			await usersData.set(event.senderID, {
				data: user.data
			});

			return message.reply("🗑️ তোমার ইন্ট্রো মুছে ফেলা হয়েছে।");
		}

		return message.reply(
			"📖 ব্যবহার:\n\n"
			+ "• intro add <ইন্ট্রো>\n"
			+ "• intro\n"
			+ "• intro del\n"
			+ "• intro @mention\n"
			+ "• Reply + intro"
		);
	}
};
