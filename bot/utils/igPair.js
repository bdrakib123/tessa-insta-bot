const fs = require("fs-extra");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const Canvas = require("canvas");
const { resolveExplicitTarget } = require("./igTarget");
const { getStreamFromURL } = global.utils;

const BACKGROUND_URL = "https://drive.google.com/uc?export=download&id=19QEwghmb2jOmmqeFG-9ouAWYtQyHd0NF";

function normalizeGender(value) {
  if (typeof value === "number") {
    if ([1, 3, 8].includes(value)) return "FEMALE";
    if ([2, 4, 9].includes(value)) return "MALE";
    return null;
  }
  if (typeof value !== "string") return null;
  const v = value.trim().toUpperCase();
  if (["F", "FEMALE", "WOMAN"].includes(v) || ["1", "3", "8"].includes(v)) return "FEMALE";
  if (["M", "MALE", "MAN"].includes(v) || ["2", "4", "9"].includes(v)) return "MALE";
  return null;
}

function idOf(user, fallback) {
  const id = user?.id ?? user?.pk ?? user?.userId ?? user?.user_id ??
    user?.uid ?? user?.interop_messaging_user_fbid ?? fallback;
  return id == null ? "" : String(id);
}

function collectThreadUsers(info) {
  const found = new Map();
  const add = (user, fallback) => {
    if (typeof user === "string" || typeof user === "number") {
      const id = String(user);
      if (id) found.set(id, { id });
      return;
    }
    if (!user || typeof user !== "object") return;
    const id = idOf(user, fallback);
    if (id) found.set(id, { ...(found.get(id) || {}), ...user, id });
  };

  const addList = value => {
    if (Array.isArray(value)) value.forEach(user => add(user));
    else if (value && typeof value === "object") {
      for (const [key, user] of Object.entries(value)) add(user, key);
    }
  };

  if (info && typeof info === "object") {
    addList(info.users);
    addList(info.participants);
    addList(info.members);
    addList(info.userInfo);
    addList(info.participantIDs);
    addList(info.usersInfo);
    addList(info.thread?.users);
    addList(info.thread?.participants);
  }
  return [...found.values()];
}

async function getUserGender(api, user) {
  const existing = normalizeGender(user?.gender ?? user?.sex ?? user?.genderType);
  if (existing) return existing;
  if (typeof api.getUserInfo !== "function") return null;
  try {
    const info = await api.getUserInfo(String(user.id));
    const fresh = info?.[String(user.id)] || info?.user || info;
    return normalizeGender(fresh?.gender ?? fresh?.sex ?? fresh?.genderType);
  } catch {
    return null;
  }
}

async function getName(usersData, api, uid, fallback) {
  try {
    const name = await usersData?.getName?.(String(uid));
    if (name) return name;
  } catch {}
  try {
    const info = await api.getUserInfo?.(String(uid));
    const user = info?.[String(uid)] || info?.user || info;
    const name = user?.full_name || user?.fullName || user?.name ||
      [user?.firstName, user?.lastName].filter(Boolean).join(" ");
    if (name) return name;
  } catch {}
  return fallback || "Instagram User";
}

async function getAvatar(api, uid, name, color) {
  try {
    if (typeof api.getProfilePictureV2 === "function") {
      const result = await api.getProfilePictureV2(String(uid), { size: 640 });
      const url = typeof result === "string" ? result :
        result?.hd || result?.url || result?.thumb || result?.uri;
      if (url) return await Canvas.loadImage(url);
    }
  } catch (error) {
    console.warn("[IG-PAIR] Avatar lookup failed:", error.message);
  }

  const image = Canvas.createCanvas(330, 330);
  const ctx = image.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 330, 330);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 100px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const initials = String(name || "U").trim().split(/\s+/).map(x => x[0]).filter(Boolean).join("").slice(0, 2).toUpperCase();
  ctx.fillText(initials || "U", 165, 165);
  return image;
}

async function getBackground() {
  try {
    const stream = await getStreamFromURL(BACKGROUND_URL);
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return await Canvas.loadImage(Buffer.concat(chunks));
  } catch (error) {
    console.warn("[IG-PAIR] Background unavailable, using generated background:", error.message);
    return null;
  }
}

function drawCircle(ctx, image, x, y, size) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(image, x, y, size, size);
  ctx.restore();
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

    const [avatar1, avatar2, background] = await Promise.all([
      getAvatar(api, senderID, name1, "#ff6b9a"),
      getAvatar(api, targetID, name2, "#7b68ee"),
      getBackground()
    ]);

    const width = background?.width || 1400;
    const height = background?.height || 820;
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

    const avatarSize = Math.min(330, Math.floor(height * 0.42));
    const y = Math.floor((height - avatarSize) / 2);
    const x1 = Math.floor(width * 0.08);
    const x2 = width - x1 - avatarSize;
    drawCircle(ctx, avatar1, x1, y, avatarSize);
    drawCircle(ctx, avatar2, x2, y, avatarSize);

    ctx.textAlign = "center";
    ctx.shadowColor = "#ff4d8d";
    ctx.shadowBlur = 24;
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 86px sans-serif";
    ctx.fillText(mode === "pair" ? "❤️" : "💗", width / 2, height * 0.39);
    const percent = mode === "pair"
      ? Math.floor(Math.random() * 31) + 70
      : Math.floor(Math.random() * 101);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 64px sans-serif";
    ctx.fillText(percent + "%", width / 2, height * 0.52);
    ctx.font = "bold 34px sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(name1.slice(0, 24), x1 + avatarSize / 2, y + avatarSize + 58);
    ctx.fillText(name2.slice(0, 24), x2 + avatarSize / 2, y + avatarSize + 58);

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

module.exports = { runMatch };
