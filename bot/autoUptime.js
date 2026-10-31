const axios = require("axios");
const { config } = global.GoatBot;
const { log, getText } = global.utils;

if (global.timeOutUptimeCleanup)
	global.timeOutUptimeCleanup();
if (global.timeOutUptime) {
	clearTimeout(global.timeOutUptime);
	global.timeOutUptime = null;
}

if (!config.autoUptime.enable)
	return;

const PORT = config.dashBoard?.port || (!isNaN(config.serverUptime.port) && config.serverUptime.port) || 3001;

let myUrl = config.autoUptime.url || `https://${process.env.REPL_OWNER
	? `${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`
	: process.env.API_SERVER_EXTERNAL == "https://api.glitch.com"
		? `${process.env.PROJECT_DOMAIN}.glitch.me`
		: `localhost:${PORT}`}`;
myUrl.includes("localhost") && (myUrl = myUrl.replace("https", "http"));
myUrl += "/uptime";

let status = "ok";
let stopped = false;
const interval = Number(config.autoUptime.timeInterval) > 0
	? Number(config.autoUptime.timeInterval) * 1000
	: 180 * 1000;

async function autoUptime() {
	global.timeOutUptime = null;

	try {
		await axios.get(myUrl, { timeout: 10000 });
		if (status !== "ok") {
			status = "ok";
			log.info("UPTIME", "Bot is online");
		}
	}
	catch (error) {
		const err = error.response?.data || error;
		if (status === "ok") {
			status = "failed";

			if (err.statusAccountBot == "can't login")
				log.err("UPTIME", "Can't login account bot");
			else if (err.statusAccountBot == "block spam")
				log.err("UPTIME", "Your account is blocked");
		}
	}
	finally {
		if (!stopped)
			scheduleNext();
	}
}

function scheduleNext() {
	global.timeOutUptime = setTimeout(autoUptime, interval);
	global.timeOutUptime.unref?.();
}

const cleanup = () => {
	stopped = true;
	if (global.timeOutUptime) {
		clearTimeout(global.timeOutUptime);
		global.timeOutUptime = null;
	}
	process.off("exit", cleanup);
};

if (global.timeOutUptimeCleanup)
	process.off("exit", global.timeOutUptimeCleanup);
global.timeOutUptimeCleanup = cleanup;
process.once("exit", cleanup);

scheduleNext();
log.info("AUTO UPTIME", getText("autoUptime", "autoUptimeTurnedOn", myUrl));
