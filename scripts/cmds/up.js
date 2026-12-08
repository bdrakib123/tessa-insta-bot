const fs = require("fs");
const os = require("os");
const path = require("path");
const { createCanvas } = require("canvas");
const apiTracker = require("../utils/apiTracker");
const pingServer = require("../utils/networkPing");

module.exports = {
  config: {
    name: "up",
    aliases: [],
    version: "7.0",
    author: "Hoon",
    role: 0,
    category: "system",
    shortDescription: {
      en: "Ultra Premium Cyberpunk Stats"
    },
    longDescription: {
      en: "Real-time stats with bold text, non-overlapping dynamic RAM layout, and hexagon matrix"
    },
    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ api, event, usersData, threadsData, message }) {
    try {

      // =====================================================
      // REAL API TIMER
      // Measures actual sendMessage() duration.
      // No subtraction / fake calculation.
      // =====================================================

      const apiStart = process.hrtime.bigint();

      const infoMsg = await message.reply("⚡ DATA ANALYZING...");

      const apiNs = process.hrtime.bigint() - apiStart;
      const apiMs = Number(apiNs) / 1e6;

      const messageIDToEdit = infoMsg.messageID;

      // =====================================================
      // BOT PROCESSING TIMER
      // Starts AFTER initial API response.
      // Measures bot-side work independently.
      // =====================================================

      const botStart = process.hrtime.bigint();

      const allUsers = await usersData.getAll();
      const allThreads = await threadsData.getAll();

      const formatTime = (sec) => {
        const d = Math.floor(sec / 86400);
        const h = Math.floor((sec % 86400) / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = Math.floor(sec % 60);
        return `${d}d ${h}h ${m}m ${s}s`;
      };

      const snapshotCPU = () => {
        return os.cpus().map(core => {
          const total = Object.values(core.times).reduce((a, b) => a + b, 0);
          return { idle: core.times.idle, total };
        });
      };

      const startSnap = snapshotCPU();

      setTimeout(async () => {

        // REAL BOT PROCESSING TIME
        const botNs = process.hrtime.bigint() - botStart;
        const botMs = Number(botNs) / 1e6;

        const endSnap = snapshotCPU();

        let totalUsage = 0;
        endSnap.forEach((core, i) => {
          const idleDiff = core.idle - startSnap[i].idle;
          const totalDiff = core.total - startSnap[i].total;
          const usage = 100 - (100 * idleDiff / totalDiff);
          totalUsage += usage;
        });
        const cpuUsage = totalUsage / endSnap.length;

        const mem = process.memoryUsage();
        const heap = mem.heapUsed / 1024 / 1024;
        const rss = mem.rss / 1024 / 1024;
        const totalRAM = os.totalmem() / 1024 / 1024 / 1024;
        const usedRAM = totalRAM - (os.freemem() / 1024 / 1024 / 1024);
        const ramPercent = (usedRAM / totalRAM) * 100;

        const cpuModel = os.cpus()[0].model;
        const cpuCores = os.cpus().length;
        const uptimeBot = formatTime(process.uptime());
        const uptimeSys = formatTime(os.uptime());
        const platform = os.platform();

        // =====================================================
        // REAL API CALL STATISTICS
        // =====================================================

        const apiStats = apiTracker.getStats();

        const serverPingMs = await pingServer("i.instagram.com");

        const apiCalls = apiStats.total || 0;
        const apiSuccess = apiStats.success || 0;
        const apiErrors = apiStats.errors || 0;
        const apiLast1m = apiStats.last1m || 0;
        const apiLast5m = apiStats.last5m || 0;

        // =====================================================
        // STATUS
        // =====================================================

        const botStatus =
          botMs < 100
            ? "EXCELLENT"
            : botMs < 300
            ? "FAST"
            : botMs < 600
            ? "NORMAL"
            : botMs < 1200
            ? "SLOW"
            : "HIGH";

        const apiStatus =
          apiMs < 150
            ? "EXCELLENT"
            : apiMs < 300
            ? "FAST"
            : apiMs < 600
            ? "NORMAL"
            : apiMs < 1200
            ? "SLOW"
            : "HIGH";

        const apiRate =
          apiCalls > 0
            ? ((apiSuccess / apiCalls) * 100).toFixed(1)
            : "0.0";
        const node = process.version;
        const arch = process.arch;

        const env = process.env;
        let host = "Unknown Server";
        if (env.RENDER || env.RENDER_EXTERNAL_URL) host = "Render Cloud";
        else if (env.RAILWAY_ENVIRONMENT || env.RAILWAY_PROJECT_ID) host = "Railway App";
        else if (env.GITHUB_ACTIONS === "true") host = "GitHub Actions";
        else if (env.REPL_ID || env.REPLIT_DB_URL) host = "Replit Cloud";
        else if (env.HEROKU_APP_NAME || env.DYNO) host = "Heroku Dyno";
        else if (env.KOYEB_SERVICE_ID) host = "Koyeb Cloud";
        else if (env.VERCEL) host = "Vercel Platform";
        else if (env.NETLIFY) host = "Netlify Host";
        else if (env.FLY_APP_NAME) host = "Fly.io Cloud";
        else if (env.GLITCH_PROJECT_NAME) host = "Glitch Project";
        else if (env.CODESPACE_NAME) host = "Codespaces";
        else if (env.HOME === "/root" || env.USER === "root" || env.SSH_CONNECTION) host = "Dedicated VPS";

        // ==========================================
        // CANVAS DESIGN SETTINGS
        // ==========================================
        const WIDTH = 1400;
        const HEIGHT = 2200;
        const canvas = createCanvas(WIDTH, HEIGHT);
        const ctx = canvas.getContext("2d");

        // Vibrant Theme Palette
        const COLOR_CYAN = "#00F0FF";
        const COLOR_PURPLE = "#A100FF";
        const COLOR_PINK = "#FF007A";
        const COLOR_DARK = "#070913";

        // --- Core Helpers ---
        function shadow(color, blur = 25) {
            ctx.shadowColor = color;
            ctx.shadowBlur = blur;
        }
        function clearShadow() {
            ctx.shadowBlur = 0;
            ctx.shadowColor = "transparent";
        }
        function textShadow() {
            ctx.shadowColor = "rgba(0,0,0,0.95)";
            ctx.shadowBlur = 10;
            ctx.shadowOffsetX = 3;
            ctx.shadowOffsetY = 3;
        }

        // --- Hexagon Background Pattern ---
        function drawHexGrid() {
            const r = 28;
            const dx = r * Math.sqrt(3);
            const dy = r * 1.5;
            ctx.strokeStyle = "rgba(0, 240, 255, 0.04)";
            ctx.lineWidth = 1.2;
            for (let y = 0; y < HEIGHT + dy; y += dy) {
                for (let x = 0; x < WIDTH + dx; x += dx) {
                    let cx = x + (Math.floor(y/dy)%2 === 0 ? 0 : dx/2);
                    ctx.beginPath();
                    for (let i = 0; i < 6; i++) {
                        let angle = (Math.PI / 3) * i + (Math.PI / 6);
                        let px = cx + r * Math.cos(angle);
                        let py = y + r * Math.sin(angle);
                        if(i === 0) ctx.moveTo(px, py);
                        else ctx.lineTo(px, py);
                    }
                    ctx.closePath();
                    ctx.stroke();
                }
            }
        }

        // --- LARGE BOLD CARD DESIGN ---
        function card(x, y, w, h, title) {
            // Glass Box Base
            ctx.beginPath();
            ctx.roundRect(x, y, w, h, 24);
            const bgGrad = ctx.createLinearGradient(x, y, x + w, y + h);
            bgGrad.addColorStop(0, "rgba(12, 18, 36, 0.94)");
            bgGrad.addColorStop(1, "rgba(20, 28, 52, 0.86)");
            ctx.fillStyle = bgGrad;
            ctx.fill();

            // Neon Gradient Border
            ctx.lineWidth = 2.8;
            const borderGrad = ctx.createLinearGradient(x, y, x + w, y + h);
            borderGrad.addColorStop(0, "rgba(0, 240, 255, 0.75)");
            borderGrad.addColorStop(1, "rgba(161, 0, 255, 0.75)");
            ctx.strokeStyle = borderGrad;
            ctx.stroke();

            // --- LARGE TITLE BADGE ---
            ctx.font = "bold 34px sans-serif";
            const textWidth = ctx.measureText(title.toUpperCase()).width;
            const badgeW = textWidth + 70;
            const badgeH = 58;

            // Title Badge Shape
            ctx.fillStyle = "rgba(6, 10, 22, 0.96)";
            ctx.strokeStyle = COLOR_CYAN;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(x + 25, y - 2, badgeW, badgeH, [0, 0, 18, 18]);
            ctx.fill();
            shadow(COLOR_CYAN, 14);
            ctx.stroke();
            clearShadow();

            // Glowing Accent Dot inside Badge
            shadow(COLOR_CYAN, 15);
            ctx.fillStyle = COLOR_CYAN;
            ctx.beginPath();
            ctx.arc(x + 50, y + 27, 8, 0, Math.PI * 2);
            ctx.fill();
            clearShadow();

            // Large Title Text
            shadow(COLOR_CYAN, 10);
            ctx.font = "bold 32px sans-serif";
            ctx.fillStyle = "#FFFFFF";
            ctx.fillText(title.toUpperCase(), x + 72, y + 38);
            clearShadow();
        }

        // --- Stacked Big Row (System Runtime) ---
        function stackedBigRow(label, value, x, y) {
            ctx.font = "bold 24px sans-serif";
            const lblWidth = ctx.measureText(label).width;
            const boxW = lblWidth + 40;

            // Label Box
            ctx.fillStyle = "rgba(8, 14, 28, 0.95)";
            ctx.strokeStyle = COLOR_PURPLE;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.roundRect(x, y, boxW, 52, 12);
            ctx.fill();
            ctx.stroke();

            // Label Text
            shadow(COLOR_PURPLE, 10);
            ctx.fillStyle = COLOR_CYAN;
            ctx.fillText(label, x + 20, y + 34);
            clearShadow();

            // Value Text (placed dynamically after label box)
            ctx.font = "bold 44px monospace";
            ctx.fillStyle = "#FFFFFF";
            textShadow();
            shadow(COLOR_CYAN, 15);
            ctx.fillText(value, x + boxW + 35, y + 40);
            clearShadow();
        }

        // --- Bordered Info Row (Dynamic Spacing to Prevent Overlap) ---
        function borderedInfoRow(label, value, x, y) {
            ctx.font = "bold 20px sans-serif";
            const textWidth = ctx.measureText(label).width;
            const pillW = textWidth + 28;

            // Label Pill
            ctx.fillStyle = "rgba(8, 14, 28, 0.9)";
            ctx.strokeStyle = "rgba(161, 0, 255, 0.85)";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.roundRect(x, y - 26, pillW, 38, 8);
            ctx.fill();
            ctx.stroke();

            // Label Text
            ctx.fillStyle = COLOR_CYAN;
            ctx.fillText(label, x + 14, y + 1);

            // Value Text (Dynamically offset right after pill)
            ctx.font = "bold 28px sans-serif";
            ctx.fillStyle = "#FFFFFF";
            textShadow();
            ctx.fillText(value, x + pillW + 25, y + 2);
            clearShadow();
        }

        function progressBar(x, y, w, h, percent, primaryCol = COLOR_CYAN, secCol = COLOR_PURPLE) {
            ctx.fillStyle = "rgba(0,0,0,0.65)";
            ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();

            const fill = Math.min(w * (percent / 100), w);
            const g = ctx.createLinearGradient(x, 0, x + fill, 0);
            g.addColorStop(0, primaryCol);
            g.addColorStop(1, secCol);

            shadow(secCol, 15);
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.roundRect(x, y, fill, h, 14); ctx.fill();
            clearShadow();
        }

        function circleMeter(x, y, r, percent, color = COLOR_CYAN) {
            ctx.save();
            ctx.lineWidth = 16;
            ctx.strokeStyle = "rgba(0,0,0,0.7)";
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();

            shadow(color, 25);
            ctx.strokeStyle = color;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.arc(x, y, r, -Math.PI / 2, (percent / 100) * Math.PI * 2 - Math.PI / 2);
            ctx.stroke();
            clearShadow();

            ctx.font = "bold 38px sans-serif";
            ctx.fillStyle = "#FFFFFF";
            ctx.textAlign = "center";
            textShadow();
            ctx.fillText(percent.toFixed(1) + "%", x, y + 13);
            clearShadow();
            ctx.restore();
        }

        // --- DRAW BACKGROUND ---
        const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
        bg.addColorStop(0, COLOR_DARK);
        bg.addColorStop(0.5, "#0D1124");
        bg.addColorStop(1, "#111832");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Radial Neon Glow Background
        const glow = ctx.createRadialGradient(WIDTH / 2, 300, 100, WIDTH / 2, 400, 1100);
        glow.addColorStop(0, "rgba(161, 0, 255, 0.22)");
        glow.addColorStop(0.5, "rgba(0, 240, 255, 0.09)");
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Hexagon Matrix Pattern
        drawHexGrid();

        // --- MAIN HEADER ---
        shadow(COLOR_CYAN, 30);
        ctx.font = "bold 68px sans-serif";
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText("⚡TESSA BOT UPTIME", 280, 100);
        clearShadow();

        ctx.font = "bold 24px sans-serif";
        ctx.fillStyle = COLOR_CYAN;
        ctx.fillText("L I V E   A N A L Y T I C S   &   S Y S T E M   M O N I T O R", 380, 150);

        // ==========================================
        // LAYOUT MAPPING
        // ==========================================

        // 1. SYSTEM RUNTIME MATRIX (FULL WIDTH)
        card(60, 200, 1280, 250, "System Runtime Matrix");
        stackedBigRow("BOT LIFETIME", uptimeBot, 100, 285);
        stackedBigRow("SERVER TIME", uptimeSys, 100, 365);

        // 2. REAL LATENCY (HALF WIDTH LEFT)
        card(60, 480, 620, 330, "Real-Time Latency");

        const botColor =
          botMs < 100
            ? "#00FF88"
            : botMs < 300
            ? COLOR_CYAN
            : botMs < 600
            ? "#FFC107"
            : COLOR_PINK;

        const apiColor =
          apiMs < 150
            ? "#00FF88"
            : apiMs < 300
            ? COLOR_CYAN
            : apiMs < 600
            ? "#FFC107"
            : COLOR_PINK;

        const pingColor =
          serverPingMs === null
            ? COLOR_PINK
            : serverPingMs < 150
            ? "#00FF88"
            : serverPingMs < 300
            ? COLOR_CYAN
            : serverPingMs < 600
            ? "#FFC107"
            : COLOR_PINK;

        // Compact three-row layout; keep every metric inside the latency card.
        ctx.font = "bold 42px sans-serif";
        shadow(botColor, 18);
        ctx.fillStyle = botColor;
        ctx.fillText(`${botMs.toFixed(0)} ms`, 100, 565);
        clearShadow();

        ctx.font = "bold 18px sans-serif";
        ctx.fillStyle = COLOR_CYAN;
        ctx.fillText("BOT PROCESSING", 105, 592);

        ctx.font = "bold 38px sans-serif";
        shadow(apiColor, 16);
        ctx.fillStyle = apiColor;
        ctx.fillText(`${apiMs.toFixed(0)} ms`, 100, 655);
        clearShadow();

        ctx.font = "bold 18px sans-serif";
        ctx.fillStyle = COLOR_PURPLE;
        ctx.fillText("INSTAGRAM API", 105, 682);

        ctx.font = "bold 38px sans-serif";
        shadow(pingColor, 16);
        ctx.fillStyle = pingColor;
        ctx.fillText(serverPingMs === null ? "TIMEOUT" : `${serverPingMs.toFixed(0)} ms`, 100, 745);
        clearShadow();

        ctx.font = "bold 18px sans-serif";
        ctx.fillStyle = pingColor;
        ctx.fillText("SERVER PING", 105, 772);

        // 3. HOST ENVIRONMENT (HALF WIDTH RIGHT)
        card(720, 480, 620, 330, "Host Environment");
        shadow(COLOR_CYAN, 20);
        ctx.font = "bold 48px sans-serif";
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(host.toUpperCase(), 760, 600);
        clearShadow();

        borderedInfoRow("Platform OS", platform.toUpperCase(), 760, 690);
        borderedInfoRow("System Arch", arch, 760, 750);

        // 4. PROCESSOR (CPU) (HALF WIDTH LEFT)
        card(60, 800, 620, 290, "Processor CPU");
        circleMeter(180, 950, 80, cpuUsage, COLOR_PURPLE);

        borderedInfoRow("Logic Cores", `${cpuCores} Threads`, 310, 915);
        const cpuText = cpuModel.length > 20 ? cpuModel.substring(0, 20) + "..." : cpuModel;
        borderedInfoRow("CPU Model", cpuText, 310, 985);

        // 5. NODE MEMORY ALLOCATION (HALF WIDTH RIGHT)
        card(720, 800, 620, 290, "Node Memory");
        borderedInfoRow("RSS Allocate", `${rss.toFixed(1)} MB`, 760, 900);
        borderedInfoRow("Heap Usage", `${heap.toFixed(1)} MB`, 760, 960);
        progressBar(760, 1015, 540, 28, Math.min((rss / 1024) * 100, 100), COLOR_PINK, COLOR_PURPLE);

        // 6. API CALL ANALYTICS
        card(60, 1120, 1280, 270, "API Call Analytics");

        borderedInfoRow(
          "Total Calls",
          `${apiCalls}`,
          100,
          1205
        );

        borderedInfoRow(
          "Successful",
          `${apiSuccess}`,
          100,
          1270
        );

        borderedInfoRow(
          "Errors",
          `${apiErrors}`,
          100,
          1335
        );

        borderedInfoRow(
          "Last 1 Minute",
          `${apiLast1m}`,
          720,
          1205
        );

        borderedInfoRow(
          "Last 5 Minutes",
          `${apiLast5m}`,
          720,
          1270
        );

        borderedInfoRow(
          "Success Rate",
          `${apiRate}%`,
          720,
          1335
        );

        // 6. GLOBAL SYSTEM RAM (FULL WIDTH - FIXED DYNAMIC NO-OVERLAP LAYOUT)
        card(60, 1420, 1280, 270, "Global System RAM");

        ctx.font = "bold 52px sans-serif";
        ctx.fillStyle = "#FFFFFF";
        textShadow();
        const usedRamStr = `${usedRAM.toFixed(2)} GB`;
        ctx.fillText(usedRamStr, 100, 1535);
        clearShadow();

        // Calculate dynamic X offset for total RAM text
        const usedRamWidth = ctx.measureText(usedRamStr).width;

        ctx.font = "bold 36px sans-serif";
        ctx.fillStyle = COLOR_CYAN;
        const totalRamStr = ` / ${totalRAM.toFixed(2)} GB`;
        ctx.fillText(totalRamStr, 100 + usedRamWidth + 15, 1535);

        // Calculate dynamic X offset for percentage text
        const totalRamWidth = ctx.measureText(totalRamStr).width;

        ctx.font = "bold 36px sans-serif";
        ctx.fillStyle = COLOR_PINK;
        ctx.fillText(`(${ramPercent.toFixed(1)}%)`, 100 + usedRamWidth + 15 + totalRamWidth + 25, 1535);

        // Progress Bar
        progressBar(100, 1585, 1200, 48, ramPercent, COLOR_CYAN, COLOR_PURPLE);

        // 7. DATABASE INSIGHTS (HALF WIDTH LEFT)
        card(60, 1730, 620, 280, "Database Insights");
        borderedInfoRow("Total Registered Users", `${allUsers.length}`, 100, 1840);
        borderedInfoRow("Active DM Threads", `${allThreads.length}`, 100, 1910);

        // 8. ENGINE SPECIFICATIONS (HALF WIDTH RIGHT)
        card(720, 1730, 620, 280, "Engine Specs");
        borderedInfoRow("Node Version", node, 760, 1820);
        borderedInfoRow("V8 Engine", process.versions.v8.substring(0,6) + "...", 760, 1880);
        borderedInfoRow("Canvas Engine", "v2.11.2", 760, 1940);

        // --- FOOTER ---
        ctx.textAlign = "center";
        ctx.font = "bold 30px sans-serif";
        ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
        ctx.fillText("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━", 700, 2080);

        shadow(COLOR_CYAN, 25);
        ctx.fillStyle = COLOR_CYAN;
        ctx.font = "bold 30px sans-serif";
        ctx.fillText("THANKS FOR USEING TESSA BOT", 700, 2130);
        clearShadow();
        ctx.textAlign = "left";

        // ==========================================
        // EXPORT AND SEND
        // ==========================================
        const cachePath = path.join(__dirname, "cache", "uptime_cyberpunk_no_overlap.png");

        if (!fs.existsSync(path.join(__dirname, "cache"))) {
            fs.mkdirSync(path.join(__dirname, "cache"));
        }

        fs.writeFileSync(cachePath, canvas.toBuffer("image/png"));

        api.unsendMessage(messageIDToEdit);

        await message.reply({
          body: `🚀 Tessa Bot System\n\n⏱️ Uptime: ${uptimeBot}\n🤖 Bot MS: ${botMs.toFixed(0)}ms\n🌐 API MS: ${apiMs.toFixed(0)}ms\n📡 API Calls: ${apiCalls}\n🖥️ Server: ${host}`,
          attachment: fs.createReadStream(cachePath)
        }, (err) => {
          if (fs.existsSync(cachePath)) {
            fs.unlinkSync(cachePath);
          }
        });

      }, 1000);

    } catch (err) {
      console.error(err);
      message.reply(`❌ Critical Error Rendering Matrix:\n${err.message}`);
    }
  }
};
