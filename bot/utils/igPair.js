const fs = require("fs-extra");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const Canvas = require("canvas");
const { resolveExplicitTarget } = require("./igTarget");
const { getStreamFromURL } = global.utils;

const BACKGROUNDS = [
  { id: 1, url: "https://drive.google.com/uc?export=download&id=14tE4z8bZDv_Xco8V1WUgE4g0uZ-5CVYi", type: "normal", pos: [{ x: 385, y: 40, w: 180, h: 180 }, { x: 585, y: 180, w: 180, h: 180 }] },
  { id: 2, url: "https://drive.google.com/uc?export=download&id=1fMiWIjFjJk9q89JPyAYU4LHHfoM_3N4w", type: "normal", pos: [{ x: 385, y: 40, w: 180, h: 180 }, { x: 585, y: 180, w: 180, h: 180 }] },
  { id: 3, url: "https://drive.google.com/uc?export=download&id=1BJQy4sj7lStDL1flpuZROuav2Ez2Wy21", type: "normal", pos: [{ x: 385, y: 40, w: 180, h: 180 }, { x: 585, y: 180, w: 180, h: 180 }] },
  { id: 4, url: "https://drive.google.com/uc?export=download&id=1v3ix13pgp9Lkbl7MaF968SNPTOlkf_Y_", type: "circle", pos: [{ x: 115, y: 185, size: 200 }, { x: 955, y: 185, size: 200 }] },
  { id: 5, url: "https://drive.google.com/uc?export=download&id=19QEwghmb2jOmmqeFG-9ouAWYtQyHd0NF", type: "normal", pos: [{ x: 111, y: 175, w: 330, h: 330 }, { x: 1018, y: 173, w: 330, h: 330 }] },
  { id: 6, url: "https://drive.google.com/uc?export=download&id=1O9iMotJXZxXHy8fdT-w7MG7es8-OE_VI", type: "circle", pos: [{ x: 380, y: 35, size: 180 }, { x: 583, y: 185, size: 180 }] },
  { id: 7, url: "https://drive.google.com/uc?export=download&id=1rAIJ0Z4pBCfd_1HrjRYEdKi22NvMzgvI", type: "normal", pos: [{ x: 120, y: 170, w: 300, h: 300 }, { x: null, y: 170, w: 300, h: 300 }] },
  { id: 8, url: "https://drive.google.com/uc?export=download&id=1gOs0rosaWNZWq5OsoDaWoGE41hqn4DRd", type: "circle", pos: [{ x: 65, y: 104, size: 210 }, { x: 460, y: 104, size: 210 }] },
  { id: 9, type: "dynamic" },
  { id: 10, type: "dynamic" },
  { id: 11, type: "dynamic" },
  { id: 12, url: "https://drive.google.com/uc?export=download&id=1_3FpXsHNhuVgP_i39a_AIqDuSNatS3VA", type: "circle", pos: [{ x: 93, y: 111, size: 190 }, { x: 434, y: 107, size: 190 }] },
  { id: 13, url: "https://drive.google.com/uc?export=download&id=1aWij6G1FgYDAVtdXALrocCA6xQzC5MMV", type: "circle", pos: [{ x: 93, y: 111, size: 190 }, { x: 434, y: 107, size: 190 }] },
  { id: 14, url: "https://drive.google.com/uc?export=download&id=1pVnWlpZt0F1w0sTwgU3zJWiRkKHygikk", type: "circle", pos: [{ x: 93, y: 111, size: 190 }, { x: 434, y: 107, size: 190 }] },
  { id: 15, url: "https://drive.google.com/uc?export=download&id=15B3leUy_R5GBCXnue32rmzcZIhE834J5", type: "circle", pos: [{ x: 93, y: 111, size: 190 }, { x: 435, y: 109, size: 190 }] },
  { id: 16, url: "https://drive.google.com/uc?export=download&id=1ZChRQCsk2yuIegxM2jLNEeJw-H-GKH_B", type: "auto" },
  { id: 17, url: "https://drive.google.com/uc?export=download&id=1RPPLrxmvIxYZfq4uq8X9jAwgKBZ99_sJ", type: "auto" },
  { id: 18, url: "https://drive.google.com/uc?export=download&id=1DszvUg3yAGaMowwgaDcmo4IRwvUg7ooz", type: "auto" },
  { id: 19, url: "https://drive.google.com/uc?export=download&id=1g4C6PWgOjDrD32SACXvBauY_Put-rzCG", type: "auto" },
  { id: 20, url: "https://drive.google.com/uc?export=download&id=14lfFgwJQVYhyPoOqXh3Qbe1wjpqEblol", type: "auto" },
  { id: 21, url: "https://drive.google.com/uc?export=download&id=1hRNq0c76Ux3_YmuJey6pbgf4_mRD2ZVc", type: "auto" },
  { id: 22, url: "https://drive.google.com/uc?export=download&id=1FYNSWQJxQWuyUy62t7naOYiuaidquOIP", type: "auto" },
  { id: 23, url: "https://drive.google.com/uc?export=download&id=1IigkLb4L65nv_pYgj9feaNNzQ90oKtiU", type: "auto" },
  { id: 24, url: "https://drive.google.com/uc?export=download&id=1Nqsufx32pK1Os6uzH2YAXWv0HYoITxGy", type: "auto" },
  { id: 25, url: "https://drive.google.com/uc?export=download&id=1Mp--OY1I1i183ORNDeDot8UB3JDYzRn-", type: "auto" }
];

async function loadBackground(background) {
  if (!background?.url) return null;
  const stream = await getStreamFromURL(background.url);
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return await Canvas.loadImage(Buffer.concat(chunks));
}

function drawCircle(ctx, image, x, y, size) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(image, x, y, size, size);
  ctx.restore();
}


function collectThreadUsers(threadInfo) {
  if (!threadInfo || typeof threadInfo !== "object") return [];

  const records = new Map();
  const add = (raw, fallbackID) => {
    if (raw == null) return;
    const item = typeof raw === "string" || typeof raw === "number" ? { id: raw } : raw;
    if (!item || typeof item !== "object") return;
    const id = item.id ?? item.pk ?? item.userID ?? item.userId ??
      item.ig_user_id ?? item.interop_messaging_user_fbid ?? fallbackID;
    if (id == null || String(id).trim() === "") return;
    const key = String(id);
    const previous = records.get(key) || { id: key };
    records.set(key, {
      ...previous,
      ...item,
      id: key,
      name: item.name || item.fullName || item.full_name ||
        item.username || previous.name || null
    });
  };

  const userInfo = threadInfo.userInfo ?? threadInfo.users ?? threadInfo.participants ?? [];
  if (Array.isArray(userInfo)) {
    for (const user of userInfo) add(user);
  } else if (userInfo && typeof userInfo === "object") {
    for (const [id, user] of Object.entries(userInfo)) add(user, id);
  }

  const ids = threadInfo.participantIDs ?? threadInfo.participantIds ??
    threadInfo.participantsIDs ?? threadInfo.usersIds ?? [];
  if (Array.isArray(ids)) {
    for (const participant of ids) add(participant);
  } else if (ids && typeof ids === "object") {
    for (const [id, participant] of Object.entries(ids)) add(participant, id);
  }

  return [...records.values()];
}

function unwrapUserInfo(result, userID) {
  if (!result) return null;
  if (Array.isArray(result)) {
    return result.find(item => String(item?.id ?? item?.pk ?? item?.userID) === String(userID)) || result[0] || null;
  }
  if (typeof result !== "object") return null;
  return result[String(userID)] || result[userID] ||
    (result.user || result.profile || result.data || result);
}

async function getName(usersData, api, userID, fallback = "Instagram User") {
  const id = String(userID);
  try {
    const cached = usersData && typeof usersData.getName === "function"
      ? await usersData.getName(id)
      : null;
    if (cached && String(cached).trim()) return String(cached).trim();
  } catch (_) {}

  try {
    const cachedUser = usersData && typeof usersData.get === "function"
      ? await usersData.get(id)
      : null;
    const cachedName = cachedUser?.name || cachedUser?.fullName || cachedUser?.username;
    if (cachedName && String(cachedName).trim()) return String(cachedName).trim();
  } catch (_) {}

  let profile = null;
  try {
    if (typeof api.getUserProfile === "function") {
      profile = await api.getUserProfile(id);
    } else if (typeof api.getUserInfoV2 === "function") {
      profile = unwrapUserInfo(await api.getUserInfoV2(id), id);
    } else if (typeof api.getUserInfo === "function") {
      profile = unwrapUserInfo(await api.getUserInfo(id), id);
    }
  } catch (_) {}

  const name = profile?.full_name || profile?.fullName || profile?.name ||
    profile?.username || profile?.handle;
  if (name && String(name).trim()) {
    const cleanName = String(name).trim();
    try {
      if (usersData && typeof usersData.set === "function") {
        await usersData.set(id, cleanName, "name");
      }
    } catch (_) {}
    return cleanName;
  }
  return String(fallback || "Instagram User");
}

function normalizeGender(value) {
  if (value == null) return null;
  if (typeof value === "number" || /^\\d+$/.test(String(value))) {
    const number = Number(value);
    if (number === 1) return "FEMALE";
    if (number === 2) return "MALE";
  }
  const gender = String(value).toUpperCase();
  if (gender.includes("FEMALE") || gender === "F") return "FEMALE";
  if (gender.includes("MALE") || gender === "M") return "MALE";
  return null;
}

async function getUserGender(api, user) {
  const id = String(user?.id || "");
  const direct = normalizeGender(user?.gender);
  if (direct) return direct;
  try {
    if (id && typeof api.getUserProfile === "function") {
      const profile = await api.getUserProfile(id);
      const gender = normalizeGender(profile?.gender);
      if (gender) return gender;
    }
    if (id && typeof api.getUserInfoV2 === "function") {
      const info = unwrapUserInfo(await api.getUserInfoV2(id), id);
      const gender = normalizeGender(info?.gender);
      if (gender) return gender;
    }
  } catch (_) {}
  return null;
}

async function getAvatar(api, userID, displayName, color) {
  try {
    if (typeof api.getProfilePictureV2 === "function") {
      const picture = await api.getProfilePictureV2(String(userID), { size: 640 });
      const url = typeof picture === "string"
        ? picture
        : picture?.hd || picture?.url || picture?.thumb || picture?.profile_pic_url;
      if (url) return await Canvas.loadImage(url);
    }
    if (typeof api.getProfilePictureUrl === "function") {
      const url = await api.getProfilePictureUrl(String(userID));
      if (url) return await Canvas.loadImage(url);
    }
  } catch (error) {
    console.warn("[IG-PAIR] Avatar lookup failed for " + userID + ":", error.message);
  }

  const canvas = Canvas.createCanvas(320, 320);
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 320, 320);
  gradient.addColorStop(0, color || "#7b68ee");
  gradient.addColorStop(1, "#171b3b");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 320, 320);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 132px Arial";
  ctx.fillText(String(displayName || "?").trim().charAt(0).toUpperCase() || "?", 160, 165);
  return await Canvas.loadImage(canvas.toBuffer("image/png"));
}

async function runMatch({ api, message, event, usersData, args = [], mode = "pair" }) {
  let outputPath;
  try {
    const senderID = String(event.senderID);
    let targetID = await resolveExplicitTarget({ api, event, args });

    let threadUsers = [];
    if (!targetID && typeof api.getThreadInfo === "function") {
      try {
        const threadInfo = await api.getThreadInfo(String(event.threadID));
        // HoonICA maps Instagram thread details to threadID, participantIDs,
        // userInfo, isGroup and messageCount. messageCount is only the loaded
        // message preview count, not a lifetime total.
        threadUsers = collectThreadUsers(threadInfo);
        console.log("[IG-PAIR] Thread snapshot:", {
          threadID: threadInfo?.threadID || String(event.threadID),
          isGroup: threadInfo?.isGroup ?? null,
          messageCount: threadInfo?.messageCount ?? null,
          participantRecords: threadUsers.length
        });
      } catch (error) {
        console.warn("[IG-PAIR] Thread participant lookup unavailable:", error.message);
      }
    }

    if (!targetID) {
      const botID = typeof api.getCurrentUserID === "function" ? String(api.getCurrentUserID()) : "";
      const candidates = threadUsers.filter(user => user.id && user.id !== senderID && user.id !== botID);
      if (!candidates.length) {
        return message.reply("⚠️ এই Instagram thread থেকে অন্য কোনো eligible user পাওয়া যায়নি। কাউকে reply দাও অথবা UID/username লিখো।");
      }

      const myEntry = threadUsers.find(user => user.id === senderID) || { id: senderID };
      const myGender = await getUserGender(api, myEntry);
      let eligible = candidates;

      if (myGender) {
        const opposite = myGender === "MALE" ? "FEMALE" : "MALE";
        const genderMatches = [];
        for (const candidate of candidates) {
          if (await getUserGender(api, candidate) === opposite) genderMatches.push(candidate);
        }
        if (genderMatches.length) eligible = genderMatches;
      }

      targetID = candidates.length === 1
        ? candidates[0].id
        : eligible[Math.floor(Math.random() * eligible.length)].id;
    }

    targetID = String(targetID);
    if (!targetID || targetID === senderID) {
      return message.reply("😂 নিজের সাথেই match করা যাবে না। অন্য UID বা reply দাও।");
    }

    const senderEntry = threadUsers.find(user => user.id === senderID);
    const targetEntry = threadUsers.find(user => user.id === targetID);
    const name1 = await getName(usersData, api, senderID, senderEntry?.name || senderEntry?.fullName || "You");
    const name2 = await getName(usersData, api, targetID, targetEntry?.name || targetEntry?.fullName || "Partner");

    // Pair restores the original 25-background rotation. PRS keeps background #5.
    const requestedBg = mode === "pair" && /^\d+$/.test(String(args?.[0] || ""))
      ? Number(args[0])
      : null;
    const selectedBg = mode === "pair"
      ? (requestedBg ? BACKGROUNDS.find(bg => bg.id === requestedBg) : BACKGROUNDS[Math.floor(Math.random() * BACKGROUNDS.length)])
      : BACKGROUNDS.find(bg => bg.id === 5);

    if (!selectedBg) {
      return message.reply("⚠️ Background ID 1-25 এর মধ্যে দাও। Example: .pair 16");
    }

    const [avatar1, avatar2, background] = await Promise.all([
      getAvatar(api, senderID, name1, "#ff6b9a"),
      getAvatar(api, targetID, name2, "#7b68ee"),
      loadBackground(selectedBg).catch(error => {
        console.warn("[IG-PAIR] Background " + selectedBg.id + " failed:", error.message);
        return null;
      })
    ]);

    const width = background?.width || (selectedBg.type === "dynamic" ? 900 : 1400);
    const height = background?.height || (selectedBg.type === "dynamic" ? 500 : 820);
    const canvas = Canvas.createCanvas(width, height);
    const ctx = canvas.getContext("2d");

    if (background) {
      ctx.drawImage(background, 0, 0, width, height);
    } else {
      const gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, "#10152f");
      gradient.addColorStop(0.5, "#48264f");
      gradient.addColorStop(1, "#10152f");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    }

    const percent = mode === "pair"
      ? Math.floor(Math.random() * 31) + 70
      : Math.floor(Math.random() * 101);
    const compatibility = Math.floor(Math.random() * 21) + 80;

    if (selectedBg.type === "dynamic") {
      // Original dynamic templates 9, 10 and 11.
      const glow = ctx.createRadialGradient(width / 2, height / 2, 20, width / 2, height / 2, width * 0.7);
      glow.addColorStop(0, "#4b194d");
      glow.addColorStop(0.55, "#171b3b");
      glow.addColorStop(1, "#050713");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
      for (let i = 0; i < 90; i++) {
        ctx.globalAlpha = Math.random() * 0.8 + 0.2;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(Math.random() * width, Math.random() * height, 2, 2);
      }
      ctx.globalAlpha = 1;
      const radius = 92;
      for (const [avatar, cx, colors] of [
        [avatar1, 175, ["#ff0080", "#ff4d6d", "#ff00cc"]],
        [avatar2, width - 175, ["#00e5ff", "#7b68ee", "#ff00cc"]]
      ]) {
        const ring = ctx.createLinearGradient(cx - radius, 0, cx + radius, 0);
        ring.addColorStop(0, colors[0]); ring.addColorStop(0.5, colors[1]); ring.addColorStop(1, colors[2]);
        ctx.save();
        ctx.shadowColor = colors[1]; ctx.shadowBlur = 24;
        ctx.beginPath(); ctx.arc(cx, height / 2, radius + 9, 0, Math.PI * 2);
        ctx.strokeStyle = ring; ctx.lineWidth = 10; ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, height / 2, radius, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(avatar, cx - radius, height / 2 - radius, radius * 2, radius * 2);
        ctx.restore();
      }
      ctx.textAlign = "center";
      ctx.shadowColor = "#ff4d6d"; ctx.shadowBlur = 20;
      ctx.fillStyle = "#ffffff"; ctx.font = "bold 76px sans-serif";
      ctx.fillText("❤️", width / 2, height / 2 - 12);
      ctx.fillStyle = "#00f7ff"; ctx.font = "bold 52px sans-serif";
      ctx.fillText(percent + "%", width / 2, height / 2 + 65);
      ctx.shadowBlur = 0; ctx.font = "bold 25px sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(name1.split(/\s+/)[0], 175, height / 2 + 145);
      ctx.fillText(name2.split(/\s+/)[0], width - 175, height / 2 + 145);
      ctx.font = "bold 23px sans-serif"; ctx.fillStyle = "#ffd6e7";
      ctx.fillText("❀ " + compatibility + "% SOUL", width / 2, height - 28);
    } else {
      const avatarSize = selectedBg.type === "auto" ? Math.floor(width * 0.28) : null;
      const positions = selectedBg.type === "auto"
        ? [
            { x: width * 0.20 - avatarSize / 2, y: height * 0.55 - avatarSize / 2, size: avatarSize },
            { x: width * 0.80 - avatarSize / 2, y: height * 0.55 - avatarSize / 2, size: avatarSize }
          ]
        : selectedBg.pos.map((p, index) => ({
            x: p.x == null ? width - p.w - 120 : p.x,
            y: p.y,
            size: p.size,
            w: p.w,
            h: p.h,
            circle: selectedBg.type === "circle"
          }));

      positions.forEach((pos, index) => {
        const avatar = index === 0 ? avatar1 : avatar2;
        const size = pos.size || pos.w;
        const x = pos.x, y = pos.y;
        if (pos.circle || selectedBg.type === "auto") {
          drawCircle(ctx, avatar, x, y, size);
          // Original templates 16-25 used circular avatars with a gold frame.
          ctx.save();
          ctx.beginPath();
          ctx.arc(x + size / 2, y + size / 2, size / 2 + 2, 0, Math.PI * 2);
          ctx.strokeStyle = "#f5d36b";
          ctx.lineWidth = 4;
          ctx.shadowColor = "#f5d36b";
          ctx.shadowBlur = 10;
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.drawImage(avatar, x, y, pos.w, pos.h);
        }
      });

      if (selectedBg.type === "auto") {
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.font = "bold " + Math.max(22, Math.round(width * 0.035)) + "px Arial";
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "rgba(0,0,0,0.9)";
        ctx.lineWidth = 5;
        ctx.shadowColor = "rgba(0,0,0,0.8)";
        ctx.shadowBlur = 8;
        const nameY = positions[0].y + positions[0].size + 15;
        ctx.strokeText(name1.trim().split(/\s+/)[0], positions[0].x + positions[0].size / 2, nameY);
        ctx.fillText(name1.trim().split(/\s+/)[0], positions[0].x + positions[0].size / 2, nameY);
        ctx.strokeText(name2.trim().split(/\s+/)[0], positions[1].x + positions[1].size / 2, nameY);
        ctx.fillText(name2.trim().split(/\s+/)[0], positions[1].x + positions[1].size / 2, nameY);
        ctx.restore();
      }
    }

    outputPath = path.join(os.tmpdir(), `ig-${mode}-${process.pid}-${crypto.randomUUID()}.png`);
    await fs.writeFile(outputPath, canvas.toBuffer("image/png"));
    const attachment = fs.createReadStream(outputPath);
    const cleanup = () => fs.unlink(outputPath).catch(() => {});
    attachment.once("close", cleanup);
    attachment.once("error", cleanup);

    const body = mode === "pair"
      ? `💞 ${name1} × ${name2}\n❤️ Love match: ${percent}%`
      : `『💗』 ${name1}\n『❤️』 তোমার destiny partner: ${name2}\n『🔗』 Compatibility: ${percent}%`;

    return await message.reply({ body, attachment });
  } catch (error) {
    if (outputPath) await fs.unlink(outputPath).catch(() => {});
    console.error(`[${mode.toUpperCase()}] Instagram match error:`, error);
    return message.reply(mode === "pair" ? "⚠️ Pair render failed. Instagram profile/thread data check করো।" : "⚠️ PRS render failed. Instagram profile/thread data check করো।");
  }
}

module.exports = { runMatch, collectThreadUsers, getName };
