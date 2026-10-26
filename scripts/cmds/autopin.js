const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");

module.exports = {
  config: {
    name: "autopin",
    version: "5.0",
    author: "Hoon",
    countDown: 5,
    role: 0,
    shortDescription: "Auto download Pinterest videos",
    longDescription: "Automatically detects Pinterest links and sends Pinterest videos.",
    category: "media",
    guide: "Send a Pinterest video link"
  },

  onStart: async function ({ message }) {
    return message.reply(
      "📌 Pinterest Auto Downloader চালু আছে!\n\n" +
      "যেকোনো Pinterest video link পাঠাও।"
    );
  },

  onChat: async function ({ message, event }) {
    const body = event.body || "";

    const pinRegex =
      /https?:\/\/(?:[a-zA-Z0-9-]+\.)?(?:pinterest\.[a-zA-Z.]+|pin\.it)\/[^\s]+/gi;

    const links = body.match(pinRegex);

    if (!links || !links.length) return;

    const uniqueLinks = [...new Set(links)];

    for (const originalLink of uniqueLinks) {
      let tempPath = null;

      try {
        const link = originalLink.replace(
          /[)\]}>,.!?]+$/g,
          ""
        );

        console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("[AutoPin] 📌 Pinterest:", link);

        // ==========================================
        // 1. Get API URL
        // ==========================================

        const configResponse = await axios.get(
          "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json",
          {
            timeout: 20000,
            headers: {
              "User-Agent": "Mozilla/5.0"
            }
          }
        );

        const apiUrl = configResponse.data?.pinvid;

        if (!apiUrl) {
          throw new Error(
            "pinvid API পাওয়া যায়নি"
          );
        }

        console.log(
          "[AutoPin] API:",
          apiUrl
        );

        // ==========================================
        // 2. Temporary MP4 path
        // ==========================================

        tempPath = path.join(
          os.tmpdir(),
          `autopin_${Date.now()}_${Math.random()
            .toString(36)
            .slice(2, 10)}.mp4`
        );

        // ==========================================
        // 3. Call Pinterest API
        //
        // IMPORTANT:
        // API may return:
        // A) JSON containing download_url
        // B) Direct MP4
        // ==========================================

        console.log(
          "[AutoPin] Requesting Pinterest API..."
        );

        const apiResponse = await axios.get(
          `${apiUrl}/api/download`,
          {
            params: {
              url: link
            },

            responseType: "arraybuffer",

            timeout: 180000,

            maxContentLength:
              100 * 1024 * 1024,

            maxBodyLength:
              100 * 1024 * 1024,

            maxRedirects: 10,

            validateStatus: function (status) {
              return status >= 200 && status < 400;
            },

            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) " +
                "AppleWebKit/537.36 " +
                "(KHTML, like Gecko) " +
                "Chrome/131.0 Safari/537.36",

              "Accept":
                "video/mp4,video/*,application/json,application/octet-stream,*/*"
            }
          }
        );

        const contentType = String(
          apiResponse.headers["content-type"] || ""
        ).toLowerCase();

        const apiBuffer = Buffer.from(
          apiResponse.data
        );

        console.log(
          "[AutoPin] Status:",
          apiResponse.status
        );

        console.log(
          "[AutoPin] Content-Type:",
          contentType
        );

        console.log(
          "[AutoPin] Response size:",
          apiBuffer.length,
          "bytes"
        );

        // ==========================================
        // 4. If API directly returns MP4
        // ==========================================

        if (
          contentType.includes("video/") ||
          contentType.includes("application/octet-stream")
        ) {
          console.log(
            "[AutoPin] 🎬 API returned direct video"
          );

          if (apiBuffer.length < 1000) {
            throw new Error(
              "Direct video response is too small"
            );
          }

          fs.writeFileSync(
            tempPath,
            apiBuffer
          );

        } else {
          // ========================================
          // 5. API returned JSON
          // ========================================

          let data;

          try {
            const text = apiBuffer
              .toString("utf8")
              .trim();

            data = JSON.parse(text);

          } catch (jsonError) {
            /*
             * Sometimes the API may return MP4 without
             * the correct Content-Type.
             *
             * Check MP4 signature before failing.
             */

            const mp4Text = apiBuffer
              .subarray(0, 32)
              .toString("latin1");

            if (
              mp4Text.includes("ftyp")
            ) {
              console.log(
                "[AutoPin] 🎬 MP4 detected from binary signature"
              );

              fs.writeFileSync(
                tempPath,
                apiBuffer
              );

            } else {
              throw new Error(
                "Pinterest API JSON/MP4 response বুঝতে পারেনি"
              );
            }
          }

          // ========================================
          // 6. Extract download URL
          // ========================================

          if (data) {
            console.log(
              "[AutoPin] JSON response received"
            );

            const downloadUrl =
              data.download_url ||
              data.downloadUrl ||
              data.video_url ||
              data.videoUrl ||
              data.url ||
              data.link ||
              data.data?.download_url ||
              data.data?.downloadUrl ||
              data.data?.video_url ||
              data.data?.videoUrl ||
              data.data?.url ||
              data.result?.download_url ||
              data.result?.url;

            if (!downloadUrl) {
              console.error(
                "[AutoPin] API JSON keys:",
                Object.keys(data)
              );

              throw new Error(
                "API response-এ video URL পাওয়া যায়নি"
              );
            }

            console.log(
              "[AutoPin] Download URL found ✅"
            );

            // ======================================
            // 7. Download actual video
            // ======================================

            const videoResponse =
              await axios.get(
                downloadUrl,
                {
                  responseType: "arraybuffer",

                  timeout: 180000,

                  maxContentLength:
                    100 * 1024 * 1024,

                  maxBodyLength:
                    100 * 1024 * 1024,

                  maxRedirects: 10,

                  headers: {
                    "User-Agent":
                      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) " +
                      "AppleWebKit/537.36 " +
                      "(KHTML, like Gecko) " +
                      "Chrome/131.0 Safari/537.36",

                    "Accept":
                      "video/mp4,video/*,application/octet-stream,*/*"
                  }
                }
              );

            const videoBuffer =
              Buffer.from(
                videoResponse.data
              );

            const videoType =
              String(
                videoResponse.headers[
                  "content-type"
                ] || ""
              ).toLowerCase();

            console.log(
              "[AutoPin] Video Content-Type:",
              videoType
            );

            console.log(
              "[AutoPin] Video size:",
              videoBuffer.length,
              "bytes"
            );

            if (
              videoBuffer.length < 1000
            ) {
              throw new Error(
                "Downloaded video is too small"
              );
            }

            fs.writeFileSync(
              tempPath,
              videoBuffer
            );
          }
        }

        // ==========================================
        // 8. Verify file
        // ==========================================

        if (!fs.existsSync(tempPath)) {
          throw new Error(
            "Video file তৈরি হয়নি"
          );
        }

        const stats = fs.statSync(
          tempPath
        );

        console.log(
          "[AutoPin] ✅ Video saved:",
          stats.size,
          "bytes"
        );

        if (stats.size < 1000) {
          throw new Error(
            "Video file invalid"
          );
        }

        // ==========================================
        // 9. Get title
        // ==========================================

        let title = "Pinterest Video";

        /*
         * Try to get title from API if JSON existed.
         * Direct MP4 response হলে default title ব্যবহার হবে।
         */

        try {
          if (
            typeof data === "object" &&
            data
          ) {
            title =
              data.title ||
              data.name ||
              data.data?.title ||
              "Pinterest Video";
          }
        } catch (_) {}

        title = String(title)
          .replace(
            /[\\/:*?"<>|]/g,
            ""
          )
          .trim()
          .substring(0, 80);

        if (!title) {
          title = "Pinterest Video";
        }

        // ==========================================
        // 10. Send video
        // ==========================================

        console.log(
          "[AutoPin] 📤 Sending video..."
        );

        await message.reply({
          body: `📌 ${title}`,
          attachment: fs.createReadStream(
            tempPath
          )
        });

        console.log(
          "[AutoPin] ✅ Video sent successfully"
        );

        // ==========================================
        // 11. Cleanup after upload
        // ==========================================

        setTimeout(() => {
          try {
            if (
              tempPath &&
              fs.existsSync(tempPath)
            ) {
              fs.unlinkSync(
                tempPath
              );

              console.log(
                "[AutoPin] 🗑️ Temporary file deleted"
              );
            }
          } catch (cleanupError) {
            console.error(
              "[AutoPin] Cleanup error:",
              cleanupError.message
            );
          }
        }, 60000);

      } catch (error) {

        // ==========================================
        // SAFE ERROR LOG
        // Never print binary response data
        // ==========================================

        console.error(
          "[AutoPin] ❌ Error:",
          error?.message || "Unknown error"
        );

        if (
          error?.response?.status
        ) {
          console.error(
            "[AutoPin] HTTP Status:",
            error.response.status
          );
        }

        // ==========================================
        // Remove failed file
        // ==========================================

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

        // ==========================================
        // User message
        // ==========================================

        let userMessage =
          "❌ Pinterest video পাঠানো যায়নি।";

        const errorText =
          String(
            error?.message || ""
          ).toLowerCase();

        if (
          errorText.includes(
            "timeout"
          ) ||
          errorText.includes(
            "etimedout"
          )
        ) {
          userMessage =
            "⏱️ Pinterest video download timeout হয়েছে।";
        }

        else if (
          errorText.includes(
            "video url"
          )
        ) {
          userMessage =
            "❌ Pinterest API থেকে video URL পাওয়া যায়নি।";
        }

        else if (
          errorText.includes(
            "too small"
          )
        ) {
          userMessage =
            "❌ Pinterest API valid video দেয়নি।";
        }

        else if (
          errorText.includes(
            "json/mp4"
          )
        ) {
          userMessage =
            "❌ Pinterest API-এর response পাওয়া গেছে, কিন্তু video detect করা যায়নি।";
        }

        try {
          await message.reply(
            userMessage
          );
        } catch (replyError) {
          console.error(
            "[AutoPin] Reply error:",
            replyError.message
          );
        }
      }
    }
  }
};