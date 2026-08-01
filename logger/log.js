const { colors } = require('../func/colors.js');
const moment = require("moment-timezone");
const characters = '';
const getCurrentTime = () => colors.gray(moment().tz("Asia/Ho_Chi_Minh").format("HH:mm:ss DD/MM/YYYY"));

function maskSensitive(value) {
	try {
		if (!value) return value;
		if (typeof value === 'string') {
			// mask token-like strings (common Facebook token prefix, long cookie strings)
			if (value.startsWith('EAAAA') && value.length > 20)
				return value.slice(0, 6) + '...[REDACTED]';
			if (/^(?:[A-Za-z0-9_\-]{20,})$/.test(value))
				return value.slice(0, 6) + '...[REDACTED]';
			if (value.includes('c_user') || value.includes('xs=') || value.includes('fb_dtsg'))
				return '[COOKIE/APPSTATE REDACTED]';
			return value;
		}
		if (typeof value === 'object') {
			// shallow copy and mask likely sensitive keys
			const clone = Array.isArray(value) ? [] : {};
			for (const k of Object.keys(value)) {
				if (/pass(word)?|token|cookie|appState|access|secret|refresh/i.test(k))
					clone[k] = '[REDACTED]';
				else
					clone[k] = value[k];
			}
			return clone;
		}
		return value;
	}
	catch (e) { return value; }
}

function logError(prefix, message) {
	if (message === undefined) {
		message = prefix;
		prefix = "ERROR";
	}
	console.log(`${getCurrentTime()} ${colors.redBright(`${characters} ${prefix}:`)}`, maskSensitive(message));
	const error = Object.values(arguments).slice(2);
	for (let err of error) {
		if (typeof err == "object" && !err.stack)
			err = JSON.stringify(maskSensitive(err), null, 2);
		console.log(`${getCurrentTime()} ${colors.redBright(`${characters} ${prefix}:`)}`, err);
	}
}

module.exports = {
	err: logError,
	error: logError,
	warn: function (prefix, message) {
		if (message === undefined) {
			message = prefix;
			prefix = "WARN";
		}
		console.log(`${getCurrentTime()} ${colors.yellowBright(`${characters} ${prefix}:`)}`, maskSensitive(message));
	},
	info: function (prefix, message) {
		if (message === undefined) {
			message = prefix;
			prefix = "INFO";
		}
		console.log(`${getCurrentTime()} ${colors.greenBright(`${characters} ${prefix}:`)}`, maskSensitive(message));
	},
	success: function (prefix, message) {
		if (message === undefined) {
			message = prefix;
			prefix = "SUCCES";
		}
		console.log(`${getCurrentTime()} ${colors.cyanBright(`${characters} ${prefix}:`)}`, maskSensitive(message));
	},
	master: function (prefix, message) {
		if (message === undefined) {
			message = prefix;
			prefix = "MASTER";
		}
		console.log(`${getCurrentTime()} ${colors.hex("#eb6734", `${characters} ${prefix}:`)}`, maskSensitive(message));
	},
	dev: (...args) => {
		if (["development", "production"].includes(process.env.NODE_ENV) == false)
			return;
		try {
			throw new Error();
		}
		catch (err) {
			const at = err.stack.split('\n')[2];
			let position = at.slice(at.indexOf(process.cwd()) + process.cwd().length + 1);
			position.endsWith(')') ? position = position.slice(0, -1) : null;
			console.log(`\x1b[36m${position} =>\x1b[0m`, ...args.map(a => maskSensitive(a)));
		}
	}
};
