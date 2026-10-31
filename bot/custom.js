const { log } = global.utils;

module.exports = async function ({ api, threadModel, userModel, dashBoardModel, globalModel, threadsData, usersData, dashBoardData, globalData, getText }) {
	// This is where you can add your custom code to the bot.
	// The bot will run this code every time it starts up (after logging in and loading data from the database).

	if (global.refreshFbDtsgCleanup)
		global.refreshFbDtsgCleanup();
	if (global.refreshFbDtsgTimer)
		clearTimeout(global.refreshFbDtsgTimer);

	let stopped = false;
	const scheduleRefresh = () => {
		if (stopped)
			return;

		global.refreshFbDtsgTimer = setTimeout(async () => {
			global.refreshFbDtsgTimer = null;

			try {
				await api.refreshFb_dtsg();
				log.succes("refreshFb_dtsg", getText("custom", "refreshedFb_dtsg"));
			}
			catch (err) {
				log.error("refreshFb_dtsg", getText("custom", "refreshedFb_dtsgError"), err);
			}
			finally {
				scheduleRefresh();
			}
		}, 1000 * 60 * 60 * 48);

		global.refreshFbDtsgTimer.unref?.();
	};

	const cleanup = () => {
		stopped = true;
		if (global.refreshFbDtsgTimer) {
			clearTimeout(global.refreshFbDtsgTimer);
			global.refreshFbDtsgTimer = null;
		}
		process.off("exit", cleanup);
	};

	if (global.refreshFbDtsgCleanup)
		process.off("exit", global.refreshFbDtsgCleanup);
	global.refreshFbDtsgCleanup = cleanup;
	process.once("exit", cleanup);

	scheduleRefresh();
};