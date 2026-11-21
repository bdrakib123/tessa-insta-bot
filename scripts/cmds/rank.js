const { createCanvas, loadImage } = require("canvas");
const fs = require("fs");
const path = require("path");

/* ========= LEVEL SYSTEM ========= */
function levelToExp(level, deltaNext = 5) {
  return Math.floor((deltaNext * level * (level - 1)) / 2);
}

function expToLevel(exp, deltaNext = 5) {
  return Math.floor((1 + Math.sqrt(1 + 8 * exp / deltaNext)) / 2);
}

function format(num) {
  return num.toLocaleString();
}

// ইউজারের লেভেল অনুযায়ী ডায়নামিক প্রফেশনাল টাইটেল
function getRankTitle(level) {
  if (level < 5) return "Bronze Novice";
  if (level < 15) return "Silver Elite";
  if (level < 30) return "Golden Knight";
  if (level < 50) return "Diamond Master";
  if (level < 80) return "Grandmaster";
  return "Immortal Legend";
}

/* ========= COMMAND ========= */
module.exports = {
  config: {
    name: "rank",
    role: 0,
    version: "2.0",
    author: "Hoon",
    category: "info",
    countDown: 5
  },

  onStart: async function ({ event, message, usersData, api }) {

    /* ===== TARGET USER ===== */
    let uid;
    if (event.type === "message_reply") uid = event.messageReply.senderID;
    else if (Object.keys(event.mentions || {}).length > 0)
      uid = Object.keys(event.mentions)[0];
    else uid = event.senderID;

    const user = await usersData.get(uid);
    if (!user) return message.reply("User not found");

    /* ===== NAME ===== */
    let name = user.name || "Unknown User";

    /* ===== EXP & LEVEL SYSTEM ===== */
    const exp = Number(user.exp || 0);
    const level = expToLevel(exp);
    
    const currentLevelExp = levelToExp(level);
    const nextLevelExp = levelToExp(level + 1);
    const expInCurrentLevel = exp - currentLevelExp;
    const expNeededForNextLevel = nextLevelExp - currentLevelExp;
    const remainingExp = nextLevelExp - exp;
    
    let progressFactor = expInCurrentLevel / expNeededForNextLevel;
    if (progressFactor > 1) progressFactor = 1;
    if (progressFactor < 0) progressFactor = 0;

    /* ===== RANK ===== */
    const allUsers = await usersData.getAll();
    allUsers.sort((a, b) => (b.exp || 0) - (a.exp || 0));

    const rank = allUsers.findIndex(u => String(u.userID) === String(uid)) + 1;
    const totalUsers = allUsers.length;

    /* ===== AVATAR ===== */
    let avatar;
    try {
      if (typeof api.getProfilePictureV2 !== "function") {
        throw new Error("Instagram profile-picture method is unavailable");
      }
      const picture = await api.getProfilePictureV2(String(uid), { size: 640 });
      const imageUrl = typeof picture === "string"
        ? picture
        : picture?.hd || picture?.url || picture?.thumb;
      if (!imageUrl) throw new Error("Instagram profile picture URL not found");
      avatar = await loadImage(imageUrl);
    } catch (error) {
      console.warn("[RANK] Instagram avatar unavailable; using fallback:", error.message);
      avatar = await loadImage("https://i.imgur.com/7k12EPD.png");
    }

    /* ===== CANVAS ===== */
    const canvas = createCanvas(930, 300);
    const ctx = canvas.getContext("2d");

    /* ===== PREMIUM ULTRA DARK BACKGROUND ===== */
    const bg = ctx.createLinearGradient(0, 0, 930, 300);
    bg.addColorStop(0, "#06070b");
    bg.addColorStop(0.5, "#0b0d15");
    bg.addColorStop(1, "#120a1a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // নিয়ন ব্যাকগ্রাউন্ড গ্লো (সায়ান ও ম্যাজেন্টা ব্লাশ)
    ctx.fillStyle = "rgba(0, 240, 255, 0.035)";
    ctx.beginPath();
    ctx.arc(120, 70, 230, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = "rgba(255, 0, 102, 0.035)";
    ctx.beginPath();
    ctx.arc(810, 230, 190, 0, Math.PI * 2);
    ctx.fill();

    /* ===== INNER CONTAINER (Glass-morphism) ===== */
    ctx.fillStyle = "rgba(255, 255, 255, 0.02)";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = 1.5;
    roundRect(ctx, 30, 30, 870, 240, 24);
    ctx.fill();
    ctx.stroke();

    /* ===== AVATAR WITH PRE-ROUTED GLOW ===== */
    ctx.save();
    ctx.beginPath();
    ctx.arc(140, 150, 75, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(avatar, 65, 75, 150, 150);
    ctx.restore();

    // অবতারের চারপাশের মডার্ন ডাবল রিং
    ctx.strokeStyle = "#00f0ff";
    ctx.lineWidth = 4;
    ctx.shadowColor = "#00f0ff";
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.arc(140, 150, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0; // শ্যাডো রিসেট

    /* ===== TEXT ELEMENT CONFIGURATIONS ===== */
    
    // ১. ইউজার নেম (উইথ শ্যাডো গ্লো)
    ctx.shadowColor = "rgba(255, 255, 255, 0.2)";
    ctx.shadowBlur = 5;
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 34px Arial";
    let displayName = name.length > 16 ? name.substring(0, 16) + "..." : name;
    ctx.fillText(displayName, 250, 90);
    ctx.shadowBlur = 0; // রিসেট

    // ২. ডায়নামিক মেডেল/টাইটেল (ইমোজি ছাড়া, মার্জিত আপারকেস লুক)
    ctx.font = "bold 14px Arial";
    ctx.fillStyle = "#00f0ff";
    ctx.fillText(getRankTitle(level).toUpperCase(), 250, 122);

    // ৩. মার্জিত র‍্যাঙ্ক এবং লেভেল বক্স হেডিং
    ctx.font = "bold 16px Arial";
    ctx.fillStyle = "#636d8c";
    ctx.fillText("RANK", 660, 75);
    ctx.fillText("LEVEL", 790, 75);

    // র‍্যাঙ্ক ভ্যালু
    ctx.font = "bold 38px Arial";
    ctx.fillStyle = "#ff0066";
    ctx.shadowColor = "#ff0066";
    ctx.shadowBlur = 8;
    ctx.fillText(`${rank}`, 660, 115);
    
    // লেভেল ভ্যালু
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 8;
    ctx.fillText(`${level}`, 790, 115);
    ctx.shadowBlur = 0; // রিসেট

    // ৪. এক্সপি স্ট্যাটাস টেক্সট
    ctx.font = "bold 16px Arial";
    ctx.fillStyle = "#9fb0d4";
    ctx.fillText(`EXP: ${format(exp)}`, 250, 168);
    
    // গ্লোবাল ইউজার কাউন্ট
    ctx.textAlign = "right";
    ctx.font = "500 15px Arial";
    ctx.fillStyle = "#5c698a";
    ctx.fillText(`Global Users: ${format(totalUsers)}`, 870, 168);
    ctx.textAlign = "left"; 

    /* ===== PROGRESS BAR SYSTEM ===== */
    const barX = 250;
    const barY = 185;
    const barW = 620;
    const barH = 12; // একটু স্লিম এবং স্মার্ট লুকের জন্য ১২px করা হলো
    const barRadius = 6;

    // বার এর ব্যাকগ্রাউন্ড ফাঁকা ট্র্যাক
    roundRect(ctx, barX, barY, barW, barH, barRadius);
    ctx.fillStyle = "#121424";
    ctx.fill();

    // বার এর ভেতরে এক্সপি অনুযায়ী ফিল কালার
    if (progressFactor > 0) {
      const progressWidth = barW * progressFactor;
      roundRect(ctx, barX, barY, progressWidth, barH, barRadius);
      
      const progressGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      progressGrad.addColorStop(0, "#00f0ff");
      progressGrad.addColorStop(0.5, "#7000ff");
      progressGrad.addColorStop(1, "#ff0066");
      
      ctx.fillStyle = progressGrad;
      ctx.shadowColor = "#7000ff";
      ctx.shadowBlur = 15;
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // ৫. প্রোগ্রেস পার্সেন্টেজ এবং পরবর্তী লেভেলের প্রয়োজনীয় এক্সপি
    ctx.font = "bold 13px Arial";
    ctx.fillStyle = "#636d8c";
    ctx.fillText(`${Math.floor(progressFactor * 100)}% COMPLETED`, 250, 225);
    
    ctx.textAlign = "right";
    ctx.fillStyle = "#ff0066";
    ctx.fillText(`NEXT LEVEL IN: ${format(remainingExp)} EXP`, 870, 225);
    ctx.textAlign = "left";

    /* ===== SAVE & SEND ===== */
    const file = path.join(__dirname, "rank.png");
    fs.writeFileSync(file, canvas.toBuffer());

    message.reply(
      {
        attachment: fs.createReadStream(file)
      },
      () => fs.unlinkSync(file)
    );
  }
};

/* ========= ROUND RECT FUNCTION ========= */
function roundRect(ctx, x, y, w, h, r) {
  if (w < 2 * r) r = w / 2;
  if (h < 2 * r) r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
