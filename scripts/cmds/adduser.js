const { findUid } = global.utils;

const sleep = ms =>
        new Promise(resolve => setTimeout(resolve, ms));

async function resolveUID(input) {
        input = String(input).trim();

        if (/^\d+$/.test(input))
                return input;

        const regEx =
                /(?:https?:\/\/)?(?:www\.)?(?:facebook|fb|m\.facebook)\.(?:com|me)\/(?:(?:\w)*#!\/)?(?:pages\/)?(?:[\w\-]*\/)*([\w\-\.]+)(?:\/)?/i;

        if (!regEx.test(input))
                throw new Error("INVALID_LINK");

        for (let attempt = 1; attempt <= 10; attempt++) {
                try {
                        const uid = await findUid(input);
                        if (uid)
                                return String(uid);
                } catch (error) {
                        const name = error?.name;

                        if (
                                (name === "SlowDown" ||
                                name === "CannotGetData") &&
                                attempt < 10
                        ) {
                                await sleep(1000);
                                continue;
                        }

                        throw error;
                }
        }

        throw new Error("CANNOT_GET_UID");
}

async function verifyMember(api, threadID, uid) {
        for (let attempt = 1; attempt <= 3; attempt++) {
                try {
                        const info =
                                await api.getThreadInfo(threadID);

                        if (
                                Array.isArray(info?.participantIDs) &&
                                info.participantIDs.some(
                                        id => String(id) === String(uid)
                                )
                        )
                                return true;

                        if (
                                info?.userInfo &&
                                typeof info.userInfo === "object" &&
                                info.userInfo[String(uid)]
                        )
                                return true;

                        if (Array.isArray(info?.participants)) {
                                const found =
                                        info.participants.some(user =>
                                                String(
                                                        user?.userID ??
                                                        user?.id ??
                                                        user?.uid
                                                ) === String(uid)
                                        );

                                if (found)
                                        return true;
                        }
                } catch {}

                if (attempt < 3)
                        await sleep(1500);
        }

        return false;
}

/*
 * Reusable add logic.
 * pnduser এটিই ব্যবহার করবে।
 */
async function addUsers({
        api,
        threadID,
        userIDs
}) {
        const botID =
                String(api.getCurrentUserID());

        const added = [];
        const sentForApproval = [];
        const failed = [];

        let threadInfo = {};

        try {
                threadInfo =
                        await api.getThreadInfo(threadID);
        } catch {}

        const approvalMode =
                Boolean(threadInfo?.approvalMode);

        for (const rawUID of userIDs) {
                const uid = String(rawUID);

                if (!uid)
                        continue;

                if (uid === botID) {
                        failed.push({
                                uid,
                                reason: "Bot is already in this group."
                        });
                        continue;
                }

                /*
                 * Already member check
                 */
                try {
                        const info =
                                await api.getThreadInfo(threadID);

                        if (
                                Array.isArray(info?.participantIDs) &&
                                info.participantIDs.some(
                                        id => String(id) === uid
                                )
                        ) {
                                failed.push({
                                        uid,
                                        reason: "Already in group."
                                });
                                continue;
                        }
                } catch {}

                try {
                        console.log(
                                `[ADDUSER] Adding ${uid} -> ${threadID}`
                        );

                        await api.addUserToGroup(
                                uid,
                                threadID
                        );

                        const verified =
                                await verifyMember(
                                        api,
                                        threadID,
                                        uid
                                );

                        if (verified) {
                                added.push(uid);
                        } else if (approvalMode) {
                                sentForApproval.push(uid);
                        } else {
                                failed.push({
                                        uid,
                                        reason:
                                                "Add request was sent, but membership could not be verified."
                                });
                        }
                } catch (error) {
                        console.error(
                                `[ADDUSER] ${uid}:`,
                                error?.message || error
                        );

                        failed.push({
                                uid,
                                reason:
                                        error?.message ||
                                        "Failed to add user."
                        });
                }

                await sleep(800);
        }

        return {
                added,
                sentForApproval,
                failed
        };
}

module.exports = {
        config: {
                name: "adduser",
                version: "3.0",
                author: "Rakib",
                countDown: 5,
                role: 1,

                description: {
                        en: "Add user to group chat"
                },

                category: "box chat",

                guide: {
                        en:
                                "{pn} [uid | Facebook profile link]\n" +
                                "Reply to a message containing UID/profile link to add that user."
                }
        },

        langs: {
                en: {
                        successAdd:
                                "✅ Successfully added %1 user(s) to the group.",
                        waitApproval:
                                "⏳ %1 user(s) were sent for group approval.",
                        failedAdd:
                                "❌ Failed to add %1 user(s):"
                }
        },

        /*
         * Export reusable logic for pnduser
         */
        addUsers,

        onStart: async function ({
                message,
                api,
                event,
                args
        }) {
                try {
                        let inputs = [...args];

                        /*
                         * Reply support
                         */
                        const reply =
                                event.messageReply;

                        if (
                                !inputs.length &&
                                reply
                        ) {
                                const body =
                                        String(
                                                reply.body || ""
                                        ).trim();

                                /*
                                 * If replied message contains
                                 * UID(s), extract them.
                                 */
                                const ids =
                                        body.match(/\b\d{10,}\b/g);

                                if (ids?.length)
                                        inputs.push(...ids);

                                /*
                                 * Otherwise use replied message
                                 * body as Facebook URL.
                                 */
                                else if (body)
                                        inputs.push(body);
                        }

                        if (!inputs.length) {
                                return message.reply(
                                        "❌ Please provide a Facebook profile link or UID.\n\n" +
                                        "💡 You can also reply to a message containing a UID/profile link."
                                );
                        }

                        const userIDs = [];

                        for (const input of inputs) {
                                try {
                                        const uid =
                                                await resolveUID(
                                                        input
                                                );

                                        if (
                                                uid &&
                                                !userIDs.includes(
                                                        String(uid)
                                                )
                                        ) {
                                                userIDs.push(
                                                        String(uid)
                                                );
                                        }
                                } catch (error) {
                                        console.error(
                                                "[ADDUSER] UID:",
                                                error?.message ||
                                                error
                                        );
                                }
                        }

                        if (!userIDs.length) {
                                return message.reply(
                                        "❌ Could not find any valid UID."
                                );
                        }

                        const result =
                                await addUsers({
                                        api,
                                        threadID:
                                                String(
                                                        event.threadID
                                                ),
                                        userIDs
                                });

                        let msg = "";

                        if (result.added.length) {
                                msg +=
                                        `✅ Successfully added ${result.added.length} user(s) to the group.\n\n`;
                        }

                        if (
                                result.sentForApproval.length
                        ) {
                                msg +=
                                        `⏳ ${result.sentForApproval.length} user(s) were sent for group approval.\n` +
                                        `🆔 ${result.sentForApproval.join(", ")}\n\n`;
                        }

                        if (result.failed.length) {
                                msg +=
                                        `❌ Failed to add ${result.failed.length} user(s):\n`;

                                for (
                                        const item
                                        of result.failed
                                ) {
                                        msg +=
                                                `• ${item.uid}\n` +
                                                `  └ ${item.reason}\n`;
                                }
                        }

                        if (!msg)
                                msg =
                                        "❌ No users were processed.";

                        return message.reply(
                                msg.trim()
                        );
                } catch (error) {
                        console.error(
                                "[ADDUSER]",
                                error
                        );

                        return message.reply(
                                "❌ Add user failed.\n" +
                                (error?.message ||
                                        "Unknown error")
                        );
                }
        }
};
