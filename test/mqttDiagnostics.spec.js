"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
	createMqttDiagnosticLogger,
	summarizeMqttPacket
} = require("../utils/mqttDiagnostics.js");

test("summarizes shared MQTT delta packets without message bodies", () => {
	const summary = summarizeMqttPacket("/t_ms", Buffer.from(JSON.stringify({
		deltas: [
			{
				class: "NewMessage",
				messageMetadata: {
					threadKey: { threadFbId: "THREAD_SECRET_1001" }
				},
				body: "must not appear in diagnostics"
			},
			{
				class: "DeltaMessageReaction",
				threadKey: { otherUserFbId: "THREAD_SECRET_1002" }
			},
			{
				class: "ThreadName",
				threadKey: { threadFbId: "THREAD_SECRET_1001" }
			}
		]
	})));

	assert.equal(summary.parsed, true);
	assert.equal(summary.deltaCount, 3);
	assert.deepEqual(summary.deltaClasses, [
		"NewMessage",
		"DeltaMessageReaction",
		"ThreadName"
	]);
	assert.equal(summary.deltaEvents[0].threadID, "THREAD_SECRET_1001");
	assert.equal(JSON.stringify(summary).includes("must not appear"), false);
});

test("handles malformed packets without throwing or exposing their contents", () => {
	assert.deepEqual(
		summarizeMqttPacket("/t_ms", Buffer.from("private payload")),
		{
			topic: "/t_ms",
			parsed: false,
			deltaCount: 0,
			deltaClasses: [],
			deltaEvents: [],
			threadIDs: []
		}
	);
});

test("packet summaries cap per-packet event detail", () => {
	const summary = summarizeMqttPacket("/t_ms", JSON.stringify({
		deltas: Array.from({ length: 100 }, (_, index) => ({
			class: "NewMessage",
			threadKey: { threadFbId: `THREAD_SECRET_${index}` }
		}))
	}));

	assert.equal(summary.deltaCount, 100);
	assert.equal(summary.deltaEvents.length, 32);
	assert.equal(summary.threadIDs.length, 32);
});

test("diagnostic output redacts identifiers and arbitrary sensitive payloads", () => {
	const lines = [];
	const logger = createMqttDiagnosticLogger({
		write: line => lines.push(line),
		secret: Buffer.from("diagnostic-test-secret")
	});

	logger.log("thread_auth_check_failed", {
		threadID: "THREAD_SECRET_1001",
		senderID: "USER_SECRET_42",
		body: "MESSAGE_SECRET",
		cookie: "COOKIE_SECRET",
		accessToken: "TOKEN_SECRET",
		error: new Error("THREAD_SECRET_1001 USER_SECRET_42")
	});

	const output = lines.join("\n");
	for (const secret of [
		"THREAD_SECRET_1001",
		"USER_SECRET_42",
		"MESSAGE_SECRET",
		"COOKIE_SECRET",
		"TOKEN_SECRET"
	]) {
		assert.equal(output.includes(secret), false);
	}
	const record = JSON.parse(lines[0].replace("[DIAG-MQTT] ", ""));
	assert.equal(record.stage, "thread_auth_check_failed");
	assert.match(record.thread, /^[a-f0-9]{12}$/);
	assert.equal(record.errorKind, "other");
});

test("MQTT packet diagnostics are sampled and report suppressed packet counts", () => {
	let timestamp = 1000;
	const lines = [];
	const logger = createMqttDiagnosticLogger({
		write: line => lines.push(line),
		now: () => timestamp,
		secret: Buffer.from("diagnostic-test-secret")
	});
	const packet = summarizeMqttPacket("/t_ms", JSON.stringify({
		deltas: [{
			class: "NewMessage",
			threadKey: { threadFbId: "THREAD_SECRET_1001" }
		}]
	}));

	assert.equal(logger.log("mqtt_packet_received", packet), true);
	assert.equal(logger.log("mqtt_packet_received", packet), true);
	assert.equal(logger.log("mqtt_packet_received", packet), true);
	assert.equal(logger.log("mqtt_packet_received", packet), false);
	assert.equal(lines.length, 3);

	timestamp += 10000;
	assert.equal(logger.log("mqtt_packet_received", packet), true);
	const record = JSON.parse(lines[3].replace("[DIAG-MQTT] ", ""));
	assert.equal(record.suppressedSinceWindow, 1);
	assert.equal(lines[3].includes("THREAD_SECRET_1001"), false);
});
