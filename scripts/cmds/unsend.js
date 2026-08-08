module.exports = {
	config: {
		name: "unsend",
		aliases: ["uns", "u", "r"],
		version: "1.1",
		author: "NTKhang / Rakib",
		countDown: 5,
		role: 0,
		description: {
			vi: "Gỡ tin nhắn của bot",
			en: "Unsend bot's message"
		},
		category: "box chat",
		guide: {
			vi: "reply tin nhắn muốn gỡ của bot và gọi lệnh {pn}",
			en: "reply the message you want to unsend and call the command {pn}"
		}
	},

	langs: {
		vi: {
			syntaxError: "Vui lòng reply tin nhắn muốn gỡ của bot"
		},
		en: {
			syntaxError: "Please reply the message you want to unsend"
		}
	},

	onStart: async function ({ message, event, api, getLang }) {
		if (
			!event.messageReply ||
			event.messageReply.senderID != api.getCurrentUserID()
		) {
			return message.reply(getLang("syntaxError"));
		}

		try {
			await api.unsendMessage(
				event.messageReply.messageID,
				event.threadID
			);
		}
		catch (err) {
			console.error("Unsend Error:", err);
		}
	}
};
