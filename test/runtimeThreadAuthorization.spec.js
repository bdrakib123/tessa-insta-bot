"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
	createRuntimeThreadAuthorization,
	participantIDsFromInfo
} = require("../scripts/utils/runtimeThreadAuthorization.js");

function createHarness(options = {}) {
	let timestamp = 1000;
	let roleVersion = "initial";
	const allowedActivationIDs = new Set(["admin-1"]);
	const active = new Set();
	const listeners = new Set();
	const activeThreads = {
		add(id, source) {
			const threadID = String(id);
			const changed = !active.has(threadID);
			active.add(threadID);
			if (changed) {
				for (const listener of listeners) {
					listener({ threadID, active: true, source });
				}
			}
			return changed;
		},
		remove(id, source) {
			const threadID = String(id);
			const changed = active.delete(threadID);
			for (const listener of listeners) {
				listener({ threadID, active: false, source });
			}
			return changed;
		},
		has: id => active.has(String(id)),
		subscribe(listener) {
			listeners.add(listener);
			return () => listeners.delete(listener);
		}
	};
	const rawAuth = createRuntimeThreadAuthorization({
		now: () => timestamp,
		canActivate: id => allowedActivationIDs.has(String(id)),
		getRoleVersion: () => roleVersion,
		activeThreads,
		lookupCacheMs: 100,
		activeStaleMs: 500,
		failureRetryMs: 25,
		stateTtlMs: 1000,
		...options
	});
	const auth = {
		...rawAuth,
		check(threadID, lookup) {
			return rawAuth.check(threadID, async id => {
				const response = await lookup(id);
				if (
					response &&
					typeof response === "object" &&
					Array.isArray(response.participantIDs) &&
					response.participantIDs.length > 0
				) {
					return { threadID: id, isGroup: true, ...response };
				}
				return response;
			});
		}
	};

	return {
		auth,
		active,
		activeThreads,
		allowedActivationIDs,
		advance: ms => { timestamp += ms; },
		setRoleVersion: value => { roleVersion = value; }
	};
}

test("successful lookup activates a thread containing an activation-role member", async () => {
	const { auth, active } = createHarness();
	const result = await auth.check("thread-a", async () => ({
		participantIDs: ["admin-1", "member-1"],
		userInfo: [{ id: "admin-1" }, { id: "member-1" }]
	}));

	assert.deepEqual(result, {
		active: true,
		verified: true,
		source: "successful_lookup"
	});
	assert.equal(active.has("thread-a"), true);
});

test("temporary lookup failure preserves a recently confirmed active thread", async () => {
	const { auth, active, advance } = createHarness();
	await auth.check("thread-a", async () => ({
		participantIDs: ["admin-1"]
	}));
	advance(101);

	const result = await auth.check("thread-a", async () => {
		throw new Error("temporary network timeout");
	});

	assert.deepEqual(result, {
		active: true,
		verified: true,
		source: "temporary_failure_using_recent_activation"
	});
	assert.equal(active.has("thread-a"), true);
});

test("repeated events do not indefinitely extend the lookup failure cooldown", async () => {
	const { auth, advance } = createHarness();
	let lookups = 0;
	const activeLookup = async () => {
		lookups++;
		return { participantIDs: ["admin-1"] };
	};
	await auth.check("thread-a", activeLookup);
	advance(101);

	await auth.check("thread-a", async () => {
		lookups++;
		throw new Error("temporary network timeout");
	});
	advance(20);
	await auth.check("thread-a", activeLookup);
	advance(6);
	await auth.check("thread-a", activeLookup);

	assert.equal(lookups, 3);
});

test("stale authorization expires without marking the thread inactive", async () => {
	const { auth, active, advance } = createHarness();
	await auth.check("thread-a", async () => ({
		participantIDs: ["admin-1"]
	}));
	advance(501);

	const result = await auth.check("thread-a", async () => {
		throw new Error("temporary network timeout");
	});

	assert.deepEqual(result, {
		active: false,
		verified: false,
		source: "temporary_failure"
	});
	assert.equal(active.has("thread-a"), true);
});

test("successful complete lookup confirms an inactive thread and revokes active state", async () => {
	const { auth, active, advance } = createHarness();
	await auth.check("thread-a", async () => ({
		participantIDs: ["admin-1"]
	}));
	advance(101);

	const result = await auth.check("thread-a", async () => ({
		participantIDs: ["member-1"]
	}));

	assert.deepEqual(result, {
		active: false,
		verified: true,
		source: "successful_lookup"
	});
	assert.equal(active.has("thread-a"), false);
});

test("successful lookup identifies an inactive thread without prior cache state", async () => {
	const { auth, active } = createHarness();
	const result = await auth.check("thread-b", async () => ({
		participantIDs: ["member-1"]
	}));

	assert.deepEqual(result, {
		active: false,
		verified: true,
		source: "successful_lookup"
	});
	assert.equal(active.has("thread-b"), false);
});

test("empty participant lists and incomplete responses remain unknown", async () => {
	const { auth, active } = createHarness();
	for (const [index, response] of [
		{ participantIDs: [] },
		{ participantIDs: ["member-1"], userInfo: [] },
		{ participantIDs: ["member-1"], recipientsLoadable: false },
		{ threadName: "Incomplete group response" }
	].entries()) {
		const result = await auth.check(`thread-${index}`, async () => response);
		assert.equal(result.active, false);
		assert.equal(result.verified, false);
		assert.equal(result.source, "malformed_response");
	}
	assert.equal(active.size, 0);
});

test("participant parser rejects mismatched IDs, non-groups and incomplete lists", () => {
	assert.equal(participantIDsFromInfo({
		threadID: "different-thread",
		isGroup: true,
		participantIDs: ["admin-1"]
	}, "thread-a").valid, false);
	assert.equal(participantIDsFromInfo({
		threadID: "thread-a",
		isGroup: false,
		participantIDs: ["admin-1"]
	}, "thread-a").valid, false);
	assert.equal(participantIDsFromInfo({
		threadID: "thread-a",
		isGroup: true,
		participantIDs: ["admin-1"],
		userInfo: []
	}, "thread-a").valid, false);
});

test("malformed lookup preserves a recently confirmed active thread", async () => {
	const { auth, active, advance } = createHarness();
	await auth.check("thread-a", async () => ({
		participantIDs: ["admin-1"]
	}));
	advance(101);

	const result = await auth.check("thread-a", async () => ({
		threadName: "Incomplete group response"
	}));

	assert.deepEqual(result, {
		active: true,
		verified: true,
		source: "malformed_response_using_recent_activation"
	});
	assert.equal(active.has("thread-a"), true);
});

test("role changes invalidate cached and in-flight authorization", async () => {
	const { auth, active, allowedActivationIDs, setRoleVersion } = createHarness();
	await auth.check("thread-a", async () => ({
		participantIDs: ["admin-1"]
	}));
	allowedActivationIDs.delete("admin-1");
	setRoleVersion("revoked");

	const result = await auth.check("thread-a", async () => {
		throw new Error("should not reuse the previous authorization");
	});

	assert.equal(result.active, false);
	assert.equal(result.verified, false);
	assert.equal(active.has("thread-a"), true);
});

test("a stale in-flight lookup cannot restore state after explicit revocation", async () => {
	const { auth, active, activeThreads, advance } = createHarness();
	await auth.check("thread-a", async () => ({
		participantIDs: ["admin-1"]
	}));
	advance(101);

	let finishLookup;
	const pending = auth.check("thread-a", () => new Promise(resolve => {
		finishLookup = resolve;
	}));
	await Promise.resolve();
	activeThreads.remove("thread-a");
	finishLookup({ participantIDs: ["admin-1"] });

	assert.deepEqual(await pending, {
		active: false,
		verified: false,
		source: "stale_lookup"
	});
	assert.equal(active.has("thread-a"), false);
});

test("a stale in-flight lookup cannot restore state after a role change", async () => {
	const {
		auth,
		active,
		allowedActivationIDs,
		setRoleVersion,
		advance
	} = createHarness();
	await auth.check("thread-a", async () => ({
		participantIDs: ["admin-1"]
	}));
	advance(101);

	let finishLookup;
	const pending = auth.check("thread-a", () => new Promise(resolve => {
		finishLookup = resolve;
	}));
	await Promise.resolve();
	allowedActivationIDs.delete("admin-1");
	setRoleVersion("revoked");
	finishLookup({ participantIDs: ["admin-1"] });

	assert.deepEqual(await pending, {
		active: false,
		verified: false,
		source: "stale_lookup"
	});
	assert.equal(active.has("thread-a"), true);
});

test("explicit active-thread removal immediately invalidates cached authorization", async () => {
	const { auth, active, activeThreads } = createHarness();
	await auth.check("thread-a", async () => ({
		participantIDs: ["admin-1"]
	}));
	activeThreads.remove("thread-a");

	const result = await auth.check("thread-a", async () => ({
		participantIDs: ["member-1"]
	}));

	assert.equal(result.active, false);
	assert.equal(result.source, "successful_lookup");
	assert.equal(active.has("thread-a"), false);
});

test("unrelated threads retain independent healthy authorization state", async () => {
	const { auth, active } = createHarness();
	const [activeResult, inactiveResult] = await Promise.all([
		auth.check("thread-a", async () => ({
			participantIDs: ["admin-1"]
		})),
		auth.check("thread-b", async () => ({
			participantIDs: ["member-1"]
		}))
	]);

	assert.equal(activeResult.active, true);
	assert.equal(inactiveResult.active, false);
	assert.equal(active.has("thread-a"), true);
	assert.equal(active.has("thread-b"), false);
});

test("concurrent events for one thread share a single lookup", async () => {
	const { auth } = createHarness();
	let lookupCount = 0;
	let finishLookup;
	const lookup = () => {
		lookupCount++;
		return new Promise(resolve => {
			finishLookup = resolve;
		});
	};

	const first = auth.check("thread-a", lookup);
	const second = auth.check("thread-a", lookup);
	await Promise.resolve();
	assert.equal(lookupCount, 1);
	finishLookup({ participantIDs: ["admin-1"] });

	const results = await Promise.all([first, second]);
	assert.deepEqual(results.map(result => result.active), [true, true]);
});

test("authorization failure fails closed without marking a group inactive", async () => {
	const { auth, active, advance } = createHarness();
	await auth.check("thread-a", async () => ({
		participantIDs: ["admin-1"]
	}));
	advance(101);

	const result = await auth.check("thread-a", async () => {
		const error = new Error("Forbidden");
		error.status = 403;
		throw error;
	});

	assert.deepEqual(result, {
		active: false,
		verified: false,
		source: "authorization_failure"
	});
	assert.equal(active.has("thread-a"), true);
});

test("authorization errors in an API response are classified separately", async () => {
	const { auth, active } = createHarness();
	const result = await auth.check("thread-a", async () => ({
		errors: [{ message: "Not authorized to view this thread" }]
	}));

	assert.deepEqual(result, {
		active: false,
		verified: false,
		source: "authorization_failure"
	});
	assert.equal(active.has("thread-a"), false);
});

test("authorization state is bounded and evicted entries are rechecked", async () => {
	const { auth } = createHarness({ maxStates: 2 });
	let lookups = 0;
	const lookup = async () => {
		lookups++;
		return { participantIDs: ["member-1"] };
	};

	await auth.check("thread-a", lookup);
	await auth.check("thread-b", lookup);
	await auth.check("thread-c", lookup);
	await auth.check("thread-a", lookup);

	assert.equal(lookups, 4);
});

test("in-flight lookups are capped across unrelated threads", async () => {
	const { auth } = createHarness({ maxInFlight: 1 });
	let finishLookup;
	const pending = auth.check("thread-a", () => new Promise(resolve => {
		finishLookup = resolve;
	}));
	await Promise.resolve();

	const capped = await auth.check("thread-b", async () => ({
		participantIDs: ["admin-1"]
	}));
	assert.deepEqual(capped, {
		active: false,
		verified: false,
		source: "lookup_capacity"
	});

	finishLookup({ participantIDs: ["admin-1"] });
	assert.equal((await pending).active, true);
});

test("timeout releases caller capacity without duplicating a stuck thread lookup", async () => {
	const { auth, active } = createHarness({
		lookupTimeoutMs: 10,
		maxInFlight: 1,
		maxOutstanding: 2
	});
	let finishLookup;
	let threadALookups = 0;
	const first = await auth.check("thread-a", () => {
		threadALookups++;
		return new Promise(resolve => {
			finishLookup = resolve;
		});
	});

	assert.equal(first.active, false);
	assert.equal(first.verified, false);
	assert.equal(first.source, "temporary_failure");

	const repeat = await auth.check("thread-a", async () => {
		threadALookups++;
		return { participantIDs: ["admin-1"] };
	});
	assert.equal(repeat.active, false);
	assert.equal(threadALookups, 1);

	const other = await auth.check("thread-b", async () => ({
		participantIDs: ["admin-1"]
	}));
	assert.equal(other.active, true);

	finishLookup({ participantIDs: ["admin-1"] });
	await new Promise(resolve => setImmediate(resolve));
	assert.equal(active.has("thread-a"), false);
});

test("late response after timeout and explicit revocation cannot restore authorization", async () => {
	const { auth, active, activeThreads } = createHarness({
		lookupTimeoutMs: 10,
		maxInFlight: 1,
		maxOutstanding: 2
	});
	let finishLookup;
	const timedOut = await auth.check("thread-a", () => new Promise(resolve => {
		finishLookup = resolve;
	}));
	assert.deepEqual(timedOut, {
		active: false,
		verified: false,
		source: "temporary_failure"
	});

	activeThreads.remove("thread-a");
	finishLookup({ participantIDs: ["admin-1"] });
	await new Promise(resolve => setImmediate(resolve));

	assert.equal(active.has("thread-a"), false);
	assert.deepEqual(await auth.check("thread-a", async () => ({
		participantIDs: ["member-1"]
	})), {
		active: false,
		verified: true,
		source: "successful_lookup"
	});
});

test("rejected lookups release both caller and outstanding capacity", async () => {
	const { auth } = createHarness({
		maxInFlight: 1,
		maxOutstanding: 1
	});
	const rejected = await auth.check("thread-a", async () => {
		throw new Error("temporary network failure");
	});
	assert.equal(rejected.source, "temporary_failure");

	const healthy = await auth.check("thread-b", async () => ({
		participantIDs: ["admin-1"]
	}));
	assert.equal(healthy.active, true);
});

test("timed-out calls stay bounded until the underlying request settles", async () => {
	const { auth, active, advance } = createHarness({
		lookupTimeoutMs: 10,
		maxInFlight: 1,
		maxOutstanding: 1
	});
	await auth.check("thread-a", async () => ({
		participantIDs: ["admin-1"]
	}));
	advance(101);

	let finishLookup;
	let lookups = 0;
	const result = await auth.check("thread-a", () => {
		lookups++;
		return new Promise(resolve => {
			finishLookup = resolve;
		});
	});
	assert.equal(result.active, true);
	assert.equal(result.verified, true);
	assert.equal(result.source, "temporary_failure_using_recent_activation");
	assert.equal(active.has("thread-a"), true);

	assert.equal((await auth.check("thread-a", async () => {
		lookups++;
		return { participantIDs: ["admin-1"] };
	})).active, true);
	assert.equal(lookups, 1);
	assert.deepEqual(await auth.check("thread-b", async () => ({
		participantIDs: ["admin-1"]
	})), {
		active: false,
		verified: false,
		source: "lookup_capacity"
	});

	advance(501);
	assert.deepEqual(await auth.check("thread-a", async () => ({
		participantIDs: ["admin-1"]
	})), {
		active: false,
		verified: false,
		source: "temporary_failure"
	});
	assert.equal(active.has("thread-a"), true);

	finishLookup({ participantIDs: ["admin-1"] });
	await new Promise(resolve => setImmediate(resolve));
	advance(30);
	const refreshed = await auth.check("thread-a", async () => {
		lookups++;
		return { participantIDs: ["admin-1"] };
	});
	assert.equal(refreshed.active, true, JSON.stringify(refreshed));
	assert.equal(lookups, 2);
});
