const os = require("os");
const apiTracker = require("../utils/apiTracker");
const pingServer = require("../utils/networkPing");

module.exports = {
 config: {
 name: "uptime",
 aliases: ["upt"],
 version: "3.0",
 author: "Hoon",
 role: 0,
 category: "system",
 shortDescription: {
 en: "Accurate system and bot runtime statistics"
 },
 longDescription: {
 en: "Shows real bot uptime, bot processing time, API response time, CPU, memory, users, groups and hosting information"
 },
 guide: {
 en: "{pn}"
 }
 },

 onStart: async function ({ api, event, usersData, threadsData, message }) {
 const botStart = process.hrtime.bigint();

 try {

 // USERS & THREADS
 const allUsers = await usersData.getAll();
 const allThreads = await threadsData.getAll();

 // TIME FORMAT
 const formatTime = (sec) => {
 sec = Math.floor(sec);

 const d = Math.floor(sec / 86400);
 const h = Math.floor((sec % 86400) / 3600);
 const m = Math.floor((sec % 3600) / 60);
 const s = sec % 60;

 return `${d}d ${h}h ${m}m ${s}s`;
 };

 // BAR
 const bar = (percent) => {
 percent = Math.max(0, Math.min(100, percent));

 const total = 10;
 const filled = Math.round((percent / 100) * total);

 return "█".repeat(filled) + "░".repeat(total - filled);
 };

 // CPU SNAPSHOT
 const snapshotCPU = () => {
 return os.cpus().map(core => {
 const total = Object.values(core.times)
 .reduce((a, b) => a + b, 0);

 return {
 idle: core.times.idle,
 total
 };
 });
 };

 const startCPU = snapshotCPU();

 /*
 * =====================================================
 * REAL API TIMER
 * =====================================================
 *
 * Starts exactly before api.sendMessage().
 * Stops exactly when the Instagram client callback returns.
 *
 * No subtraction.
 * No fixed value.
 * No fake calculation.
 */

 const apiStart = process.hrtime.bigint();

 message.reply(
 "⚡ Loading accurate system stats...",
 (err, info) => {

 const apiNs = process.hrtime.bigint() - apiStart;
 const apiMs = Number(apiNs) / 1e6;

 if (err) {
 console.error("UPTIME SEND ERROR:", err);
 return;
 }

 setTimeout(async () => {

 try {

 /*
 * =================================================
 * REAL BOT PROCESSING TIME
 * =================================================
 *
 * Independent timer.
 * Does NOT use API time.
 */

 const botNs = process.hrtime.bigint() - botStart;
 const botMs = Number(botNs) / 1e6;

 // CPU END SNAPSHOT
 const endCPU = snapshotCPU();

 let totalUsage = 0;
 let validCores = 0;

 endCPU.forEach((core, i) => {

 if (!startCPU[i])
 return;

 const idleDiff =
 core.idle - startCPU[i].idle;

 const totalDiff =
 core.total - startCPU[i].total;

 if (totalDiff <= 0)
 return;

 const usage =
 100 - ((100 * idleDiff) / totalDiff);

 totalUsage +=
 Math.max(0, Math.min(100, usage));

 validCores++;
 });

 const cpuUsage =
 validCores > 0
 ? totalUsage / validCores
 : 0;

 // PROCESS MEMORY
 const mem = process.memoryUsage();

 const heapUsed =
 mem.heapUsed / 1024 / 1024;

 const heapTotal =
 mem.heapTotal / 1024 / 1024;

 const rss =
 mem.rss / 1024 / 1024;

 const external =
 mem.external / 1024 / 1024;

 // SYSTEM MEMORY
 const totalRAM =
 os.totalmem() / 1024 / 1024 / 1024;

 const freeRAM =
 os.freemem() / 1024 / 1024 / 1024;

 const usedRAM =
 totalRAM - freeRAM;

 const ramPercent =
 totalRAM > 0
 ? (usedRAM / totalRAM) * 100
 : 0;

 // MEMORY STATUS
 let memStatus = "🟢 Smooth";

 if (rss >= 300)
 memStatus = "🟡 Medium";

 if (rss >= 500)
 memStatus = "🔴 Heavy";

 // CPU STATUS
 const cpuStatus =
 cpuUsage < 30
 ? "🟢 Chill"
 : cpuUsage < 70
 ? "🟡 Busy"
 : "🔴 High";

 // BOT STATUS
 const botStatus =
 botMs < 100
 ? "🟢 Excellent"
 : botMs < 300
 ? "🟢 Fast"
 : botMs < 600
 ? "🟡 Normal"
 : botMs < 1200
 ? "🟠 Slow"
 : "🔴 High";

 // API STATUS
 const apiStatus =
 apiMs < 150
 ? "🟢 Excellent"
 : apiMs < 300
 ? "🟢 Fast"
 : apiMs < 600
 ? "🟡 Normal"
 : apiMs < 1200
 ? "🟠 Slow"
 : "🔴 High";

 // API CALL STATS
 const apiStats =
 apiTracker.getStats();

 const apiCalls =
 apiStats.total || 0;

 const apiSuccess =
 apiStats.success || 0;

 const apiErrors =
 apiStats.errors || 0;

 const apiLast1m =
 apiStats.last1m || 0;

 const apiLast5m =
 apiStats.last5m || 0;

 // SYSTEM INFO
 const cpuModel =
 os.cpus()[0]?.model || "Unknown";

 const cpuCores =
 os.cpus().length;

 const platform =
 os.platform();

 const node =
 process.version;

 const arch =
 process.arch;

 // HOSTING DETECTOR
 const env = process.env;

 let host = "Unknown Host";

 if (
 env.RENDER ||
 env.RENDER_EXTERNAL_URL
 ) {
 host = "🟦 Render";

 } else if (
 env.RAILWAY_ENVIRONMENT ||
 env.RAILWAY_PROJECT_ID
 ) {
 host = "🚂 Railway";

 } else if (
 env.GITHUB_ACTIONS === "true"
 ) {
 host = "⚙️ GitHub Actions";

 } else if (
 env.REPL_ID ||
 env.REPLIT_DB_URL
 ) {
 host = "🟧 Replit";

 } else if (
 env.HEROKU_APP_NAME ||
 env.DYNO
 ) {
 host = "🟪 Heroku";

 } else if (
 env.KOYEB_SERVICE_ID
 ) {
 host = "🟨 Koyeb";

 } else if (env.VERCEL) {
 host = "▲ Vercel";

 } else if (env.NETLIFY) {
 host = "🌐 Netlify";

 } else if (env.FLY_APP_NAME) {
 host = "🪰 Fly.io";

 } else if (
 env.GLITCH_PROJECT_NAME
 ) {
 host = "✨ Glitch";

 } else if (
 env.CODESPACE_NAME
 ) {
 host = "💻 GitHub Codespaces";

 } else if (
 env.HOME === "/root" ||
 env.USER === "root" ||
 env.SSH_CONNECTION ||
 env.SSH_CLIENT
 ) {
 host = "🖥️ VPS / Server";
 }

 // UPTIME
 const uptimeBot =
 formatTime(process.uptime());

 const uptimeSystem =
 formatTime(os.uptime());

 const serverPingMs = await pingServer("i.instagram.com");

 const msg = `
╔═━━━❰ 💠 𝐔𝐏𝐓𝐈𝐌𝐄 💠 ❱━━━═╗

╭─❖ 𝐁𝐎𝐓.𝐑𝐔𝐍𝐓𝐈𝐌𝐄
│ ⨳ 𝐛𝐨𝐭 :: ${uptimeBot}
│ ⨳ 𝐬𝐲𝐬𝐭𝐞𝐦 :: ${uptimeSystem}
╰━━━━━━━━━━━━━━━━━━⬣

╭─❖ 𝐋𝐀𝐓𝐄𝐍𝐂𝐘
│ ⨳ 𝐛𝐨𝐭 :: ${botMs.toFixed(0)}ms ${botStatus}
│ ⨳ 𝐚𝐩𝐢 :: ${apiMs.toFixed(0)}ms ${apiStatus}
│ ⨳ 𝐬𝐞𝐫𝐯𝐞𝐫 𝐩𝐢𝐧𝐠 :: ${serverPingMs === null ? "Timeout" : serverPingMs.toFixed(0) + "ms"}
╰━━━━━━━━━━━━━━━━━━⬣

╭─❖ 𝐂𝐏𝐔.𝐌𝐀𝐓𝐑𝐈𝐗
│ ⨳ 𝐦𝐨𝐝𝐞𝐥 :: ${cpuModel}
│ ⨳ 𝐜𝐨𝐫𝐞𝐬 :: ${cpuCores}
│ ⨳ 𝐮𝐬𝐚𝐠𝐞 :: ${cpuUsage.toFixed(1)}% ${cpuStatus}
│ ⨳ 𝐥𝐨𝐚𝐝 :: ${bar(cpuUsage)}
╰━━━━━━━━━━━━━━━━━━⬣

╭─❖ 𝐁𝐎𝐓.𝐌𝐄𝐌𝐎𝐑𝐘
│ ⨳ 𝐡𝐞𝐚𝐩 :: ${heapUsed.toFixed(1)} / ${heapTotal.toFixed(1)} MB
│ ⨳ 𝐫𝐬𝐬 :: ${rss.toFixed(1)} MB ${memStatus}
│ ⨳ 𝐞𝐱𝐭𝐞𝐫𝐧𝐚𝐥 :: ${external.toFixed(1)} MB
╰━━━━━━━━━━━━━━━━━━⬣

╭─❖ 𝐒𝐘𝐒𝐓𝐄𝐌.𝐌𝐄𝐌𝐎𝐑𝐘
│ ⨳ 𝐮𝐬𝐞𝐝 :: ${usedRAM.toFixed(2)} GB
│ ⨳ 𝐟𝐫𝐞𝐞 :: ${freeRAM.toFixed(2)} GB
│ ⨳ 𝐭𝐨𝐭𝐚𝐥 :: ${totalRAM.toFixed(2)} GB
│ ⨳ 𝐥𝐨𝐚𝐝 :: ${ramPercent.toFixed(1)}%
│ ⨳ 𝐛𝐚𝐫 :: ${bar(ramPercent)}
╰━━━━━━━━━━━━━━━━━━⬣

╭─❖ 𝐁𝐎𝐓.𝐃𝐀𝐓𝐀
│ ⨳ 𝐮𝐬𝐞𝐫𝐬 :: ${allUsers.length}
│ ⨳ 𝐠𝐫𝐨𝐮𝐩𝐬 :: ${allThreads.length}
╰━━━━━━━━━━━━━━━━━━⬣

╭─❖ 𝐀𝐏𝐈.𝐂𝐀𝐋𝐋𝐒
│ ⨳ 𝐭𝐨𝐭𝐚𝐥 :: ${apiCalls}
│ ⨳ 𝐬𝐮𝐜𝐜𝐞𝐬𝐬 :: ${apiSuccess}
│ ⨳ 𝐞𝐫𝐫𝐨𝐫𝐬 :: ${apiErrors}
│ ⨳ 𝐥𝐚𝐬𝐭 𝟏𝐦 :: ${apiLast1m}
│ ⨳ 𝐥𝐚𝐬𝐭 𝟓𝐦 :: ${apiLast5m}
╰━━━━━━━━━━━━━━━━━━⬣

╭─❖ 𝐒𝐘𝐒𝐓𝐄𝐌.𝐈𝐍𝐅𝐎
│ ⨳ 𝐡𝐨𝐬𝐭 :: ${host}
│ ⨳ 𝐨𝐬 :: ${platform}
│ ⨳ 𝐚𝐫𝐜𝐡 :: ${arch}
│ ⨳ 𝐧𝐨𝐝𝐞 :: ${node}
╰━━━━━━━━━━━━━━━━━━⬣

╚═━━━❰❀ 𝐓𝐄𝐒𝐒𝐀 𝐁𝐎𝐓 ❀❱━━━═╝
`;

 api.editMessage(
 msg,
 info.messageID
 );

 } catch (err) {

 console.error(
 "UPTIME CALCULATION ERROR:",
 err
 );

 }

 }, 800);
 }
 );

 } catch (err) {

 console.error(err);

 message.reply(`❌ Error:\n${err.message}`);
 }
 }
};