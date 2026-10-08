const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");

const API_CONFIG_URL =
  "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

let API_BASE_URL = null;

async function getPhoneApiUrl() {
  if (API_BASE_URL) return API_BASE_URL;

  const response = await axios.get(API_CONFIG_URL, {
    timeout: 15000
  });

  const phoneApi = response.data?.phone;

  if (!phoneApi) {
    throw new Error('Phone API URL not found in apiUrl.json');
  }

  API_BASE_URL = phoneApi.replace(/\/+$/, "");

  return API_BASE_URL;
}

module.exports = {
  config: {
    name: "phone",
    aliases: ["mobile", "device", "specs"],
    version: "2.0",
    author: "Rakib",
    countDown: 5,
    role: 0,
    shortDescription: "Get phone specifications and price",
    longDescription:
      "Search phone specifications, Bangladesh price, variants and images.",
    category: "utility",
    guide: "{pn} Redmi 10C"
  },

  onStart: async function ({ api, event, args }) {
    const query = args.join(" ").trim();

    if (!query) {
      return api.sendMessage(
        "📱 | Please provide a phone model.\n\n" +
        "Example:\n" +
        "!phone Redmi 10C\n" +
        "!phone Samsung Galaxy S23 Ultra\n" +
        "!phone iPhone 15 Pro Max",
        event.threadID,
        event.messageID
      );
    }

    let loadingMsg;
    let tempDir;

    try {
      loadingMsg = await api.sendMessage(
        `🔎 Searching for "${query}"...`,
        event.threadID
      );

      // Get API URL from apiUrl.json
      const API_BASE = await getPhoneApiUrl();

      const url =
        `${API_BASE}/api/phone?model=${encodeURIComponent(query)}`;

      const response = await axios.get(url, {
        timeout: 60000
      });

      const result = response.data;

      if (!result?.success || !result?.data) {
        return api.sendMessage(
          `❌ Phone not found.\n\n🔎 Query: ${query}`,
          event.threadID,
          event.messageID
        );
      }

      const phone = result.data;

      // Remove loading message
      if (loadingMsg?.messageID) {
        try {
          await api.unsendMessage(loadingMsg.messageID);
        } catch {}
      }

      const general = phone.specs?.general || {};
      const network = phone.specs?.network || {};
      const display = phone.specs?.display || {};
      const platform = phone.specs?.platform || {};
      const camera = phone.specs?.camera || {};
      const memory = phone.specs?.memory || {};
      const battery = phone.specs?.battery || {};
      const sensors = phone.specs?.sensors || {};
      const multimedia = phone.specs?.multimedia || {};
      const body = phone.specs?.body || {};
      const price = phone.price_bd || {};

      let message = `📱 ${phone.name || query}\n`;
      message += `━━━━━━━━━━━━━━━━━━\n`;

      // PRICE
      message += `💰 BANGLADESH PRICE\n`;

      if (price.official) {
        message += `• Official: ৳${Number(price.official).toLocaleString()}\n`;
      }

      if (price.unofficial) {
        message += `• Unofficial: ৳${Number(price.unofficial).toLocaleString()}\n`;
      }

      if (Array.isArray(price.variants)) {
        for (const variant of price.variants) {
          if (variant.ram && variant.storage && variant.price) {
            message +=
              `• ${variant.ram} + ${variant.storage}: ৳${Number(
                variant.price
              ).toLocaleString()}\n`;
          }
        }
      }

      // GENERAL
      message += `\n📋 GENERAL\n`;

      if (general.brand)
        message += `• Brand: ${general.brand}\n`;

      if (general.model)
        message += `• Model: ${general.model}\n`;

      if (general.release_date)
        message += `• Release: ${general.release_date}\n`;

      if (general.status)
        message += `• Status: ${general.status}\n`;

      if (general.made_by)
        message += `• Made in: ${general.made_by}\n`;

      // DISPLAY
      message += `\n🖥️ DISPLAY\n`;

      if (display.type)
        message += `• Type: ${display.type}\n`;

      if (display.size)
        message += `• Size: ${display.size}\n`;

      if (display.resolution)
        message += `• Resolution: ${display.resolution}\n`;

      if (display.pixel_density)
        message += `• Density: ${display.pixel_density}\n`;

      if (display.refresh_rate)
        message += `• Refresh Rate: ${display.refresh_rate}\n`;

      if (display.protection)
        message += `• Protection: ${display.protection}\n`;

      // PERFORMANCE
      message += `\n⚙️ PERFORMANCE\n`;

      if (platform.os)
        message += `• OS: ${platform.os}${platform.os_version ? ` ${platform.os_version}` : ""}\n`;

      if (platform.ui)
        message += `• UI: ${platform.ui}\n`;

      if (platform.chipset)
        message += `• Chipset: ${platform.chipset}\n`;

      if (platform.cpu)
        message += `• CPU: ${platform.cpu}\n`;

      if (platform.gpu)
        message += `• GPU: ${platform.gpu}\n`;

      if (platform.architecture)
        message += `• Architecture: ${platform.architecture}\n`;

      if (platform.fabrication)
        message += `• Fabrication: ${platform.fabrication}\n`;

      // MEMORY
      message += `\n💾 MEMORY\n`;

      if (memory.ram)
        message += `• RAM: ${memory.ram}\n`;

      if (memory.ram_type)
        message += `• RAM Type: ${memory.ram_type}\n`;

      if (memory.storage)
        message += `• Storage: ${memory.storage}\n`;

      if (memory.storage_type)
        message += `• Storage Type: ${memory.storage_type}\n`;

      if (memory.expandable)
        message += `• Expandable: ${memory.expandable}\n`;

      // CAMERA
      message += `\n📸 CAMERA\n`;

      if (camera.main_setup)
        message += `• Main: ${camera.main_setup}\n`;

      if (camera.main_resolution)
        message += `• Resolution: ${camera.main_resolution}\n`;

      if (camera.aperture)
        message += `• Aperture: ${camera.aperture}\n`;

      if (camera.autofocus)
        message += `• Autofocus: ${camera.autofocus}\n`;

      if (camera.flash)
        message += `• Flash: ${camera.flash}\n`;

      if (camera.video)
        message += `• Video: ${camera.video}\n`;

      if (camera.video_fps)
        message += `• FPS: ${camera.video_fps}\n`;

      if (camera.selfie)
        message += `• Selfie: ${camera.selfie}\n`;

      // BATTERY
      message += `\n🔋 BATTERY\n`;

      if (battery.capacity)
        message += `• Capacity: ${battery.capacity}\n`;

      if (battery.charging)
        message += `• Charging: ${battery.charging}\n`;

      if (battery.usb)
        message += `• USB: ${battery.usb}\n`;

      // BODY
      if (body.dimensions || body.weight || body.colors) {
        message += `\n📐 BODY\n`;

        if (body.dimensions)
          message += `• Dimensions: ${body.dimensions}\n`;

        if (body.weight)
          message += `• Weight: ${body.weight}\n`;

        if (body.colors)
          message += `• Colors: ${body.colors}\n`;
      }

      // NETWORK
      message += `\n📶 NETWORK\n`;

      if (network.technology)
        message += `• Technology: ${network.technology}\n`;

      if (network.sim)
        message += `• SIM: ${network.sim}\n`;

      if (network.speed)
        message += `• Speed: ${network.speed}\n`;

      if (network.wifi)
        message += `• Wi-Fi: ${network.wifi}\n`;

      if (network.bluetooth)
        message += `• Bluetooth: ${network.bluetooth}\n`;

      if (network.gps)
        message += `• GPS: ${network.gps}\n`;

      if (network.nfc)
        message += `• NFC: ${network.nfc}\n`;

      // SECURITY
      if (
        sensors.fingerprint ||
        sensors.face_unlock ||
        sensors.fingerprint_position
      ) {
        message += `\n🔐 SECURITY\n`;

        if (sensors.fingerprint)
          message += `• Fingerprint: ${sensors.fingerprint}\n`;

        if (sensors.fingerprint_position)
          message += `• Position: ${sensors.fingerprint_position}\n`;

        if (sensors.face_unlock)
          message += `• Face Unlock: ${sensors.face_unlock}\n`;
      }

      // MULTIMEDIA
      if (
        multimedia.speaker ||
        multimedia.audio_jack ||
        multimedia.fm
      ) {
        message += `\n🎵 MULTIMEDIA\n`;

        if (multimedia.speaker)
          message += `• Speaker: ${multimedia.speaker}\n`;

        if (multimedia.audio_jack)
          message += `• Audio Jack: ${multimedia.audio_jack}\n`;

        if (multimedia.fm)
          message += `• FM Radio: ${multimedia.fm}\n`;
      }

      message += `\n━━━━━━━━━━━━━━━━━━\n`;
      message += `📱 Phone Information`;

      // DOWNLOAD IMAGES
      const attachments = [];

      tempDir = fs.mkdtempSync(
        path.join(os.tmpdir(), "phone-")
      );

      const images = Array.isArray(phone.images)
        ? phone.images.slice(0, 3)
        : [];

      for (let i = 0; i < images.length; i++) {
        try {
          const imageResponse = await axios.get(images[i], {
            responseType: "arraybuffer",
            timeout: 30000
          });

          const filePath = path.join(
            tempDir,
            `phone-${i + 1}.jpg`
          );

          fs.writeFileSync(filePath, imageResponse.data);

          attachments.push(
            fs.createReadStream(filePath)
          );
        } catch (err) {
          console.log(
            `Phone image ${i + 1} failed:`,
            err.message
          );
        }
      }

      if (attachments.length) {
        await api.sendMessage(
          {
            body: message,
            attachment: attachments
          },
          event.threadID,
          event.messageID
        );
      } else {
        await api.sendMessage(
          message,
          event.threadID,
          event.messageID
        );
      }

      setTimeout(() => {
        try {
          if (tempDir) {
            fs.rmSync(tempDir, {
              recursive: true,
              force: true
            });
          }
        } catch {}
      }, 10000);

    } catch (error) {
      console.error("PHONE COMMAND ERROR:", error);

      if (loadingMsg?.messageID) {
        try {
          await api.unsendMessage(loadingMsg.messageID);
        } catch {}
      }

      return api.sendMessage(
        `❌ Failed to get phone information.\n\n` +
        `📱 Model: ${query}\n` +
        `⚠️ ${error.message}`,
        event.threadID,
        event.messageID
      );
    }
  }
};
