function sleep(time) {
        return new Promise(resolve => setTimeout(resolve, time));
}

/*
 * =========================================================
 * FAST BOT ADMIN CHECK
 * =========================================================
 *
 * 1. First check local threadsData
 * 2. If bot is not found there, get fresh FCA info
 * 3. This makes newly-added admin status work without
 *    waiting for the local database/cache to refresh.
 */
async function getBotAdminInfo({
        api,
        threadsData,
        threadID,
        botID,
        needUserInfo = false
}) {
        const normalizeIDs = (admins) => {
                if (!Array.isArray(admins)) return [];

                return admins
                        .map(admin => {
                                if (admin && typeof admin === "object") {
                                        return String(
                                                admin.id ??
                                                admin.userID ??
                                                admin.userId ??
                                                ""
                                        );
                                }

                                return String(admin ?? "");
                        })
                        .filter(Boolean);
        };

        let cachedThreadData = null;
        let cachedAdminIDs = [];

        // -------------------------------------------------
        // LOCAL THREAD DATA
        // -------------------------------------------------
        try {
                cachedThreadData = await threadsData.get(threadID);

                cachedAdminIDs = normalizeIDs(
                        cachedThreadData?.adminIDs
                );
        }
        catch (error) {
                cachedAdminIDs = [];
        }

        // -------------------------------------------------
        // CACHE CHECK
        // -------------------------------------------------
        if (
                cachedAdminIDs.includes(String(botID)) &&
                !needUserInfo
        ) {
                return {
                        isAdmin: true,
                        adminIDs: cachedAdminIDs,
                        threadInfo: cachedThreadData,
                        source: "cache"
                };
        }

        // -------------------------------------------------
        // FRESH FCA CHECK
        // -------------------------------------------------
        try {
                const freshInfo = await api.getThreadInfo(threadID);

                const freshAdminIDs = normalizeIDs(
                        freshInfo?.adminIDs
                );

                return {
                        isAdmin: freshAdminIDs.includes(String(botID)),
                        adminIDs: freshAdminIDs,
                        threadInfo: freshInfo,
                        source: "fca"
                };
        }
        catch (error) {
                console.error(
                        "[FILTERUSER] getThreadInfo:",
                        error?.message || error
                );

                // If local DB already knows the bot is admin,
                // don't fail just because FCA returned an error.
                if (cachedAdminIDs.includes(String(botID))) {
                        return {
                                isAdmin: true,
                                adminIDs: cachedAdminIDs,
                                threadInfo: cachedThreadData,
                                source: "cache-fallback"
                        };
                }

                return {
                        isAdmin: false,
                        adminIDs: cachedAdminIDs,
                        threadInfo: cachedThreadData,
                        source: "error",
                        error
                };
        }
}

module.exports = {
        config: {
                name: "filteruser",
                version: "2.1",
                aliases: ["filter", "flt"],
                author: "Hoon",
                countDown: 5,
                role: 1,
                description: {
                        vi: "Lọc thành viên nhóm theo số tin nhắn hoặc tài khoản đã vô hiệu hóa",
                        en: "Filter group members by message count or deactivated accounts"
                },
                category: "box chat",
                guide: {
                        vi: "   {pn} — Xóa tài khoản đã vô hiệu hóa\n   {pn} [số tin nhắn] — Xóa thành viên có ít hơn số tin nhắn",
                        en: "   {pn} — Remove deactivated accounts\n   {pn} [number] — Remove members with fewer messages"
                }
        },

        langs: {
                vi: {
                        confirm: "⚠️ | Bạn có chắc chắn muốn xóa thành viên có số tin nhắn nhỏ hơn %1 không?\nThả cảm xúc vào tin nhắn này để xác nhận.",
                        kickByBlock: "✅ | Đã xóa %1 tài khoản đã vô hiệu hóa.",
                        kickByMsg: "✅ | Đã xóa %1 thành viên có số tin nhắn nhỏ hơn %2.",
                        kickError: "❌ | Không thể xóa %1 thành viên:\n%2",
                        noBlock: "✅ | Không tìm thấy tài khoản đã vô hiệu hóa.",
                        noMsg: "✅ | Không có thành viên nào có số tin nhắn nhỏ hơn %1.",
                        noAdmin: "⚠️ | Bot cần được cấp quyền quản trị nhóm trước."
                },

                en: {
                        confirm: "⚠️ | Are you sure you want to remove members with fewer than %1 messages?\nReact to this message to confirm.",
                        kickByBlock: "✅ | Successfully removed %1 deactivated accounts.",
                        kickByMsg: "✅ | Successfully removed %1 members with fewer than %2 messages.",
                        kickError: "❌ | Failed to remove %1 members:\n%2",
                        noBlock: "✅ | No deactivated accounts found.",
                        noMsg: "✅ | No members have fewer than %1 messages.",
                        noAdmin: "⚠️ | Bot needs group admin permission first."
                }
        },

        // =========================================================
        // COMMAND START
        // =========================================================

        onStart: async function ({
                api,
                args,
                threadsData,
                message,
                event,
                commandName,
                getLang
        }) {
                const threadID = String(event.threadID);
                const botID = String(api.getCurrentUserID());

                /*
                 * -------------------------------------------------
                 * ADMIN CHECK
                 * -------------------------------------------------
                 *
                 * First:
                 *     threadsData
                 *
                 * If not found:
                 *     fresh FCA getThreadInfo()
                 *
                 * So newly-added admin can use the command
                 * without waiting for dbrefresh.
                 */
                const adminCheck = await getBotAdminInfo({
                        api,
                        threadsData,
                        threadID,
                        botID,
                        needUserInfo: !args[0]
                });

                if (!adminCheck.isAdmin) {
                        return message.reply(getLang("noAdmin"));
                }

                let adminIDs = adminCheck.adminIDs;
                let threadInfo = adminCheck.threadInfo;

                // =====================================================
                // NO ARGUMENT
                // REMOVE ONLY DEACTIVATED ACCOUNTS
                // =====================================================

                if (!args[0]) {

                        /*
                         * For deactivated accounts we need fresh userInfo.
                         *
                         * If the admin check already fetched FCA data,
                         * reuse it.
                         *
                         * Otherwise getThreadInfo only when necessary.
                         */
                        if (!threadInfo) {
                                try {
                                        threadInfo = await api.getThreadInfo(threadID);
                                }
                                catch (error) {
                                        return message.reply(
                                                "❌ Failed to get fresh group information."
                                        );
                                }

                                adminIDs = (threadInfo?.adminIDs || []).map(admin =>
                                        String(
                                                typeof admin === "object"
                                                        ? admin.id
                                                        : admin
                                        )
                                );

                                // Final safety check
                                if (!adminIDs.includes(botID)) {
                                        return message.reply(getLang("noAdmin"));
                                }
                        }

                        const deactivatedMembers =
                                (threadInfo.userInfo || []).filter(user => {

                                        const userID = String(user.id || "");
                                        const userType = String(user.type || "");

                                        return (
                                                userID &&
                                                userID !== botID &&
                                                !adminIDs.includes(userID) &&
                                                userType === "UnavailableMessagingActor"
                                        );
                                });

                        if (deactivatedMembers.length === 0) {
                                return message.reply(getLang("noBlock"));
                        }

                        const success = [];
                        const errors = [];

                        for (const user of deactivatedMembers) {

                                const userID = String(user.id);

                                /*
                                 * Safety check before kicking.
                                 */
                                if (
                                        userID === botID ||
                                        adminIDs.includes(userID)
                                ) {
                                        continue;
                                }

                                try {
                                        await api.removeUserFromGroup(
                                                userID,
                                                threadID
                                        );

                                        success.push(
                                                user.name || userID
                                        );
                                }
                                catch (error) {
                                        errors.push(
                                                user.name || userID
                                        );
                                }

                                await sleep(700);
                        }

                        let result = "";

                        if (success.length) {
                                result += getLang(
                                        "kickByBlock",
                                        success.length
                                ) + "\n";
                        }

                        if (errors.length) {
                                result += getLang(
                                        "kickError",
                                        errors.length,
                                        errors.join("\n")
                                );
                        }

                        return message.reply(result.trim());
                }

                // =====================================================
                // NUMBER = FILTER LOW MESSAGE USERS
                // =====================================================

                const minimum = Number(args[0]);

                if (!Number.isInteger(minimum) || minimum < 0) {
                        return message.SyntaxError();
                }

                message.reply(
                        getLang("confirm", minimum),
                        (err, info) => {

                                if (err || !info?.messageID) {
                                        return;
                                }

                                global.GoatBot.onReaction.set(
                                        info.messageID,
                                        {
                                                author: String(event.senderID),
                                                messageID: info.messageID,
                                                minimum,
                                                commandName
                                        }
                                );
                        }
                );
        },

        // =========================================================
        // REACTION CONFIRMATION
        // =========================================================

        onReaction: async function ({
                api,
                Reaction,
                event,
                threadsData,
                message,
                getLang
        }) {
                const {
                        minimum = 1,
                        author
                } = Reaction;

                // Only command author can confirm
                if (String(event.userID) !== String(author)) {
                        return;
                }

                const threadID = String(event.threadID);
                const botID = String(api.getCurrentUserID());

                /*
                 * -------------------------------------------------
                 * FAST ADMIN CHECK
                 * -------------------------------------------------
                 *
                 * We check threadsData first.
                 *
                 * If bot is not found as admin, use fresh FCA data.
                 *
                 * This is especially important because the user
                 * may have given the bot admin after the command
                 * confirmation message was created.
                 */
                const adminCheck = await getBotAdminInfo({
                        api,
                        threadsData,
                        threadID,
                        botID,
                        needUserInfo: false
                });

                if (!adminCheck.isAdmin) {
                        return message.reply(getLang("noAdmin"));
                }

                const adminIDs = adminCheck.adminIDs;

                // =====================================================
                // GET THREAD DATA
                // =====================================================

                let threadData;

                try {
                        threadData = await threadsData.get(threadID);
                }
                catch (error) {
                        return message.reply(
                                "❌ Failed to get thread data."
                        );
                }

                const members = Array.isArray(threadData?.members)
                        ? threadData.members
                        : [];

                /*
                 * IMPORTANT:
                 *
                 * Only members that:
                 * - currently exist in group
                 * - are not bot
                 * - are not admins
                 * - have valid message count
                 * - have count < minimum
                 *
                 * can be kicked.
                 */

                const membersCountLess = members.filter(member => {

                        const userID = String(member.userID || "");
                        const count = Number(member.count);

                        if (!userID) return false;

                        // Never kick bot
                        if (userID === botID) return false;

                        // Must currently be in group
                        if (!member.inGroup) return false;

                        // Never kick admins
                        if (adminIDs.includes(userID)) return false;

                        // Invalid count is not low activity
                        if (!Number.isFinite(count)) return false;

                        return count < minimum;
                });

                if (membersCountLess.length === 0) {
                        return message.reply(
                                getLang("noMsg", minimum)
                        );
                }

                const success = [];
                const errors = [];

                for (const member of membersCountLess) {

                        const userID = String(member.userID);

                        /*
                         * Final local safety check before every kick.
                         */
                        if (
                                userID === botID ||
                                adminIDs.includes(userID)
                        ) {
                                continue;
                        }

                        try {
                                await api.removeUserFromGroup(
                                        userID,
                                        threadID
                                );

                                success.push(
                                        member.name || userID
                                );
                        }
                        catch (error) {
                                errors.push(
                                        member.name || userID
                                );
                        }

                        await sleep(700);
                }

                let result = "";

                if (success.length) {
                        result += getLang(
                                "kickByMsg",
                                success.length,
                                minimum
                        ) + "\n";
                }

                if (errors.length) {
                        result += getLang(
                                "kickError",
                                errors.length,
                                errors.join("\n")
                        );
                }

                if (!result) {
                        result = getLang("noMsg", minimum);
                }

                return message.reply(result.trim());
        }
};
