/**
 * Main entry point for Goat Bot
 * Handles web server for Render/Railway hosting and spawns bot process
 * 
 * FIXES APPLIED:
 * - Properly use Render PORT environment variable
 * - Prevent duplicate server initialization
 * - Graceful error handling for port conflicts
 */

const { spawn } = require("child_process");
const log = require("./logger/log.js");
const express = require("express");

const app = express();

// Render/Railway requires PORT environment variable
const PORT = process.env.PORT || 3000;

app.get("/", (req, res) => {
	res.send("NX GoatBot is running on Render Web Service!");
});

app.get("/ping", (req, res) => {
	res.type('json').send({
		status: "success",
		message: "Bot is alive"
	});
});

app.get("/health", (req, res) => {
	res.type('json').send({
		status: "success",
		uptime: process.uptime(),
		timestamp: new Date().toISOString()
	});
});

let server = null;
let isServerStarting = false;

function startWebServer() {
	if (isServerStarting || server) {
		log.warn("WEB SERVER", "Server already running or starting. Skipping duplicate initialization.");
		return;
	}

	isServerStarting = true;

	try {
		server = app.listen(PORT, () => {
			log.info("WEB SERVER", `Web service running on port ${PORT}`);
			isServerStarting = false;
		});

		server.on('error', (err) => {
			isServerStarting = false;
			if (err.code === 'EADDRINUSE') {
				log.err("WEB SERVER", `Port ${PORT} is already in use`);
			} else {
				log.err("WEB SERVER", `Server error: ${err.message}`);
			}
		});
	} catch (err) {
		isServerStarting = false;
		log.err("WEB SERVER", `Failed to start web server: ${err.message}`);
	}
}

let botProcess = null;
let isBotStarting = false;

function startProject() {
	if (isBotStarting || botProcess) {
		log.warn("BOT SPAWN", "Bot process already running or starting. Skipping duplicate spawn.");
		return;
	}

	isBotStarting = true;

	botProcess = spawn("node", ["Goat.js"], {
		cwd: __dirname,
		stdio: "inherit",
		shell: true
	});

	isBotStarting = false;

	botProcess.on("close", (code) => {
		botProcess = null;
		if (code === 2) {
			log.info("BOT SPAWN", "Restarting bot...");
			setTimeout(() => startProject(), 2000); // Delay to prevent restart loop
		} else if (code !== 0) {
			log.err("BOT SPAWN", `Bot exited with code ${code}`);
		}
	});

	botProcess.on("error", (err) => {
		botProcess = null;
		log.err("BOT SPAWN", `Failed to spawn bot: ${err.message}`);
	});
}

// Start both web server and bot
startWebServer();
startProject();

// Graceful shutdown
process.on('SIGTERM', () => {
	log.info("SHUTDOWN", "SIGTERM received. Shutting down gracefully...");
	if (server) {
		server.close(() => {
			log.info("SHUTDOWN", "Web server closed");
		});
	}
	if (botProcess) {
		botProcess.kill('SIGTERM');
	}
	setTimeout(() => process.exit(0), 5000);
});

process.on('SIGINT', () => {
	log.info("SHUTDOWN", "SIGINT received. Shutting down gracefully...");
	if (server) {
		server.close(() => {
			log.info("SHUTDOWN", "Web server closed");
		});
	}
	if (botProcess) {
		botProcess.kill('SIGINT');
	}
	setTimeout(() => process.exit(0), 5000);
});
