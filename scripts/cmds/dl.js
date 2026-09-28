const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");

module.exports = {
  config: {
    name: "dl",
    aliases: ["download"],
    version: "2.0.0",
    author: "Rakib",
    countDown: 5,
    role: 0,
    shortDescription: "Download and send media from URL",
    category: "utility",
    guide: {
      en: "{pn} <link>\nReply to a link/message and use {pn}"
    }
  },

  onStart: async function ({ api, event }) {
    let filePath = null;

    try {
      const url = getURL(event);

      if (!url) {
        return api.sendMessage(
          "❌ কোনো valid link পাওয়া যায়নি!\n\n" +
          "ব্যবহার:\n" +
          "• dl https://example.com/file.mp3\n" +
          "• কোনো link-এ reply করে dl",
          event.threadID,
          event.messageID
        );
      }

      if (!/^https?:\/\//i.test(url)) {
        return api.sendMessage(
          "❌ শুধু http/https link support করে।",
          event.threadID,
          event.messageID
        );
      }

      await api.sendMessage(
        "⏳ Download করছি...",
        event.threadID,
        event.messageID
      );

      // ─────────────────────────────────────
      // DOWNLOAD FILE
      // ─────────────────────────────────────

      const response = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 120000,

        maxContentLength: 50 * 1024 * 1024,
        maxBodyLength: 50 * 1024 * 1024,

        headers: {
          "User-Agent":
            "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 " +
            "Chrome/120.0.0.0 Mobile Safari/537.36",

          "Accept": "*/*"
        },

        validateStatus: status =>
          status >= 200 && status < 400
      });

      const buffer = Buffer.from(response.data);

      if (!buffer.length) {
        throw new Error(
          "Downloaded file is empty."
        );
      }

      // ─────────────────────────────────────
      // CONTENT TYPE
      // ─────────────────────────────────────

      let contentType = String(
        response.headers["content-type"] || ""
      )
        .split(";")[0]
        .trim()
        .toLowerCase();

      if (
        !contentType ||
        contentType === "application/octet-stream"
      ) {
        contentType =
          detectContentType(buffer);
      }

      // ─────────────────────────────────────
      // FILENAME
      // ─────────────────────────────────────

      let filename =
        getFilenameFromHeaders(
          response.headers["content-disposition"]
        );

      if (!filename) {
        filename =
          getFilenameFromURL(url);
      }

      if (
        !filename ||
        !hasExtension(filename)
      ) {
        const extension =
          extensionFromContentType(
            contentType
          ) ||
          extensionFromBuffer(buffer) ||
          "bin";

        filename =
          `download_${Date.now()}.${extension}`;
      }

      filename =
        sanitizeFilename(filename);

      // ─────────────────────────────────────
      // TEMP FILE
      // ─────────────────────────────────────

      const tempDir = path.join(
        os.tmpdir(),
        "tessa-dl"
      );

      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, {
          recursive: true
        });
      }

      filePath = path.join(
        tempDir,
        `${Date.now()}_${filename}`
      );

      fs.writeFileSync(
        filePath,
        buffer
      );

      // ─────────────────────────────────────
      // MEDIA INFO
      // ─────────────────────────────────────

      const info =
        getMediaInfo(
          contentType,
          filename
        );

      // ─────────────────────────────────────
      // SEND FILE
      // ─────────────────────────────────────

      await api.sendMessage(
        {
          body:
            `✅ Download Complete!\n\n` +
            `📁 ${filename}\n` +
            `📦 ${formatBytes(buffer.length)}\n` +
            `${info.emoji} ${info.type}`,

          attachment:
            fs.createReadStream(filePath)
        },
        event.threadID,
        event.messageID
      );

      // ─────────────────────────────────────
      // DELETE TEMP FILE
      // ─────────────────────────────────────

      setTimeout(() => {
        try {
          if (
            filePath &&
            fs.existsSync(filePath)
          ) {
            fs.unlinkSync(filePath);
          }
        } catch (e) {
          console.error(
            "[DL CLEANUP ERROR]",
            e.message
          );
        }
      }, 5000);

    } catch (error) {
      console.error(
        "[DL ERROR]",
        error.response?.data ||
        error.message ||
        error
      );

      // Cleanup if error happens
      if (
        filePath &&
        fs.existsSync(filePath)
      ) {
        try {
          fs.unlinkSync(filePath);
        } catch {}
      }

      let reason =
        error.message ||
        "Unknown error";

      if (
        error.code ===
        "ERR_FR_MAX_BODY_LENGTH_EXCEEDED"
      ) {
        reason =
          "Fileটি 50 MB-এর বেশি।";
      }

      if (
        error.code === "ECONNABORTED" ||
        error.code === "ETIMEDOUT"
      ) {
        reason =
          "Download timeout হয়েছে।";
      }

      return api.sendMessage(
        `❌ Download Failed!\n\n📛 ${reason}`,
        event.threadID,
        event.messageID
      );
    }
  }
};


// ═══════════════════════════════════════════════
// GET URL
// ═══════════════════════════════════════════════

function getURL(event) {
  const body = event.body || "";

  // Command URL
  const commandURL =
    body.match(
      /https?:\/\/[^\s<>"']+/i
    );

  if (commandURL) {
    return cleanURL(
      commandURL[0]
    );
  }

  // Reply URL
  const reply =
    event.messageReply;

  if (!reply) {
    return null;
  }

  const replyBody =
    reply.body || "";

  const replyURL =
    replyBody.match(
      /https?:\/\/[^\s<>"']+/i
    );

  if (replyURL) {
    return cleanURL(
      replyURL[0]
    );
  }

  // Some FCA versions
  if (
    Array.isArray(reply.urls)
  ) {
    const found =
      reply.urls.find(
        x =>
          typeof x === "string" &&
          /^https?:\/\//i.test(x)
      );

    if (found) {
      return cleanURL(found);
    }
  }

  return null;
}


// ═══════════════════════════════════════════════
// CLEAN URL
// ═══════════════════════════════════════════════

function cleanURL(url) {
  return String(url)
    .trim()
    .replace(
      /[)\]}>.,!?]+$/g,
      ""
    );
}


// ═══════════════════════════════════════════════
// FILENAME
// ═══════════════════════════════════════════════

function getFilenameFromHeaders(header) {
  if (!header) {
    return null;
  }

  const match =
    String(header).match(
      /filename\*?=(?:UTF-8'')?["']?([^;"']+)/i
    );

  if (!match) {
    return null;
  }

  try {
    return decodeURIComponent(
      match[1].trim()
    );
  } catch {
    return match[1].trim();
  }
}


function getFilenameFromURL(url) {
  try {
    const parsed =
      new URL(url);

    const pathname =
      decodeURIComponent(
        parsed.pathname
      );

    const name =
      pathname
        .split("/")
        .pop();

    if (
      name &&
      name !== "/" &&
      name.includes(".")
    ) {
      return name;
    }

  } catch {}

  return null;
}


function hasExtension(filename) {
  return /\.[a-z0-9]{1,10}$/i.test(
    filename
  );
}


function sanitizeFilename(filename) {
  return String(filename)
    .replace(
      /[<>:"/\\|?*\x00-\x1F]/g,
      "_"
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .slice(0, 180);
}


// ═══════════════════════════════════════════════
// CONTENT TYPE
// ═══════════════════════════════════════════════

function extensionFromContentType(type) {
  const map = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/bmp": "bmp",

    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/quicktime": "mov",
    "video/x-matroska": "mkv",

    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/ogg": "ogg",
    "audio/webm": "webm",
    "audio/mp4": "m4a",
    "audio/flac": "flac",

    "application/pdf": "pdf",
    "application/zip": "zip",
    "application/json": "json",
    "text/plain": "txt"
  };

  return map[type] || null;
}


// ═══════════════════════════════════════════════
// FILE SIGNATURE
// ═══════════════════════════════════════════════

function extensionFromBuffer(buffer) {
  if (!buffer || buffer.length < 4) {
    return null;
  }

  // JPEG
  if (
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "jpg";
  }

  // PNG
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "png";
  }

  // GIF
  const first6 =
    buffer.toString(
      "ascii",
      0,
      6
    );

  if (
    first6 === "GIF87a" ||
    first6 === "GIF89a"
  ) {
    return "gif";
  }

  // WEBP
  if (
    buffer.toString(
      "ascii",
      0,
      4
    ) === "RIFF" &&
    buffer.toString(
      "ascii",
      8,
      12
    ) === "WEBP"
  ) {
    return "webp";
  }

  // MP4
  if (
    buffer.length > 12 &&
    buffer.toString(
      "ascii",
      4,
      8
    ) === "ftyp"
  ) {
    return "mp4";
  }

  // MP3
  if (
    buffer.toString(
      "ascii",
      0,
      3
    ) === "ID3"
  ) {
    return "mp3";
  }

  // PDF
  if (
    buffer.toString(
      "ascii",
      0,
      4
    ) === "%PDF"
  ) {
    return "pdf";
  }

  // ZIP
  if (
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  ) {
    return "zip";
  }

  return null;
}


// ═══════════════════════════════════════════════
// DETECT CONTENT TYPE FROM FILE
// ═══════════════════════════════════════════════

function detectContentType(buffer) {
  const ext =
    extensionFromBuffer(buffer);

  const map = {
    jpg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    webp: "image/webp",

    mp3: "audio/mpeg",
    wav: "audio/wav",
    ogg: "audio/ogg",
    flac: "audio/flac",

    mp4: "video/mp4",
    webm: "video/webm",

    pdf: "application/pdf",
    zip: "application/zip"
  };

  return map[ext] ||
    "application/octet-stream";
}


// ═══════════════════════════════════════════════
// MEDIA INFO
// ═══════════════════════════════════════════════

function getMediaInfo(
  contentType,
  filename
) {
  const lower =
    filename.toLowerCase();

  if (
    contentType.startsWith("image/") ||
    /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(
      lower
    )
  ) {
    return {
      type: "Image",
      emoji: "🖼️"
    };
  }

  if (
    contentType.startsWith("video/") ||
    /\.(mp4|webm|mov|mkv|avi)$/i.test(
      lower
    )
  ) {
    return {
      type: "Video",
      emoji: "🎬"
    };
  }

  if (
    contentType.startsWith("audio/") ||
    /\.(mp3|wav|ogg|m4a|flac)$/i.test(
      lower
    )
  ) {
    return {
      type: "Audio",
      emoji: "🎵"
    };
  }

  if (
    contentType ===
      "application/pdf" ||
    lower.endsWith(".pdf")
  ) {
    return {
      type: "PDF",
      emoji: "📄"
    };
  }

  return {
    type: "File",
    emoji: "📁"
  };
}


// ═══════════════════════════════════════════════
// SIZE
// ═══════════════════════════════════════════════

function formatBytes(bytes) {
  if (!bytes) {
    return "0 B";
  }

  const units = [
    "B",
    "KB",
    "MB",
    "GB"
  ];

  const i =
    Math.floor(
      Math.log(bytes) /
      Math.log(1024)
    );

  return (
    (
      bytes /
      Math.pow(1024, i)
    ).toFixed(2) +
    " " +
    units[i]
  );
}

