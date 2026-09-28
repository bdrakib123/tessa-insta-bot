const fs = require("fs");
const path = require("path");
const axios = require("axios");

const API_LIST =
  "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

module.exports = {
  config: {
    name: "fbcover",
    version: "2.0",
    author: "Rakib Hasan",
    countDown: 5,
    role: 0,
    shortDescription: "Create Facebook cover",
    longDescription: "Generate custom Facebook cover using Rakib GFX API",
    category: "image",
    guide:
      "{pn} name | subname | email | phone | team | uid | template"
  },

  onStart: async function ({ message, event }) {

    const input = event.body
      .slice(event.body.indexOf(" ") + 1)
      .split("|")
      .map(x => x.trim());

    if (input.length < 7) {
      return message.reply(
`❌ Usage:

fbcover name | subname | email | phone | team | uid | template

Example:

fbcover Hoon | Akaima | hoon@gmail.com | 01700000000 | MAKIMA-WORLD | 61578362017875 | 5

Template:
1 = CYBER IDENTITY
2 = NEON GLASS
3 = ROYAL LUXE
4 = FIRE CORE
5 = MATRIX
6 = ENERGY
7 = MINIMAL PRO
8 = DARK TECH
9 = HOLOGRAM
10 = AURORA
11 = GALAXY
12 = CRIMSON
13 = OCEAN
14 = CARBON
15 = LUXURY BLACK
16 = FUTURE OS`
      );
    }

    const [
      name,
      subname,
      email,
      phone,
      team,
      uid,
      template
    ] = input;

    let outputPath;

    try {

      await message.reply(
        "⏳ Creating Facebook cover..."
      );

      // ==========================================
      // GET API URL FROM apiUrl.json
      // ==========================================

      const apiListResponse =
        await axios.get(API_LIST, {
          timeout: 15000
        });

      const gfxBase =
        apiListResponse.data?.gfx;

      if (!gfxBase) {
        throw new Error(
          "GFX API URL not found in apiUrl.json"
        );
      }

      // ==========================================
      // API KEY
      // ==========================================

      const apiKey =
        process.env.GFX_API_KEY ||
        process.env.API_KEY;

      if (!apiKey) {
        throw new Error(
          "GFX_API_KEY is not configured"
        );
      }

      // ==========================================
      // BUILD GFX API URL
      // ==========================================

      const gfxURL =
        `${gfxBase.replace(/\/+$/, "")}/api/fbcover`;

      // ==========================================
      // REQUEST PARAMS
      // ==========================================

      const params = {
        name,
        subname,
        email,
        phone,
        team,
        uid,
        template,
        apikey: apiKey
      };

      // ==========================================
      // GET IMAGE
      // ==========================================

      const response =
        await axios.get(gfxURL, {
          params,
          responseType: "arraybuffer",
          timeout: 60000,
          maxContentLength: 15 * 1024 * 1024,
          maxBodyLength: 15 * 1024 * 1024
        });

      const contentType =
        response.headers["content-type"] || "";

      if (!contentType.includes("image")) {

        let errorMessage =
          "GFX API returned invalid response";

        try {
          const text =
            Buffer.from(
              response.data
            ).toString("utf8");

          const json =
            JSON.parse(text);

          if (json.message) {
            errorMessage = json.message;
          }

        } catch (_) {}

        throw new Error(errorMessage);
      }

      // ==========================================
      // CACHE
      // ==========================================

      const cacheFolder =
        path.join(
          __dirname,
          "cache"
        );

      if (!fs.existsSync(cacheFolder)) {
        fs.mkdirSync(
          cacheFolder,
          {
            recursive: true
          }
        );
      }

      outputPath =
        path.join(
          cacheFolder,
          `fbcover_${Date.now()}.png`
        );

      fs.writeFileSync(
        outputPath,
        Buffer.from(response.data)
      );

      // ==========================================
      // SEND
      // ==========================================

      await message.reply({
        body:
          `🖼️ Facebook Cover Ready!\n\n` +
          `🎨 Template: ${template}\n` +
          `👤 Name: ${name}`,
        attachment:
          fs.createReadStream(outputPath)
      });

    } catch (err) {

      console.error(
        "[FBCOVER ERROR]",
        err.message
      );

      await message.reply(
        `❌ Failed to create cover.\n\n` +
        `Reason: ${err.message}`
      );

    } finally {

      // ==========================================
      // CLEAN CACHE
      // ==========================================

      if (
        outputPath &&
        fs.existsSync(outputPath)
      ) {
        try {
          fs.unlinkSync(outputPath);
        } catch (_) {}
      }
    }
  }
};
