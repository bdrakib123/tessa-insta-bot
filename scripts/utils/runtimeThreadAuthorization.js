"use strict";

const DEFAULT_LOOKUP_CACHE_MS = 10000;
const DEFAULT_ACTIVE_STALE_MS = 120000;
const DEFAULT_FAILURE_RETRY_MS = 2000;
const DEFAULT_STATE_TTL_MS = 300000;
const DEFAULT_LOOKUP_TIMEOUT_MS = 15000;
const DEFAULT_MAX_STATES = 2048;
const DEFAULT_MAX_IN_FLIGHT = 128;
const LOOKUP_TIMEOUT_RESULT = Symbol("runtime-thread-lookup-timeout");

function classifyAuthorizationFailure(error) {
	const pending = Array.isArray(error) ? [...error] : [error];
	const seen = new Set();

	while (pending.length) {
		const current = pending.pop();
		if (!current || (typeof current === "object" && seen.has(current))) {
			continue;
		}
		if (typeof current === "object") {
			seen.add(current);
		}

		const status = Number(
			current?.status ||
			current?.statusCode ||
			current?.response?.status ||
			current?.response?.statusCode
		);
		const code = String(
			current?.code ||
			current?.extensions?.code ||
			""
		).toUpperCase();
		const message = String(current?.message || current || "");

		if (
			status === 401 ||
			status === 403 ||
			/AUTH|PERMISSION|FORBIDDEN|UNAUTHORIZED|NOT_LOGGED_IN/.test(code) ||
			/not authorized|unauthorized|permission denied|access denied|not logged in/i.test(message)
		) {
			return true;
		}
		if (Array.isArray(current?.errors)) {
			pending.push(...current.errors);
		}
		if (current?.cause) {
			pending.push(current.cause);
		}
	}

	return false;
}

function participantIDsFromInfo(info, expectedThreadID) {
	if (!info || typeof info !== "object" || Array.isArray(info)) {
		return { valid: false, participantIDs: [] };
	}

	if (info.error || info.errors) {
		return { valid: false, participantIDs: [], error: info.error || info.errors };
	}

	const infoThreadID = info.threadID ?? info.threadId;
	const isGroup = info.isGroup === true ||
		info.threadType === 2 ||
		info.threadType === "GROUP";
	if (
		(typeof infoThreadID !== "string" && typeof infoThreadID !== "number") ||
		String(infoThreadID) !== String(expectedThreadID) ||
		!isGroup ||
		!Array.isArray(info.participantIDs) ||
		info.participantIDs.length === 0
	) {
		return { valid: false, participantIDs: [] };
	}

	const participantIDs = new Set();
	for (const id of info.participantIDs) {
		if ((typeof id !== "string" && typeof id !== "number") || !String(id).trim()) {
			return { valid: false, participantIDs: [] };
		}
		participantIDs.add(String(id));
	}

	if (!participantIDs.size || info.recipientsLoadable === false) {
		return { valid: false, participantIDs: [] };
	}

	for (const field of ["members", "userInfo"]) {
		if (!Object.prototype.hasOwnProperty.call(info, field)) {
			continue;
		}
		const supplied = info[field];
		let suppliedIDs;
		if (Array.isArray(supplied)) {
			suppliedIDs = [];
			for (const member of supplied) {
				const id = member?.userID ?? member?.id ?? member?.uid;
				if (
					!member ||
					typeof member !== "object" ||
					(typeof id !== "string" && typeof id !== "number") ||
					!String(id).trim()
				) {
					return { valid: false, participantIDs: [] };
				}
				suppliedIDs.push(String(id));
			}
		} else if (
			field === "userInfo" &&
			supplied &&
			typeof supplied === "object" &&
			!Array.isArray(supplied)
		) {
			suppliedIDs = Object.keys(supplied);
		} else {
			return { valid: false, participantIDs: [] };
		}

		if (
			suppliedIDs.length !== participantIDs.size ||
			suppliedIDs.some(id => !participantIDs.has(id))
		) {
			return { valid: false, participantIDs: [] };
		}
	}

	return { valid: true, participantIDs: [...participantIDs] };
}

function createRuntimeThreadAuthorization(options = {}) {
	const states = new Map();
	const now = options.now || Date.now;
	const canActivate = options.canActivate || (() => false);
	const activeThreads = options.activeThreads || {
		add() {},
		remove() {}
	};
	const lookupCacheMs = options.lookupCacheMs ?? DEFAULT_LOOKUP_CACHE_MS;
	const activeStaleMs = options.activeStaleMs ?? DEFAULT_ACTIVE_STALE_MS;
	const failureRetryMs = options.failureRetryMs ?? DEFAULT_FAILURE_RETRY_MS;
	const stateTtlMs = options.stateTtlMs ?? DEFAULT_STATE_TTL_MS;
	const lookupTimeoutMs = options.lookupTimeoutMs ?? DEFAULT_LOOKUP_TIMEOUT_MS;
	const maxStates = options.maxStates ?? DEFAULT_MAX_STATES;
	const maxInFlight = options.maxInFlight ?? DEFAULT_MAX_IN_FLIGHT;
	const maxOutstanding = options.maxOutstanding ?? DEFAULT_MAX_IN_FLIGHT;
	const internalMutation = Symbol("runtime-thread-authorization");
	let inFlightCount = 0;
	let outstandingCount = 0;
	let roleVersion = readRoleVersion();

	function readRoleVersion() {
		if (typeof options.getRoleVersion !== "function") {
			return null;
		}
		return String(options.getRoleVersion());
	}

	function touch(threadID, state) {
		state.lastUsedAt = now();
		states.delete(threadID);
		states.set(threadID, state);
	}

	function cleanup() {
		const timestamp = now();
		for (const [threadID, state] of states) {
			if (state.inFlight && timestamp - state.inFlight.startedAt >= lookupTimeoutMs) {
				continue;
			}
			if (timestamp - state.lastUsedAt >= stateTtlMs && !state.inFlight) {
				states.delete(threadID);
				continue;
			}
			const cacheTtl = state.cache?.active
				? activeStaleMs + 1
				: lookupCacheMs;
			if (state.cache && timestamp - state.cache.checkedAt >= cacheTtl) {
				state.cache = null;
			}
			if (state.failure && timestamp >= state.failure.retryAt) {
				state.failure = null;
			}
		}
	}

	function makeRoom() {
		if (states.size < maxStates) {
			return true;
		}
		for (const [threadID, state] of states) {
			if (!state.inFlight) {
				states.delete(threadID);
				return true;
			}
		}
		return false;
	}

	function getState(threadID) {
		let state = states.get(threadID);
		if (state) {
			touch(threadID, state);
			return state;
		}
		if (!makeRoom()) {
			return null;
		}
		state = {
			generation: 0,
			cache: null,
			failure: null,
			inFlight: null,
			lastUsedAt: now()
		};
		states.set(threadID, state);
		return state;
	}

	function validCachedActivation(threadID, entry) {
		const stillIndexed = typeof activeThreads.has !== "function" ||
			activeThreads.has(threadID);
		return entry.active &&
			stillIndexed &&
			entry.activationIDs.some(id => canActivate(id));
	}

	function clearState(threadID, state, revoke) {
		state.generation++;
		state.cache = null;
		state.failure = null;
		state.lastUsedAt = now();
		if (revoke) {
			activeThreads.remove(threadID, internalMutation);
		}
	}

	function syncRoleVersion() {
		const nextVersion = readRoleVersion();
		if (nextVersion === roleVersion) {
			return;
		}
		roleVersion = nextVersion;
		for (const [threadID, state] of states) {
			clearState(threadID, state, false);
		}
	}

	function invalidate(threadID) {
		const state = states.get(String(threadID));
		if (state) {
			clearState(String(threadID), state, false);
		}
	}

	const unsubscribe = typeof activeThreads.subscribe === "function"
		? activeThreads.subscribe(change => {
			if (change?.source === internalMutation) {
				return;
			}
			if (change?.type === "reset") {
				for (const [threadID, state] of states) {
					clearState(threadID, state, false);
				}
				return;
			}
			if (change?.threadID != null) {
				invalidate(change.threadID);
			}
		})
		: null;

	function useCachedResult(threadID, state, source) {
		const entry = state.cache;
		if (entry?.active && !validCachedActivation(threadID, entry)) {
			clearState(threadID, state, true);
			return { active: false, verified: true, source: "role_revoked" };
		}
		return {
			active: Boolean(entry?.active),
			verified: true,
			source
		};
	}

	function useRecentActivation(threadID, state, source) {
		const entry = state.cache;
		if (
			entry?.active &&
			now() - entry.confirmedAt <= activeStaleMs &&
			validCachedActivation(threadID, entry)
		) {
			return useCachedResult(
				threadID,
				state,
				`${source}_using_recent_activation`
			);
		}
		return { active: false, verified: false, source };
	}

	function recordFailure(threadID, state, kind) {
		state.failure = { kind, retryAt: now() + failureRetryMs };
		return kind === "authorization_failure"
			? { active: false, verified: false, source: kind }
			: useRecentActivation(threadID, state, kind);
	}

	async function check(threadID, getThreadInfo) {
		const id = String(threadID || "");
		if (!id || typeof getThreadInfo !== "function") {
			return { active: false, verified: false, source: "invalid_input" };
		}

		syncRoleVersion();
		cleanup();
		const state = getState(id);
		if (!state) {
			return { active: false, verified: false, source: "state_capacity" };
		}
		const timestamp = now();
		const entry = state.cache;

		if (entry?.active && !validCachedActivation(id, entry)) {
			clearState(id, state, true);
			return { active: false, verified: true, source: "role_revoked" };
		}

		if (
			entry &&
			timestamp - entry.checkedAt < lookupCacheMs
		) {
			return useCachedResult(id, state, "cached_lookup");
		}

		if (state.inFlight) {
			if (
				state.inFlight.generation !== state.generation ||
				state.inFlight.roleVersion !== roleVersion
			) {
				return { active: false, verified: false, source: "stale_lookup" };
			}
			return state.inFlight.timedOut
				? useRecentActivation(id, state, "temporary_failure")
				: state.inFlight.promise;
		}

		if (state.failure && timestamp < state.failure.retryAt) {
			const kind = state.failure.kind;
			return kind === "authorization_failure"
				? {
					active: false,
					verified: false,
					source: "authorization_failure_cached"
				}
				: useRecentActivation(id, state, `${kind}_cached`);
		}
		if (inFlightCount >= maxInFlight || outstandingCount >= maxOutstanding) {
			return useRecentActivation(id, state, "lookup_capacity");
		}

		const generation = state.generation;
		const capturedRoleVersion = roleVersion;
		const request = {
			generation,
			roleVersion: capturedRoleVersion,
			startedAt: timestamp,
			promise: null
		};
		inFlightCount++;
		outstandingCount++;

		let callerSlotReleased = false;
		let requestReleased = false;
		let timeoutID;
		function releaseCallerSlot() {
			if (callerSlotReleased) {
				return;
			}
			callerSlotReleased = true;
			inFlightCount = Math.max(0, inFlightCount - 1);
		}
		function releaseRequest() {
			if (request.settled && !requestReleased) {
				requestReleased = true;
				outstandingCount = Math.max(0, outstandingCount - 1);
			}
			if (
				request.settled &&
				request.processed &&
				state.inFlight === request
			) {
				state.inFlight = null;
			}
		}

		const timeout = new Promise(resolve => {
			timeoutID = setTimeout(
				() => resolve(LOOKUP_TIMEOUT_RESULT),
				lookupTimeoutMs
			);
		});
		const lookup = Promise.resolve().then(() => getThreadInfo(id));
		const result = Promise.race([
			lookup,
			timeout
		])
			.then(response => {
				if (response === LOOKUP_TIMEOUT_RESULT) {
					request.timedOut = true;
					return recordFailure(id, state, "temporary_failure");
				}

				if (
					states.get(id) !== state ||
					state.generation !== generation ||
					readRoleVersion() !== capturedRoleVersion ||
					state.inFlight !== request ||
					request.timedOut
				) {
					syncRoleVersion();
					return { active: false, verified: false, source: "stale_lookup" };
				}

				const parsed = participantIDsFromInfo(response, id);
				if (!parsed.valid) {
					const kind = parsed.error &&
						classifyAuthorizationFailure(parsed.error)
						? "authorization_failure"
						: "malformed_response";
					return recordFailure(id, state, kind);
				}

				const activationIDs = parsed.participantIDs.filter(canActivate);
				const active = activationIDs.length > 0;
				const checkedAt = now();
				state.cache = {
					status: "success",
					active,
					activationIDs,
					checkedAt,
					confirmedAt: checkedAt
				};
				state.failure = null;
				if (active) {
					activeThreads.add(id, internalMutation);
				} else {
					activeThreads.remove(id, internalMutation);
				}
				return { active, verified: true, source: "successful_lookup" };
			})
			.catch(error => {
				if (
					states.get(id) !== state ||
					state.generation !== generation ||
					state.inFlight !== request ||
					request.timedOut
				) {
					return { active: false, verified: false, source: "stale_lookup" };
				}
				const kind = classifyAuthorizationFailure(error)
					? "authorization_failure"
					: "temporary_failure";
				return recordFailure(id, state, kind);
			})
			.finally(() => {
				clearTimeout(timeoutID);
				releaseCallerSlot();
				request.processed = true;
				releaseRequest();
			});
		request.promise = result;
		state.inFlight = request;
		touch(id, state);

		lookup.then(
			() => {
				request.settled = true;
				releaseRequest();
			},
			() => {
				request.settled = true;
				releaseRequest();
			}
		);
		return result;
	}

	return {
		check,
		invalidate,
		dispose() {
			if (typeof unsubscribe === "function") {
				unsubscribe();
			}
			states.clear();
		}
	};
}

module.exports = {
	classifyAuthorizationFailure,
	participantIDsFromInfo,
	createRuntimeThreadAuthorization
};
