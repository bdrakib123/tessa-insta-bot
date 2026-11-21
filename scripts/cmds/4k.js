const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");

const CONFIG_URL =
  "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

async function getApiUrl(key) {
  const { data } = await axios.get(CONFIG_URL, {
    timeout: 30000
  });

  if (!data || !data[key]) {
    throw new Error(`API URL "${key}" পাওয়া যায়নি`);
  }

  return data[key];
}

module.exports = {
  config: {
    name: "4k",
    aliases: ["upscale", "enhance"],
    version: "2.0",
    author: "Hoon",
    countDown: 10,
    role: 0,
    shortDescription: "AI দিয়ে ছবি enhance করুন",
    longDescription: "Reply করা ছবিকে ESPCN AI দিয়ে 2x upscale ও enhance করে",
    category: "image",
    guide: "{pn} reply to an image"
  },

  onStart: async function ({ event, message }) {
    if (!event.messageReply) {
      return message.reply(
        "❌ একটি ছবিতে reply করে `4k` লিখুন।"
      );
    }

    const attachment =
      event.messageReply.attachments?.find(
        item =>
          item.type === "photo" ||
          item.type === "image"
      );

    if (!attachment || !attachment.url) {
      return message.reply(
        "❌ Reply করা message-এ কোনো ছবি পাওয়া যায়নি।"
      );
    }

    const tempDir = path.join(
      __dirname,
      "../../temp"
    );

    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, {
        recursive: true
      });
    }

    const id = Date.now();

    const inputPath = path.join(
      tempDir,
      `4k_input_${id}.jpg`
    );

    const outputPath = path.join(
      tempDir,
      `4k_output_${id}.jpg`
    );

    try {
      await message.reply(
        "⏳ AI দিয়ে ছবিটি enhance করছি..."
      );

      // Get 4K API from apiUrl.json
      const apiKey = String(process.env.ESRGAN_API_KEY || "").trim();
      if (!apiKey) throw new Error("ESRGAN_API_KEY environment variable is not configured");
      const apiBase = await getApiUrl("4k");

      const apiUrl =
        `${apiBase.replace(/\/+$/, "")}/api/upscale`;

      // Download original image
      const imageResponse = await axios.get(
        attachment.url,
        {
          responseType: "arraybuffer",
          timeout: 60000,
          maxContentLength: 20 * 1024 * 1024,
          maxBodyLength: 20 * 1024 * 1024
        }
      );

      fs.writeFileSync(
        inputPath,
        Buffer.from(imageResponse.data)
      );

      // Create multipart form
      const form = new FormData();
      form.append("apikey", apiKey);

      form.append(
        "image",
        fs.createReadStream(inputPath),
        {
          filename: "image.jpg",
          contentType: "image/jpeg"
        }
      );

      // Send image to 4K API
      const response = await axios.post(
        apiUrl,
        form,
        {
          headers: form.getHeaders(),
          responseType: "arraybuffer",
          timeout: 180000,
          maxContentLength: 30 * 1024 * 1024,
          maxBodyLength: 30 * 1024 * 1024
        }
      );

      fs.writeFileSync(
        outputPath,
        Buffer.from(response.data)
      );

      const originalSize =
        response.headers["x-original-size"] ||
        "Unknown";

      const outputSize =
        response.headers["x-output-size"] ||
        "Unknown";

      const model =
        response.headers["x-model"] ||
        "ESPCN-x2";

      await message.reply({
        body:
          `✅ AI 4K Enhance Complete!\n\n` +
          `🖼️ Original: ${originalSize}\n` +
          `✨ Output: ${outputSize}\n` +
          `🤖 Model: ${model}`,
        attachment: fs.createReadStream(
          outputPath
        )
      });

    } catch (error) {
      console.error(
        "4K ERROR:",
        error.response?.data || error
      );

      let errorMessage =
        "❌ ছবিটি enhance করতে সমস্যা হয়েছে।";

      if (error.code === "ECONNABORTED") {
        errorMessage =
          "⏱️ API response পেতে বেশি সময় লাগছে। আবার চেষ্টা করুন।";
      }

      if (error.response?.status === 413) {
        errorMessage =
          "❌ ছবিটি অনেক বড়। ছোট ছবিতে চেষ্টা করুন।";
      }

      if (error.response?.status === 404) {
        errorMessage =
          "❌ 4K API endpoint পাওয়া যায়নি।";
      }

      await message.reply(errorMessage);

    } finally {
      // Cleanup
      for (const file of [
        inputPath,
        outputPath
      ]) {
        try {
          if (fs.existsSync(file)) {
            fs.unlinkSync(file);
          }
        } catch (_) {}
      }
    }
  }
};
