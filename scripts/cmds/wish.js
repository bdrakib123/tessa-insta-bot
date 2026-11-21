const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { loadImage, createCanvas } = require("canvas");

module.exports = {
  config: {
    name: "wish",
    version: "3.3",
    author: "Hoon",
    role: 0,
    shortDescription: "Premium birthday wish",
    longDescription: "Generate birthday card with square avatar",
    category: "birthday",
    guide: {
      en: "{pn} @tag"
    }
  },

  // ==========================================
  // Wrap Text
  // ==========================================

  wrapText(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/);
    const lines = [];
    let line = "";

    for (const word of words) {
      const testLine = line
        ? `${line} ${word}`
        : word;

      if (
        ctx.measureText(testLine).width > maxWidth &&
        line
      ) {
        lines.push(line);
        line = word;
      } else {
        line = testLine;
      }
    }

    if (line) {
      lines.push(line);
    }

    return lines;
  },

  // ==========================================
  // Download Remote File
  // ==========================================

  async downloadFile(url, filePath, name) {
    console.log(`⬇️ Downloading ${name}...`);
    console.log(`🔗 URL: ${url}`);

    const response = await axios.get(url, {
      responseType: "arraybuffer",
      timeout: 30000,
      maxRedirects: 10,
      validateStatus: status =>
        status >= 200 && status < 400
    });

    const buffer = Buffer.from(response.data);

    console.log(
      `📦 ${name} size: ${buffer.length} bytes`
    );

    console.log(
      `📄 Content-Type: ${
        response.headers["content-type"] || "unknown"
      }`
    );

    if (!buffer.length) {
      throw new Error(
        `${name} download returned empty data`
      );
    }

    fs.writeFileSync(
      filePath,
      buffer
    );

    return filePath;
  },

  // ==========================================
  // Resolve Avatar
  // ==========================================

  async resolveAvatar(avatarSource, avatarPath) {
    if (!avatarSource) {
      throw new Error(
        "Avatar URL/path is empty"
      );
    }

    console.log(
      `🖼️ Avatar source: ${avatarSource}`
    );

    // ------------------------------------------
    // Local file
    // ------------------------------------------

    if (
      typeof avatarSource === "string" &&
      (
        avatarSource.startsWith("/") ||
        avatarSource.startsWith("./") ||
        avatarSource.startsWith("../")
      )
    ) {
      const absolutePath =
        path.resolve(avatarSource);

      console.log(
        "📁 Local avatar detected"
      );

      console.log(
        `📁 Path: ${absolutePath}`
      );

      if (!fs.existsSync(absolutePath)) {
        throw new Error(
          `Avatar file not found:\n${absolutePath}`
        );
      }

      fs.copyFileSync(
        absolutePath,
        avatarPath
      );

      console.log(
        "✅ Local avatar copied"
      );

      return avatarPath;
    }

    // ------------------------------------------
    // Remote URL
    // ------------------------------------------

    if (
      typeof avatarSource === "string" &&
      /^https?:\/\//i.test(avatarSource)
    ) {
      console.log(
        "🌐 Remote avatar detected"
      );

      await this.downloadFile(
        avatarSource,
        avatarPath,
        "Avatar"
      );

      return avatarPath;
    }

    throw new Error(
      `Invalid avatar source:\n${avatarSource}`
    );
  },

  // ==========================================
  // Main
  // ==========================================

  onStart: async function ({
    api,
    event,
    usersData,
    message
  }) {
    const cacheDir =
      path.join(__dirname, "cache");

    const bgPath =
      path.join(
        cacheDir,
        "wish-bg.png"
      );

    const avtPath =
      path.join(
        cacheDir,
        "wish-avt.png"
      );

    const outputPath =
      path.join(
        cacheDir,
        `wish-${Date.now()}.png`
      );

    try {
      console.log(
        "\n=============================="
      );

      console.log(
        "🎂 WISH COMMAND STARTED"
      );

      console.log(
        "=============================="
      );

      await fs.ensureDir(cacheDir);

      // ========================================
      // Target User
      // ========================================

      const mentionID =
        Object.keys(
          event.mentions || {}
        )[0] || event.senderID;

      console.log(
        `👤 Target ID: ${mentionID}`
      );

      console.log(
        `👤 Sender ID: ${event.senderID}`
      );

      // ========================================
      // Names
      // ========================================

      const targetName =
        (
          await usersData.getName(
            mentionID
          )
        ) || "Birthday Star";

      const senderName =
        (
          await usersData.getName(
            event.senderID
          )
        ) || "Someone";

      console.log(
        `🎯 Target Name: ${targetName}`
      );

      console.log(
        `👋 Sender Name: ${senderName}`
      );

      // ========================================
      // Background
      // ========================================

      const bgURL =
        "https://drive.google.com/uc?export=download&id=1BGc6DntwUrNBiHMgxmeDFfNjLtRxbwIG";

      // ========================================
      // Avatar
      // ========================================

      console.log(
        "🔎 Getting avatar..."
      );

      const picture = typeof api.getProfilePictureV2 === "function"
        ? await api.getProfilePictureV2(String(mentionID), { size: 640 })
        : null;
      const avatarSource = typeof picture === "string"
        ? picture
        : picture?.hd || picture?.url || picture?.thumb || null;

      console.log(
        `🖼️ Avatar source: ${avatarSource}`
      );

      await this.resolveAvatar(
        avatarSource,
        avtPath
      );

      // ========================================
      // Background Download
      // ========================================

      await this.downloadFile(
        bgURL,
        bgPath,
        "Background"
      );

      // ========================================
      // Load Background
      // ========================================

      console.log(
        "🖼️ Loading background..."
      );

      const bg =
        await loadImage(bgPath);

      console.log(
        `✅ Background loaded: ${bg.width}x${bg.height}`
      );

      // ========================================
      // Load Avatar
      // ========================================

      console.log(
        "🖼️ Loading avatar..."
      );

      const avt =
        await loadImage(avtPath);

      console.log(
        `✅ Avatar loaded: ${avt.width}x${avt.height}`
      );

      // ========================================
      // Canvas
      // ========================================

      const canvas =
        createCanvas(
          bg.width,
          bg.height
        );

      const ctx =
        canvas.getContext("2d");

      console.log(
        `🎨 Canvas created: ${canvas.width}x${canvas.height}`
      );

      // ========================================
      // Background
      // ========================================

      ctx.drawImage(
        bg,
        0,
        0,
        canvas.width,
        canvas.height
      );

      // ========================================
      // SQUARE AVATAR
      // ========================================

      const avatarX = 70;
      const avatarY = 270;
      const avatarSize = 405;

      console.log(
        `🟦 Drawing square avatar: ${avatarSize}x${avatarSize}`
      );

      ctx.drawImage(
        avt,
        avatarX,
        avatarY,
        avatarSize,
        avatarSize
      );

      // ========================================
      // NAME
      // ========================================

      ctx.font =
        "bold 40px Arial";

      ctx.fillStyle =
        "#ffffff";

      ctx.textAlign =
        "left";

      ctx.textBaseline =
        "top";

      const nameLines =
        this.wrapText(
          ctx,
          targetName,
          900
        );

      let nameY = 420;

      for (
        const line of nameLines
      ) {
        ctx.fillText(
          line,
          550,
          nameY
        );

        nameY += 50;
      }

      // ========================================
      // Generate PNG
      // ========================================

      console.log(
        "🧩 Creating final image..."
      );

      const imageBuffer =
        canvas.toBuffer(
          "image/png"
        );

      if (
        !imageBuffer ||
        imageBuffer.length === 0
      ) {
        throw new Error(
          "Canvas generated empty image"
        );
      }

      fs.writeFileSync(
        outputPath,
        imageBuffer
      );

      console.log(
        `✅ Final image created: ${imageBuffer.length} bytes`
      );

      // ========================================
      // Caption
      // ========================================

      const caption =
        `🎉💐✨ Happy Birthday, ${targetName}! ✨💐🎉\n\n` +
        `🌟 আজকের দিনটা তোমার জন্য স্পেশাল!\n` +
        `🎂 Happiness + Success + Love\n\n` +
        `💖 Stay happy always\n` +
        `💖 Dreams come true\n\n` +
        `— From: ${senderName} 💙`;

      // ========================================
      // Send
      // ========================================

      console.log(
        "📤 Sending birthday wish..."
      );

      await api.sendMessage(
        {
          body: caption,

          mentions: [
            {
              id: mentionID,
              tag: targetName
            }
          ],

          attachment:
            fs.createReadStream(
              outputPath
            )
        },

        event.threadID
      );

      console.log(
        "✅ Birthday wish sent successfully"
      );

      // ========================================
      // Cleanup
      // ========================================

      setTimeout(() => {
        try {
          const files = [
            bgPath,
            avtPath,
            outputPath
          ];

          for (
            const file of files
          ) {
            if (
              fs.existsSync(file)
            ) {
              fs.unlinkSync(file);
            }
          }

          console.log(
            "🧹 Temporary files cleaned"
          );
        } catch (cleanupError) {
          console.error(
            "⚠️ Cleanup error:",
            cleanupError.message
          );
        }
      }, 5000);

    } catch (error) {
      console.error(
        "\n=============================="
      );

      console.error(
        "❌ WISH COMMAND ERROR"
      );

      console.error(
        "=============================="
      );

      console.error(
        "Message:",
        error?.message
      );

      console.error(
        "Stack:",
        error?.stack
      );

      console.error(
        "==============================\n"
      );

      // ========================================
      // Error Cleanup
      // ========================================

      try {
        const files = [
          bgPath,
          avtPath,
          outputPath
        ];

        for (
          const file of files
        ) {
          if (
            fs.existsSync(file)
          ) {
            fs.unlinkSync(file);
          }
        }
      } catch (cleanupError) {
        console.error(
          "Cleanup error:",
          cleanupError.message
        );
      }

      // ========================================
      // Error Message
      // ========================================

      message.reply(
        `❌ Wish তৈরি করতে সমস্যা হয়েছে!\n\n` +
        `🔧 ${error?.message || "Unknown error"}`,
        event.threadID
      );
    }
  }
};
