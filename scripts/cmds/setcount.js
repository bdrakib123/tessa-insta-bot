module.exports = {
	config: {
		name: "setcount",
		version: "1.0",
		author: "Rakib",
		countDown: 5,
		role: 5,

		description: {
			en: "Set fake or custom message count for members safely"
		},

		category: "group",

		guide: {
			en:
				"{pn} random <min> <max> → Set random counts for everyone\n" +
				"{pn} all <number> → Set same count for everyone\n" +
				"{pn} @user <number> → Set count for mentioned user\n" +
				"{pn} (reply) <number> → Set count for replied user"
		}
	},

	onStart: async function ({ args, message, event, threadsData }) {
		try {
			const threadID = event.threadID;
			const threadData = (await threadsData.get(threadID)) || {};
			const members = threadData.members || [];

			if (!members || members.length === 0) {
				return message.reply("❌ | No members found in database for this group.");
			}

			const type = (args[0] || "").toLowerCase();

			// 🎲 ১. র্যান্ডম কাউন্ট দেওয়া (একদম রিয়েল দেখাবে)
			if (type === "random") {
				const min = parseInt(args[1]) || 50;
				const max = parseInt(args[2]) || 500;

				const updatedMembers = members.map(m => ({
					...m,
					count: Math.floor(Math.random() * (max - min + 1)) + min
				}));

				await threadsData.set(threadID, updatedMembers, "members");
				return message.reply(`✅ | Success! Given random message counts (${min} - ${max}) to all ${members.length} members.`);
			}

			// 🔢 ২. সবাইকে একই নির্দিষ্ট কাউন্ট দেওয়া
			if (type === "all") {
				const count = parseInt(args[1]);
				if (isNaN(count)) {
					return message.reply("⚠️ | Please enter a valid number.\nExample: .setcount all 100");
				}

				const updatedMembers = members.map(m => ({
					...m,
					count: count
				}));

				await threadsData.set(threadID, updatedMembers, "members");
				return message.reply(`✅ | All ${members.length} members' message count set to ${count}!`);
			}

			// 👤 ৩. নির্দিষ্ট কাউকে কাউন্ট দেওয়া (Reply / Tag / UID)
			let targetID;
			let count;

			if (event.messageReply) {
				targetID = event.messageReply.senderID;
				count = parseInt(args[0]);
			} else if (Object.keys(event.mentions || {}).length > 0) {
				targetID = Object.keys(event.mentions)[0];
				count = parseInt(args[1]);
			} else if (args[0] && !isNaN(args[0]) && args[1] && !isNaN(args[1])) {
				targetID = args[0];
				count = parseInt(args[1]);
			}

			if (!targetID || isNaN(count)) {
				return message.reply(
					"⚠️ | Usage:\n" +
					".setcount random <min> <max> → Random counts for all\n" +
					".setcount all <number> → Same count for all\n" +
					".setcount @user <number> → Set count for tagged user\n" +
					".setcount (reply) <number> → Set count for replied user"
				);
			}

			let found = false;
			const updatedMembers = members.map(m => {
				if (String(m.userID || m.id) === String(targetID)) {
					found = true;
					return { ...m, count: count };
				}
				return m;
			});

			if (!found) {
				updatedMembers.push({ userID: String(targetID), count: count });
			}

			await threadsData.set(threadID, updatedMembers, "members");
			return message.reply(`✅ | Set message count for UID ${targetID} to ${count}`);

		} catch (err) {
			console.error(err);
			return message.reply("❌ | Failed to set message count: " + err.message);
		}
	}
};
