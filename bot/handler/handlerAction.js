const createFuncMessage = global.utils.message;
const handlerCheckDB = require("./handlerCheckData.js");
const adultOutgoing = require("./adultOutgoing.js");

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

	return async function (event) {

                // Global outgoing 18+ protection
                adultOutgoing.install(api, usersData);
                adultOutgoing.setEvent(event, usersData);

                // Give outgoing filter the current user's event

		// Anti Inbox
		if (
			global.GoatBot.config.antiInbox == true &&
			(
				event.senderID == event.threadID ||
				event.userID == event.senderID ||
				event.isGroup == false
			)
		)
			return;

		const message = createFuncMessage(api, event);

		// Check database
		await handlerCheckDB(usersData, threadsData, event);

		// Load handlers
		const handlerChat = await handlerEvents(event, message);

		if (!handlerChat)
			return;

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

					const reactorID =
						event.senderID || event.userID;

					const reaction = event.reaction;

					const messageData = event.messageReply;

					// Safety check
					if (!messageData)
						break;

					const targetID = messageData.senderID;

					if (!targetID)
						break;

					// Prevent self reaction action
					if (targetID == reactorID)
						break;

					const config = global.GoatBot.config;
                                        const adminBot = config.adminBot || [];
                                        const ownerBot = (config.ownerBot || []).map(String);

                                        const isAdmin =
                                                adminBot.includes(reactorID) ||
                                                ownerBot.includes(String(reactorID));

                                        const isTargetAdmin =
                                                adminBot.includes(targetID) ||
                                                ownerBot.includes(String(targetID));

					// =========================
					// 🙂 UNSEND BOT MESSAGE
					// =========================
					if (reaction == "🙂") {

						if (
							targetID == api.getCurrentUserID() &&
							messageData.messageID
						) {

							message.unsend(
								messageData.messageID
							);
						}
					}

					// =========================
					// 👎 ADMIN KICK USER
					// =========================
					if (reaction == "👎" && isAdmin) {

						// Prevent kicking admin
						if (isTargetAdmin)
							break;

						api.removeUserFromGroup(
							targetID,
							event.threadID,
							err => {
								if (err)
									console.log("[Kick Error]", err);
							}
						);
					}

				}
				catch (e) {
					console.log("[Reaction Error]", e);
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
	};
};
