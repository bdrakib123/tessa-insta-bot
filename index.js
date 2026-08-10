/**
 * @author NTKhang
 * ! The source code is written by NTKhang, please don't change the author's name everywhere. Thank you for using
 * ! Official source code: https://github.com/ntkhang03/Goat-Bot-V2
 * ! If you do not download the source code from the above address, you are using an unknown version and at risk of having your account hacked
 */
process.env.NODE_ENV = "production";
process.env.EXPRESS_NO_WARNINGS = "true";

process.env.NODE_ENV = "production";
process.env.EXPRESS_NO_WARNINGS = "true";

const { spawn } = require("child_process");
const log = require("./logger/log.js");
const express = require("express");
const app = express();

app.get("/", (req, res) => {
	res.status(200).send("Rakib Goat Bot Running");
});

// Render MUST detect a running web server
app.listen(process.env.PORT || 3000, () => {
	console.log("Web service running on port:", process.env.PORT || 3000);
});

function startProject() {
	const child = spawn("node", ["Goat.js"], {
		cwd: __dirname,
		stdio: ["inherit", "inherit", "inherit", "ipc"],
		shell: false // FIXED (better)
	});

	child.on("close", (code) => {
		if (code == 2) {
			log.info("Restarting Project...");
			startProject();
		}
	});
}

startProject();
