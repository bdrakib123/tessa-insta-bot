const axios = require("axios");
const FormData = require("form-data");

module.exports = {
  config: {
    name: "catbox",
    version: "2.0.0",
    author: "Rakib",
    countDown: 5,
    role: 0,
    shortDescription: "Upload replied media to Catbox",
    category: "utility"
  },

  onStart: async function ({ api, event }) {
    const send = (msg) =>
      api.sendMessage(msg, event.threadID, event.messageID);

    try {
      // ─────────────────────────────────────────────
      // CHECK REPLY
      // ─────────────────────────────────────────────
      if (!event.messageReply) {
        return send(
          "❌ কোনো media পাওয়া যায়নি!\n\n" +
          "📌 Photo / GIF / Video / Audio-তে reply দিয়ে:\n" +
          "catbox"
        );
      }

      const attachments = event.messageReply.attachments || [];

      if (!attachments.length) {
        return send(
          "❌ Reply করা message-এ কোনো attachment নেই!"
        );
      }

      // First valid attachment
      const attachment = attachments.find(
        (item) => item.url
      );

      if (!attachment) {
        return send(
          "❌ Attachment-এর download URL পাওয়া যায়নি!"
        );
      }

      const mediaType = String(
        attachment.type || "file"
      ).toLowerCase();

      // ─────────────────────────────────────────────
      // MEDIA TYPE
      // ─────────────────────────────────────────────
      let emoji = "📁";

      if (
        mediaType.includes("photo") ||
        mediaType.includes("image")
      ) {
        emoji = "🖼️";
      } else if (
        mediaType.includes("video") ||
        mediaType.includes("animated")
      ) {
        emoji = "🎬";
      } else if (
        mediaType.includes("audio") ||
        mediaType.includes("music")
      ) {
        emoji = "🎵";
      } else if (
        mediaType.includes("gif")
      ) {
        emoji = "🎞️";
      }

      await send(
        `${emoji} Media detected!\n⏳ Catbox-এ upload করছি...`
      );

      // ─────────────────────────────────────────────
      // DOWNLOAD
      // ─────────────────────────────────────────────
      const response = await axios.get(
        attachment.url,
        {
          responseType: "arraybuffer",
          timeout: 120000,
          maxContentLength: Infinity,
          maxBodyLength: Infinity,
          headers: {
            "User-Agent":
              "Mozilla/5.0"
          }
        }
      );

      const buffer = Buffer.from(response.data);

      if (!buffer.length) {
        throw new Error(
          "Downloaded file is empty"
        );
      }

      // ─────────────────────────────────────────────
      // DETECT CONTENT TYPE
      // ─────────────────────────────────────────────
      let contentType =
        response.headers["content-type"] ||
        "application/octet-stream";

      // Facebook মাঝে মাঝে ভুল content-type দেয়
      if (
        contentType.includes("text/html")
      ) {
        contentType =
          "application/octet-stream";
      }

      // ─────────────────────────────────────────────
      // FILE EXTENSION
      // ─────────────────────────────────────────────
      let extension = "bin";

      const extensionMap = {
        "image/jpeg": "jpg",
        "image/jpg": "jpg",
        "image/png": "png",
        "image/gif": "gif",
        "image/webp": "webp",
        "image/bmp": "bmp",
        "image/svg+xml": "svg",

        "video/mp4": "mp4",
        "video/webm": "webm",
        "video/quicktime": "mov",
        "video/x-matroska": "mkv",

        "audio/mpeg": "mp3",
        "audio/mp3": "mp3",
        "audio/mp4": "m4a",
        "audio/wav": "wav",
        "audio/x-wav": "wav",
        "audio/ogg": "ogg",
        "audio/webm": "webm",
        "audio/flac": "flac"
      };

      if (extensionMap[contentType]) {
        extension = extensionMap[contentType];
      } else if (mediaType.includes("photo")) {
        extension = "jpg";
      } else if (mediaType.includes("gif")) {
        extension = "gif";
      } else if (mediaType.includes("video")) {
        extension = "mp4";
      } else if (mediaType.includes("audio")) {
        extension = "mp3";
      }

      const filename =
        `facebook_${Date.now()}.${extension}`;

      // ─────────────────────────────────────────────
      // CATBOX FORM
      // ─────────────────────────────────────────────
      const form = new FormData();

      form.append(
        "reqtype",
        "fileupload"
      );

      form.append(
        "fileToUpload",
        buffer,
        {
          filename,
          contentType
        }
      );

      // ─────────────────────────────────────────────
      // UPLOAD
      // ─────────────────────────────────────────────
      const upload = await axios.post(
        "https://catbox.moe/user/api.php",
        form,
        {
          headers: {
            ...form.getHeaders(),
            "User-Agent":
              "Mozilla/5.0"
          },
          timeout: 180000,
          maxContentLength: Infinity,
          maxBodyLength: Infinity
        }
      );

      const result =
        String(upload.data || "").trim();

      // ─────────────────────────────────────────────
      // CHECK RESULT
      // ─────────────────────────────────────────────
      if (
        !result ||
        !result.startsWith("https://")
      ) {
        throw new Error(
          result ||
          "Catbox returned an invalid response"
        );
      }

      // ─────────────────────────────────────────────
      // SUCCESS
      // ─────────────────────────────────────────────
      return send(
        `╭───────────────╮
   🐱 CATBOX UPLOAD
╰───────────────╯

${emoji} Type: ${mediaType}
📦 Size: ${formatBytes(buffer.length)}

🔗 ${result}

✅ Upload Successful!`
      );

    } catch (error) {
      console.error(
        "[CATBOX ERROR]",
        error.response?.data ||
        error.message ||
        error
      );

      let reason =
        error.response?.data ||
        error.message ||
        "Unknown error";

      if (
        typeof reason !== "string"
      ) {
        reason =
          JSON.stringify(reason);
      }

      return send(
        `❌ CATBOX UPLOAD FAILED

📛 Error:
${reason}

🔄 আবার চেষ্টা করো।`
      );
    }
  }
};


// ─────────────────────────────────────────────
// FORMAT FILE SIZE
// ─────────────────────────────────────────────
function formatBytes(bytes) {
  if (!bytes) return "0 B";

  const units = [
    "B",
    "KB",
    "MB",
    "GB"
  ];

  const index = Math.floor(
    Math.log(bytes) /
    Math.log(1024)
  );

  return (
    (bytes /
      Math.pow(1024, index)
    ).toFixed(2) +
    " " +
    units[index]
  );
}
