const axios = require("axios");
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

module.exports = {
  config: {
    name: "4k",
    version: "2.5",
    author: "Rakib",
    countDown: 10,
    role: 0,
    shortDescription: "Pro Local Upscaler",
    category: "image",
    guide: "{pn}"
  },

  onStart: async function ({ message, event }) {
    const reply = event.messageReply;
    if (!reply || !reply.attachments || reply.attachments[0].type !== "photo")
      return message.reply("📸 দয়া করে একটি ছবিতে রিপ্লাই দিন।");

    const cacheFolder = path.join(__dirname, "cache");
    if (!fs.existsSync(cacheFolder)) fs.mkdirSync(cacheFolder, { recursive: true });
    const outputPath = path.join(cacheFolder, `pro_4k_${Date.now()}.jpg`);

    try {
      await message.reply("⚡ 4k প্রসেস করা হচ্ছে...");

      const response = await axios.get(reply.attachments[0].url, { responseType: "arraybuffer" });
      const inputBuffer = Buffer.from(response.data);

      const metadata = await sharp(inputBuffer).metadata();
      const targetWidth = Math.max(metadata.width * 2, 3840);
      const targetHeight = Math.round((metadata.height / metadata.width) * targetWidth);

      // Advanced Multi-pass Processing Engine
      const processedBuffer = await sharp(inputBuffer)
        .resize(targetWidth, targetHeight, {
          kernel: sharp.kernel.lanczos3,
          fastShrinkOnLoad: false
        })
        // 1. Smart Sharpening Matrix
        .sharpen({
          sigma: 2.0,
          m1: 1.5,
          m2: 3.0
        })
        // 2. Color Balance & Contrast Boost
        .modulate({
          brightness: 1.02,
          saturation: 1.12
        })
        // 3. Dynamic Range Normalization
        .normalise()
        // 4. Clahe (Contrast Limited Adaptive Histogram Equalization) - ছবির ডিটেলস ফুটিয়ে তোলে
        .clahe({
          width: 30,
          height: 30
        })
        .toFormat("jpeg", { quality: 100, chromaSubsampling: '4:4:4' })
        .toBuffer();

      fs.writeFileSync(outputPath, processedBuffer);

      await message.reply({
        body: "✨ Pro Enhanced 4K Output!",
        attachment: fs.createReadStream(outputPath)
      });

      if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);

    } catch (err) {
      console.error(err);
      return message.reply("❌ প্রসেস করতে ব্যর্থ হয়েছে।");
    }
  }
};
