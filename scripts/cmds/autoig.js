const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");

module.exports = {
  config: {
    name: "autoig",
    version: "2.0.0",
    author: "Hoon",
    countDown: 5,
    role: 0,
    shortDescription: "Auto download Instagram videos",
    longDescription:
      "Automatically detects Instagram links in chat and downloads the video.",
    category: "media",
    guide: "Just send an Instagram link in the chat"
  },

  onStart: async function ({ message }) {
    return message.reply(
      "এই কমান্ডটি অটোমেটিক কাজ করে। চ্যাটে যেকোনো Instagram Reel/Video link দিলে TESSA BOT নিজে থেকেই ভিডিও ডাউনলোড করে দেবে।"
    );
  },

  onChat: async function ({ message, event }) {
    const body = event.body || "";

    // Instagram Reel / Post / TV link
    const igRegex =
      /https?:\/\/(?:www\.)?instagram\.com\/(?:reel|reels|p|tv)\/[A-Za-z0-9_-]+(?:\?[^\s]*)?/gi;

    const links = body.match(igRegex);

    if (!links || !links.length) return;

    // Duplicate link remove
    const uniqueLinks = [
      ...new Set(
        links.map(link => link.trim())
      )
    ];

    let apiHost;

    try {
      const apiUrlRes = await axios.get(
        "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json",
        {
          timeout: 15000
        }
      );

      apiHost = String(
        apiUrlRes.data?.igv || ""
      ).replace(/\/+$/, "");

      if (!apiHost) {
        throw new Error(
          "Instagram API URL not found"
        );
      }

    } catch (error) {
      console.error(
        "[Auto IG] API config error:",
        error.message
      );

      return;
    }

    for (const originalLink of uniqueLinks) {
      let tempPath = null;

      try {
        // Remove unnecessary tracking query from Instagram URL
        const cleanLink =
          originalLink.split("?")[0];

        const downloadApiUrl =
          `${apiHost}/instagram/video?url=${encodeURIComponent(cleanLink)}`;

        console.log(
          `[Auto IG] Downloading: ${cleanLink}`
        );

        const videoResponse = await axios({
          url: downloadApiUrl,
          method: "GET",
          responseType: "stream",

          timeout: 180000,

          maxRedirects: 10,

          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) " +
              "AppleWebKit/537.36 (KHTML, like Gecko) " +
              "Chrome/140.0.0.0 Safari/537.36"
          },

          validateStatus: status =>
            status >= 200 &&
            status < 300
        });

        const contentType =
          String(
            videoResponse.headers[
              "content-type"
            ] || ""
          ).toLowerCase();

        console.log(
          "[Auto IG] API response:",
          {
            status: videoResponse.status,
            contentType,
            contentLength:
              videoResponse.headers[
                "content-length"
              ] || "unknown"
          }
        );

        // API JSON error হলে stream save করবে না
        if (
          !contentType.includes("video/")
          &&
          !contentType.includes(
            "application/octet-stream"
          )
        ) {
          let errorBody = "";

          try {
            const chunks = [];

            for await (
              const chunk
              of videoResponse.data
            ) {
              chunks.push(chunk);

              if (
                Buffer.concat(chunks)
                  .length > 10000
              ) {
                break;
              }
            }

            errorBody =
              Buffer.concat(chunks)
                .toString("utf8")
                .slice(0, 1000);

          } catch (_) {}

          console.error(
            "[Auto IG] API did not return video:",
            errorBody
          );

          continue;
        }

        // Temporary file
        tempPath = path.join(
          os.tmpdir(),
          `ig_video_${Date.now()}_${Math.random()
            .toString(36)
            .slice(2, 8)}.mp4`
        );

        const writer =
          fs.createWriteStream(
            tempPath
          );

        videoResponse.data.pipe(
          writer
        );

        await new Promise(
          (resolve, reject) => {
            videoResponse.data.on(
              "error",
              reject
            );

            writer.on(
              "finish",
              resolve
            );

            writer.on(
              "error",
              reject
            );
          }
        );

        // Check downloaded file
        if (
          !fs.existsSync(tempPath)
        ) {
          throw new Error(
            "Downloaded file does not exist"
          );
        }

        const fileSize =
          fs.statSync(
            tempPath
          ).size;

        console.log(
          `[Auto IG] Downloaded: ${fileSize} bytes`
        );

        if (fileSize < 10000) {
          throw new Error(
            `Video file too small: ${fileSize} bytes`
          );
        }

        // Send to Instagram DM
        await message.reply({
          body:
            "🚀 𝗧𝗘𝗦𝗦𝗔 𝗕𝗢𝗧 𝗔𝘂𝘁𝗼-𝗗𝗼𝘄𝗻𝗹𝗼𝗮𝗱𝗲𝗿\n\n" +
            "✅ ভিডিও সফলভাবে ডাউনলোড হয়েছে!\n\n" +
            "━━━━━━━━━━━━━━━━━━\n" +
            "💙 Powered By TESSA BOT",

          attachment:
            fs.createReadStream(
              tempPath
            )
        });

        console.log(
          "[Auto IG] ✅ Video sent successfully"
        );

        // Instagram DM upload শেষ হওয়ার জন্য কিছুটা সময়
        setTimeout(() => {
          try {
            if (
              tempPath &&
              fs.existsSync(
                tempPath
              )
            ) {
              fs.unlinkSync(
                tempPath
              );

              console.log(
                "[Auto IG] 🗑️ Temp file deleted"
              );
            }
          } catch (err) {
            console.error(
              "[Auto IG] File delete error:",
              err.message
            );
          }
        }, 60000);

      } catch (error) {
        console.error(
          "[Auto IG Error]",
          {
            message:
              error.message,
            code:
              error.code,
            status:
              error.response?.status,
            contentType:
              error.response?.headers?.[
                "content-type"
              ]
          }
        );

        // Error হলে temp file delete
        if (
          tempPath &&
          fs.existsSync(tempPath)
        ) {
          try {
            fs.unlinkSync(
              tempPath
            );
          } catch (_) {}
        }
      }
    }
  }
};