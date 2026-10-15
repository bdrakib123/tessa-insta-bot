const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");

const API_URL_FILE =
  "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

module.exports = {
  config: {
    name: "sing",
    aliases: ["sc"],
    version: "6.0",
    author: "Hoon",
    countDown: 5,
    role: 0,
    shortDescription: "Search and download music",
    longDescription: "Search SoundCloud and send music as MP3",
    category: "media"
  },

  onStart: async function ({ message, event, args }) {
    let filePath = null;
    let loadingMessage = null;

    try {
      // =========================
      // QUERY
      // =========================
      const query = args.join(" ").trim();

      if (!query) {
        return message.reply(
          "❌ | Please enter a song name.\n\n🎵 Example: sing jhol"
        );
      }

      // =========================
      // LOADING MESSAGE
      // =========================
      loadingMessage = await message.reply(
        ` 𖤍 𝗧𝗘𝗦𝗦𝗔 𝗕𝗢𝗧 𖤍
🔎 𝗦𝗲𝗮𝗿𝗰𝗵𝗶𝗻𝗴.....
🎶 𝗦𝗼𝗻𝗴: ${query}`
      );

      // =========================
      // GET API URL
      // =========================
      const { data: apiConfig } = await axios.get(
        API_URL_FILE,
        {
          timeout: 15000
        }
      );

      const BASE_URL = apiConfig?.sing;

      if (!BASE_URL) {
        throw new Error(
          "apiUrl.json এ sing API পাওয়া যায়নি"
        );
      }

      const BASE = BASE_URL.replace(/\/+$/, "");

      // =========================
      // GET SONG METADATA
      // =========================
      let songInfo = null;

      try {
        const metadataURL =
          `${BASE}/soundcloud/audio?q=${encodeURIComponent(query)}`;

        console.log(
          "[SING] Metadata:",
          metadataURL
        );

        const metaResponse = await axios.get(
          metadataURL,
          {
            timeout: 60000,
            validateStatus: () => true,
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36",
              Accept: "application/json"
            }
          }
        );

        console.log(
          "[SING] Metadata status:",
          metaResponse.status
        );

        if (
          metaResponse.status >= 200 &&
          metaResponse.status < 300 &&
          metaResponse.data
        ) {
          songInfo = metaResponse.data;
        }

        console.log(
          "[SING] Metadata response:",
          JSON.stringify(songInfo, null, 2)
        );
      } catch (metaError) {
        console.error(
          "[SING] Metadata error:",
          metaError?.message || metaError
        );
      }

      // =========================
      // METADATA SOURCE
      // =========================
      // API response normally:
      // {
      //   id,
      //   title,
      //   artist,
      //   duration,
      //   ...
      // }

      const data =
        songInfo?.data ||
        songInfo?.result ||
        songInfo ||
        {};

      const title =
        data?.title ||
        songInfo?.title ||
        query;

      const artist =
        data?.artist ||
        songInfo?.artist ||
        data?.author ||
        songInfo?.author ||
        data?.user?.username ||
        songInfo?.user?.username ||
        "Unknown";

      let durationValue =
        data?.duration ??
        songInfo?.duration ??
        data?.length ??
        songInfo?.length ??
        0;

      // =========================
      // DURATION FORMAT
      // =========================
      let durationText = "Unknown";

      if (
        durationValue !== null &&
        durationValue !== undefined &&
        durationValue !== ""
      ) {
        let seconds = Number(durationValue);

        // If API gives milliseconds
        if (Number.isFinite(seconds) && seconds > 1000) {
          seconds = Math.round(seconds / 1000);
        }

        if (Number.isFinite(seconds) && seconds >= 0) {
          const minutes = Math.floor(seconds / 60);
          const secs = Math.floor(seconds % 60);

          durationText =
            `${minutes}:${String(secs).padStart(2, "0")}`;
        }
      }

      console.log(
        "[SING] Title:",
        title
      );

      console.log(
        "[SING] Artist:",
        artist
      );

      console.log(
        "[SING] Duration:",
        durationText
      );

      // =========================
      // CACHE
      // =========================
      const cacheDir = path.join(
        __dirname,
        "cache"
      );

      await fs.ensureDir(cacheDir);

      const senderID = String(
        event.senderID || "unknown"
      ).replace(
        /[^0-9a-zA-Z_-]/g,
        ""
      );

      filePath = path.join(
        cacheDir,
        `sing_${Date.now()}_${senderID}.mp3`
      );

      // =========================
      // DOWNLOAD REAL MP3
      // =========================
      const downloadURL =
        `${BASE}/soundcloud/download?q=${encodeURIComponent(query)}`;

      console.log(
        "[SING] Downloading:",
        downloadURL
      );

      const response = await axios.get(
        downloadURL,
        {
          responseType: "arraybuffer",
          timeout: 300000,
          maxContentLength: Infinity,
          maxBodyLength: Infinity,
          validateStatus: () => true,

          headers: {
            "User-Agent":
              "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36",

            Accept:
              "audio/mpeg,audio/mp3,audio/*,*/*"
          }
        }
      );

      console.log(
        "[SING] Download status:",
        response.status
      );

      console.log(
        "[SING] Content-Type:",
        response.headers["content-type"]
      );

      const buffer = Buffer.from(
        response.data
      );

      console.log(
        "[SING] Buffer:",
        buffer.length,
        "bytes"
      );

      // =========================
      // HTTP ERROR
      // =========================
      if (
        response.status < 200 ||
        response.status >= 300
      ) {
        let errorMessage =
          `HTTP ${response.status}`;

        try {
          const text =
            buffer.toString("utf8");

          const json =
            JSON.parse(text);

          errorMessage =
            json.error ||
            json.message ||
            errorMessage;
        } catch (_) {}

        throw new Error(errorMessage);
      }

      // =========================
      // JSON ERROR CHECK
      // =========================
      const contentType = String(
        response.headers["content-type"] || ""
      ).toLowerCase();

      if (
        contentType.includes(
          "application/json"
        )
      ) {
        let apiError =
          "SoundCloud API error";

        try {
          const json =
            JSON.parse(
              buffer.toString("utf8")
            );

          apiError =
            json.error ||
            json.message ||
            apiError;
        } catch (_) {}

        throw new Error(apiError);
      }

      // =========================
      // HLS CHECK
      // =========================
      const firstText =
        buffer
          .subarray(0, 500)
          .toString("utf8")
          .trim()
          .toLowerCase();

      if (
        firstText.startsWith("#extm3u") ||
        firstText.includes("#ext-x-")
      ) {
        throw new Error(
          "API MP3 এর পরিবর্তে HLS playlist পাঠিয়েছে"
        );
      }

      // =========================
      // MP3 CHECK
      // =========================
      const isID3 =
        buffer
          .subarray(0, 3)
          .toString() === "ID3";

      const isMPEG =
        buffer.length >= 2 &&
        buffer[0] === 0xff &&
        (buffer[1] & 0xe0) === 0xe0;

      if (!isID3 && !isMPEG) {
        console.log(
          "[SING] Invalid header:",
          buffer
            .subarray(0, 20)
            .toString("hex")
        );

        throw new Error(
          "Downloaded file valid MP3 নয়"
        );
      }

      // =========================
      // SIZE CHECK
      // =========================
      if (
        buffer.length <
        50 * 1024
      ) {
        throw new Error(
          `Audio file too small: ${buffer.length} bytes`
        );
      }

      // =========================
      // SAVE MP3
      // =========================
      await fs.writeFile(
        filePath,
        buffer
      );

      console.log(
        "[SING] Saved:",
        filePath
      );

      console.log(
        "[SING] Size:",
        (
          buffer.length /
          1024 /
          1024
        ).toFixed(2),
        "MB"
      );

      // =========================
      // UNSEND LOADING
      // =========================
      if (
        loadingMessage?.messageID
      ) {
        try {
          await message.unsend(
            loadingMessage.messageID,
            event.threadID
          );

          console.log(
            "[SING] Loading message unsent."
          );
        } catch (unsendError) {
          console.error(
            "[SING] Loading unsend error:",
            unsendError?.message ||
              unsendError
          );
        }
      }

      // =========================
      // FINAL MESSAGE
      // =========================
      const body =
`𖤍 𝗧𝗘𝗦𝗦𝗔 𝗕𝗢𝗧 𖤍

🎵 𝗧𝗶𝘁𝗹𝗲: ${title}
👤 𝗔𝗿𝘁𝗶𝘀𝘁: ${artist}
⏱️ 𝗗𝘂𝗿𝗮𝘁𝗶𝗼𝗻: ${durationText}

━━━━━━━━━━━━━━━━━━
🎧 𝗦𝗼𝘂𝗻𝗱𝗖𝗹𝗼𝘂𝗱 𝗠𝘂𝘀𝗶𝗰
━━━━━━━━━━━━━━━━━━
⚡ 𝗺𝗼𝗱𝗶𝗳𝗶𝗲𝗱: 𝗵𝗼𝗼𝗻`;

      // =========================
      // SEND REAL FILE STREAM
      // =========================
      console.log(
        "[SING] Sending audio stream..."
      );

      let result;

      try {
        result = await message.reply({
          body,
          attachment:
            fs.createReadStream(filePath)
        });

        console.log(
          "[SING] Reply result:",
          result
        );
      } catch (sendError) {
        console.error(
          "[SING] Send error:",
          sendError?.stack ||
            sendError?.message ||
            sendError
        );

        throw sendError;
      }

      console.log(
        "[SING] Audio send completed."
      );

      // =========================
      // CLEANUP
      // =========================
      setTimeout(async () => {
        try {
          if (
            filePath &&
            await fs.pathExists(
              filePath
            )
          ) {
            await fs.remove(
              filePath
            );

            console.log(
              "[SING] Cache deleted:",
              filePath
            );
          }
        } catch (err) {
          console.error(
            "[SING] Cleanup error:",
            err.message
          );
        }
      }, 30000);

    } catch (error) {
      console.error(
        "\n[SING ERROR]",
        error?.stack ||
          error?.message ||
          error
      );

      // =========================
      // UNSEND LOADING ON ERROR
      // =========================
      if (
        loadingMessage?.messageID
      ) {
        try {
          await message.unsend(
            loadingMessage.messageID,
            event.threadID
          );
        } catch (_) {}
      }

      // =========================
      // CLEANUP
      // =========================
      if (filePath) {
        try {
          if (
            await fs.pathExists(
              filePath
            )
          ) {
            await fs.remove(
              filePath
            );
          }
        } catch (_) {}
      }

      return message.reply(
        `❌ | 𝗚𝗮𝗻 𝗽𝗮𝘁𝗵𝗮𝗻𝗼 𝗷𝗮𝘆𝗻𝗶।

📌 ${error?.message || "Unknown error"}`
      );
    }
  }
};