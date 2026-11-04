const createFuncMessage = global.utils.message;
const handlerCheckDB = require("./handlerCheckData.js");
const adultOutgoing = require("./adultOutgoing.js");
const handlerCache = new WeakMap();
const { logMqttDiagnostic } = require("../../utils/mqttDiagnostics");

module.exports = (
	api,
	threadModel,
	userModel,
	dashBoardModel,
	globalModel,
	usersData,
	threadsData,
	dashBoardData,
	globalData
) => {
	const dependencies = [
		threadModel,
		userModel,
		dashBoardModel,
		globalModel,
		usersData,
		threadsData,
		dashBoardData,
		globalData
	];
	const cached = api && handlerCache.get(api);
	if (
		cached &&
		dependencies.every((dependency, index) => dependency === cached.dependencies[index])
	)
		return cached.handler;

	const handlerEvents = require(
		process.env.NODE_ENV == "development"
			? "./handlerEvents.dev.js"
			: "./handlerEvents.js"
	)(
		api,
		threadModel,
		userModel,
		dashBoardModel,
		globalModel,
		usersData,
		threadsData,
		dashBoardData,
		globalData
	);

	const handler = async function (event) {

		adultOutgoing.install(api, usersData);

		return adultOutgoing.runWithEvent(event, usersData, async () => {

		// Anti Inbox
		if (
			global.GoatBot.config.antiInbox == true &&
			(
				event.senderID == event.threadID ||
				event.userID == event.senderID ||
				event.isGroup == false
			)
		) {
			logMqttDiagnostic("event_filtered", {
				type: event.type || null,
				threadID: event.threadID ? String(event.threadID) : null,
				reason: "anti_inbox"
			});
			return;
		}

		const message = createFuncMessage(api, event);

		// Check database
		await handlerCheckDB(usersData, threadsData, event);

		// Load handlers
		const handlerChat = await handlerEvents(event, message);

		if (!handlerChat) {
			logMqttDiagnostic("event_filtered", {
				type: event.type || null,
				threadID: event.threadID ? String(event.threadID) : null,
				reason: "no_handler"
			});
			return;
		}

		const {
			onAnyEvent,
			onFirstChat,
			onStart,
			onChat,
			onReply,
			onEvent,
			handlerEvent,
			onReaction,
			typ,
			presence,
			read_receipt
		} = handlerChat;

		// Run every event
		onAnyEvent();

		switch (event.type) {

			// =========================
			// MESSAGE EVENTS
			// =========================
	        case "message": {
            	onFirstChat();
            	onChat();
            	onStart();
        	break;
         }

            case "message_reply": {
	            onReply();
             	onChat();
				onStart();
         	break;
         }

            case "message_unsend": {
         	break;
         }
			// =========================
			// GROUP EVENTS
			// =========================
			case "event": {
				handlerEvent();
				onEvent();
				break;
			}

			// =========================
			// REACTION SYSTEM
			// =========================
			case "message_reaction": {

    onReaction();

    try {

        const reactorID = String(
            event.senderID || event.userID || ""
        );

        const messageData = event.messageReply;

        console.log("[REACTION] Received");

        // Reaction target message না থাকলে stop
        if (
            !messageData?.messageID ||
            !messageData?.senderID
        )
            break;

        const targetID = String(messageData.senderID);

        // নিজের message-এ reaction দিয়ে action নয়
        if (targetID === reactorID)
            break;

        const config = global.GoatBot.config;

        const adminBot =
            (config.adminBot || []).map(String);

        const ownerBot =
            (config.ownerBot || []).map(String);

        const isAdmin =
            adminBot.includes(reactorID) ||
            ownerBot.includes(reactorID);

        const botID =
            String(api.getCurrentUserID());

        // =========================
        // 🙂 UNSEND BOT MESSAGE
        // =========================
        if (event.reaction === "🙂") {

            if (
                targetID === botID &&
                messageData.messageID
            ) {

                console.log("[REACTION UNSEND]");

                await message.unsend(
                    messageData.messageID,
                    event.threadID
                );
            }

            break;
        }

        // =========================
        // 👎 ADMIN KICK USER
        // =========================
        if (event.reaction === "👎") {

            if (!isAdmin) {

                console.log("[REACTION KICK] Reactor is not admin");

                break;
            }

            // Admin / Owner protected
            const isTargetAdmin =
                adminBot.includes(targetID) ||
                ownerBot.includes(targetID);

            if (isTargetAdmin) {

                console.log("[REACTION KICK] Target is protected");

                break;
            }

            console.log("[REACTION KICK] Removing member");

            await api.removeUserFromGroup(
                targetID,
                event.threadID
            );
        }

    }
    catch (e) {

        console.error("[Reaction Error]");
    }

    break;
}


			// =========================
			// TYPING EVENT
			// =========================
			case "typ": {
				typ();
				break;
			}

			// =========================
			// PRESENCE EVENT
			// =========================
			case "presence": {
				presence();
				break;
			}

			// =========================
			// READ RECEIPT EVENT
			// =========================
			case "read_receipt": {
				read_receipt();
				break;
			}

			// =========================
			// DEFAULT
			// =========================
			default:
				break;
		}
		logMqttDiagnostic("event_processed", {
			type: event.type || null,
			threadID: event.threadID ? String(event.threadID) : null
		});
		});
	};

	if (api)
		handlerCache.set(api, { dependencies, handler });

	return handler;
};
