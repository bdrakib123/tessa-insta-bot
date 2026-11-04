"use strict";

const crypto = require("node:crypto");

const SAFE_STAGES = new Set([
	"mqtt_connected",
	"mqtt_packet_received",
	"mqtt_connection_event",
	"mqtt_subscribe_requested",
	"mqtt_subscribe_ack",
	"thread_auth_check_started",
	"thread_auth_check_completed",
	"thread_auth_check_failed",
	"event_filtered",
	"duplicate_message_seen",
	"handler_invoked",
	"event_processing_failed",
	"event_parsed",
	"thread_id_extracted",
	"event_dropped",
	"listener_callback_invoked",
	"event_processed"
]);
const SAFE_EVENT_TYPES = new Set([
	"message",
	"message_reply",
	"message_unsend",
	"message_reaction",
	"message_reaction_remove",
	"event",
	"typ",
	"read_receipt",
	"presence",
	"thread_event"
]);
const SAFE_REASONS = new Set([
	"thread_authorization_unavailable",
	"unauthorized_self_echo",
	"unauthorized_non_command",
	"unauthorized_notice_cooldown",
	"unauthorized_group",
	"globally_banned_sender",
	"bot_globally_banned",
	"listener_callback_unregistered",
	"anti_inbox",
	"no_handler"
]);
const SAFE_SOURCES = new Set([
	"not_checked",
	"successful_lookup",
	"cached_lookup",
	"role_revoked",
	"temporary_failure",
	"malformed_response",
	"authorization_failure",
	"authorization_failure_cached",
	"temporary_failure_cached",
	"malformed_response_cached",
	"temporary_failure_using_recent_activation",
	"malformed_response_using_recent_activation",
	"lookup_capacity",
	"state_capacity",
	"stale_lookup",
	"invalid_input",
	"lookup_error"
]);

function getThreadID(value) {
	if (value === undefined || value === null || value === "") {
		return null;
	}

	return String(value);
}

function summarizeMqttPacket(topic, payload) {
	let packet;

	try {
		const text = Buffer.isBuffer(payload) ? payload.toString() : String(payload);
		packet = JSON.parse(text);
	} catch {
		return {
			topic: String(topic),
			parsed: false,
			deltaCount: 0,
			deltaClasses: [],
			deltaEvents: [],
			threadIDs: []
		};
	}

	const deltas = topic === "/t_ms" && Array.isArray(packet?.deltas)
		? packet.deltas
		: [];
	const deltaCount = deltas.length;
	const deltaEvents = deltas.slice(0, 32).map(delta => {
		const threadKey =
			delta?.threadKey ||
			delta?.messageMetadata?.threadKey ||
			delta?.deltaMessageReaction?.threadKey ||
			delta?.deltaRecallMessageData?.threadKey;
		return {
			class: delta?.class ? String(delta.class) : null,
			threadID: getThreadID(
				threadKey?.threadFbId ||
				threadKey?.otherUserFbId ||
				delta?.thread_fbid ||
				delta?.thread
			)
		};
	});
	const deltaClasses = [...new Set(
		deltaEvents.map(delta => delta.class).filter(Boolean)
	)];
	const threadIDs = [...new Set(
		deltaEvents.map(delta => delta.threadID).filter(Boolean)
	)];

	const packetThreadID = getThreadID(
		packet?.thread_fbid || packet?.thread || packet?.threadID
	);
	if (packetThreadID && !threadIDs.includes(packetThreadID)) {
		threadIDs.push(packetThreadID);
	}

	return {
		topic: String(topic),
		parsed: true,
		deltaCount,
		deltaClasses,
		deltaEvents,
		threadIDs
	};
}

function createMqttDiagnosticLogger(options = {}) {
	const write = options.write || (line => console.log(line));
	const now = options.now || Date.now;
	const secret = options.secret || crypto.randomBytes(32);
	const buckets = new Map();
	const maxBuckets = options.maxBuckets ?? 64;

	function hashThreadID(value) {
		if (value === undefined || value === null || value === "") {
			return null;
		}
		return crypto
			.createHmac("sha256", secret)
			.update(String(value))
			.digest("hex")
			.slice(0, 12);
	}

	function safeTopic(value) {
		return value === "/t_ms" ? "/t_ms" : "other";
	}

	function safeEventType(value) {
		return SAFE_EVENT_TYPES.has(value) ? value : "other";
	}

	function safeClass(value) {
		if (typeof value !== "string") {
			return "other";
		}
		if (/reaction/i.test(value)) {
			return "reaction";
		}
		if (/recall|delete/i.test(value)) {
			return "recall";
		}
		if (/thread/i.test(value)) {
			return "thread";
		}
		if (/message/i.test(value)) {
			return "message";
		}
		return "other";
	}

	function safeErrorKind(error) {
		if (!error) {
			return null;
		}
		const status = Number(
			error?.status ||
			error?.statusCode ||
			error?.response?.status ||
			error?.response?.statusCode
		);
		const code = String(error?.code || "").toUpperCase();
		const message = String(error?.message || error || "");
		if (
			status === 401 ||
			status === 403 ||
			/AUTH|FORBIDDEN|PERMISSION/.test(code) ||
			/not authorized|unauthorized|permission denied/i.test(message)
		) {
			return "authorization";
		}
		if (/TIMEOUT|ETIMEDOUT/.test(code) || /timed out|timeout/i.test(message)) {
			return "timeout";
		}
		if (/ECONN|NETWORK|SOCKET|ENOTFOUND/.test(code) || /network|socket/i.test(message)) {
			return "network";
		}
		return "other";
	}

	function safeNumber(value, maximum = 1000000) {
		const number = Number(value);
		return Number.isFinite(number)
			? Math.max(0, Math.min(maximum, Math.floor(number)))
			: null;
	}

	function sanitize(stage, details) {
		const output = {
			stage: SAFE_STAGES.has(stage) ? stage : "other",
			pid: process.pid,
			observedAt: new Date(now()).toISOString()
		};
		const addBool = key => {
			if (typeof details[key] === "boolean") {
				output[key] = details[key];
			}
		};

		addBool("connected");
		addBool("parsed");
		addBool("active");
		addBool("verified");

		if (details.event !== undefined) {
			output.event = ["connect", "message", "error", "close", "disconnect"]
				.includes(details.event)
				? details.event
				: "other";
		}
		if (details.topic !== undefined) {
			output.topic = safeTopic(details.topic);
		}
		if (Array.isArray(details.topics)) {
			output.topics = details.topics.slice(0, 12).map(safeTopic);
		}
		if (Array.isArray(details.granted)) {
			output.granted = details.granted.slice(0, 12).map(item => ({
				topic: safeTopic(item?.topic),
				qos: safeNumber(item?.qos, 2)
			}));
		}
		if (details.type !== undefined) {
			output.type = safeEventType(details.type);
		}
		if (details.reason !== undefined) {
			output.reason = SAFE_REASONS.has(details.reason) ? details.reason : "other";
		}
		if (details.source !== undefined) {
			output.source = SAFE_SOURCES.has(details.source) ? details.source : "other";
		}
		if (details.error !== undefined || details.errorKind !== undefined) {
			output.errorKind = safeErrorKind(details.errorKind ?? details.error);
		}
		if (details.threadID !== undefined) {
			output.thread = hashThreadID(details.threadID);
		}
		if (Array.isArray(details.threadIDs)) {
			output.threads = [...new Set(
				details.threadIDs.slice(0, 32).map(hashThreadID).filter(Boolean)
			)];
		}
		if (Array.isArray(details.deltaClasses)) {
			output.deltaClasses = [...new Set(
				details.deltaClasses.slice(0, 32).map(safeClass)
			)];
		}
		if (Array.isArray(details.deltaEvents)) {
			output.deltaEvents = details.deltaEvents.slice(0, 32).map(item => ({
				class: safeClass(item?.class),
				thread: hashThreadID(item?.threadID)
			}));
		}
		for (const key of ["deltaCount", "timestamp", "removedListenerCallbacks"]) {
			if (details[key] !== undefined) {
				const value = safeNumber(details[key], key === "timestamp" ? 1e15 : 1000000);
				if (value !== null) {
					output[key] = value;
				}
			}
		}
		return output;
	}

	function log(stage, details = {}) {
		const stageKey = SAFE_STAGES.has(stage) ? stage : "other";
		const timestamp = now();

		const packetStage = stageKey === "mqtt_packet_received";
		const intervalMs = packetStage ? 10000 : 60000;
		const limit = packetStage ? 3 : 60;
		let bucket = buckets.get(stageKey);
		if (!bucket || timestamp - bucket.startedAt >= bucket.intervalMs) {
			const suppressed = bucket?.suppressed || 0;
			bucket = {
				startedAt: timestamp,
				intervalMs,
				count: 0,
				suppressed
			};
			buckets.delete(stageKey);
			buckets.set(stageKey, bucket);
			if (buckets.size > maxBuckets) {
				buckets.delete(buckets.keys().next().value);
			}
		}

		if (bucket.count >= limit) {
			bucket.suppressed++;
			return false;
		}

		bucket.count++;
		const safeDetails = sanitize(stage, details);
		if (bucket.suppressed) {
			safeDetails.suppressedSinceWindow = bucket.suppressed;
			bucket.suppressed = 0;
		}
		write(`[DIAG-MQTT] ${JSON.stringify(safeDetails)}`);
		return true;
	}

	return { log, hashThreadID };
}

const defaultLogger = createMqttDiagnosticLogger();

function logMqttDiagnostic(stage, details = {}) {
	return defaultLogger.log(stage, details);
}

module.exports = {
	createMqttDiagnosticLogger,
	logMqttDiagnostic,
	summarizeMqttPacket
};
