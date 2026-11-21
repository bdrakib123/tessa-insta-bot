const axios = require("axios");

const CONFIG_URL = "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";
async function getApiUrl() {
	const res = await axios.get(CONFIG_URL);
	return res.data.lyrics;
}

module.exports = {
	config: {
		name: "lyrics",
		version: "1.1",
		author: "Hoon",
		countDown: 5,
		role: 3,
		shortDescription: {
			en: "Search song lyrics"
		},
		longDescription: {
			en: "Search and display lyrics of any song"
		},
		category: "music",
		guide: {
			en: "{pn} <song name>\n{pn} <artist> - <song>"
		}
	},

	onStart: async function ({ message, args }) {
		if (!args.length) {
			return message.reply(
				"🎵 | Please enter a song name.\n\nExample:\nlyrics Hale Dil\nlyrics Harshit Saxena - Hale Dil"
			);
		}

		const query = args.join(" ").trim();

		let artist = null;
		let title = query;

		if (query.includes("-")) {
			const split = query.split("-");
			artist = split[0].trim();
			title = split.slice(1).join("-").trim();
		}

		try {
			// GitHub JSON থেকে dynamic API URL নিয়ে আসা
			const API = await getApiUrl();

			// Auto search if artist is not provided
			if (!artist) {
				const suggest = await axios.get(
					`${API}/suggest/${encodeURIComponent(title)}`
				);

				if (
					!suggest.data ||
					!suggest.data.data ||
					!suggest.data.data.length
				) {
					return message.reply("❌ | No matching song found.");
				}

				const song = suggest.data.data[0];

				artist = song.artist?.name || "Unknown Artist";
				title = song.title || title;
			}

			// Fetch lyrics
			const lyricsRes = await axios.get(
				`${API}/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`
			);

			if (!lyricsRes.data || !lyricsRes.data.lyrics) {
				return message.reply("❌ | Lyrics not found.");
			}

			const lyrics = lyricsRes.data.lyrics;
			const maxLength = 3800;

			let text =
				`🎵 | LYRICS\n\n` +
				`📝 Title: ${title}\n` +
				`👤 Artist: ${artist}\n\n` +
				`${lyrics}`;

			// Instagram DM message length check
			if (text.length > maxLength) {
				text =
					text.substring(0, maxLength) +
					"\n\n... (Lyrics truncated)";
			}

			return message.reply(text);
		} catch (error) {
			if (error.response) {
				if (error.response.status === 404) {
					return message.reply("❌ | Lyrics not found.");
				}

				if (error.response.status === 400) {
					return message.reply("⚠️ | Invalid artist or song title.");
				}
			}

			console.error("Lyrics Command Error:", error);

			return message.reply(
				"❌ | An error occurred while fetching the lyrics. Please try again later."
			);
		}
	}
};
