const axios = require("axios");

module.exports = {
	config: {
		name: "fflike",
		version: "1.0",
		author: "Rakib Hasan",
		countDown: 10,
		role: 0,
		shortDescription: {
			en: "Send Free Fire likes"
		},
		longDescription: {
			en: "Send Free Fire likes to a player using the FF Like API."
		},
		category: "freefire",
		guide: {
			en: "{pn} <uid> [region]"
		}
	},

	onStart: async function ({ message, args }) {
		const uid = args[0];

		// Default region
		const region = (args[1] || "BD").toUpperCase();

		if (!uid) {
			return message.reply(
				"❌ | UID দেওয়া হয়নি!\n\n" +
				"ব্যবহার:\n" +
				"fflike <uid>\n\n" +
				"উদাহরণ:\n" +
				"fflike 1478563904"
			);
		}

		if (!/^\d+$/.test(uid)) {
			return message.reply("❌ | সঠিক Free Fire UID দিন।");
		}

		const wait = await message.reply(
			"⏳ | Free Fire Like পাঠানো হচ্ছে...\n" +
			`🆔 UID: ${uid}\n` +
			`🌍 Region: ${region}`
		);

		try {
			const apiURL =
				"https://rakib-fflike-api.vercel.app/like" +
				`?uid=${encodeURIComponent(uid)}` +
				`&server=${encodeURIComponent(region)}`;

			const response = await axios.get(apiURL, {
				timeout: 30000
			});

			const data = response.data;

			if (!data || data.error) {
				return message.reply(
					"❌ | Like পাঠানো যায়নি!\n\n" +
					`কারণ: ${data?.error || "API Error"}`
				);
			}

			const player = data.player || "Unknown";
			const before = Number(data.likes_before || 0);
			const after = Number(data.likes_after || 0);
			const added = Number(data.likes_added || 0);

			let statusText;

			if (added > 0 || Number(data.status) === 1) {
				statusText = "✅ Like Successfully Added";
			} else {
				statusText = "⚠️ আজকের Like Already Used / Like যোগ হয়নি";
			}

			return message.reply(
				"╭───────────────╮\n" +
				"     🔥 FREE FIRE LIKE\n" +
				"╰───────────────╯\n\n" +
				`👤 Player: ${player}\n` +
				`🆔 UID: ${data.uid || uid}\n` +
				`🌍 Region: ${data.region || region}\n\n` +
				`❤️ Before: ${before}\n` +
				`💖 Added: +${added}\n` +
				`❤️ After: ${after}\n\n` +
				`${statusText}\n\n` +
				"━━━━━━━━━━━━━━━━\n" +
				"⚡ Powered by Rakib Hasan"
			);

		} catch (error) {
			console.error("FFLIKE ERROR:", error.message);

			return message.reply(
				"❌ | API থেকে response পাওয়া যায়নি!\n\n" +
				"🔄 কিছুক্ষণ পর আবার চেষ্টা করুন।"
			);
		}
	}
};
