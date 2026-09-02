const fs = require("fs");
const path = require("path");

module.exports = {
  config: {
    name: "refresh",
    version: "2.0",
    author: "NTKhang / Rakib",
    countDown: 10,
    role: 0,

    description: {
      en: "Refresh group or user information"
    },

    category: "box chat",

    guide: {
      en:
        "{pn} [thread | group]\n" +
        "{pn} group <threadID>\n" +
        "{pn} user\n" +
        "{pn} user [userID | @tag]"
    }
  },

  langs: {
    en: {
      refreshMyThreadSuccess:
        "✅ | Group information refreshed successfully!",

      refreshThreadTargetSuccess:
        "✅ | Group information refreshed successfully!\n🆔 Thread ID: %1",

      errorRefreshMyThread:
        "❌ | Could not refresh this group's information.",

      errorRefreshThreadTarget:
        "❌ | Could not refresh group information for %1.",

      refreshMyUserSuccess:
        "✅ | Your user information was refreshed successfully!",

      refreshUserTargetSuccess:
        "✅ | User information refreshed successfully!\n🆔 UID: %1",

      errorRefreshMyUser:
        "❌ | Could not refresh your user information.",

      errorRefreshUserTarget:
        "❌ | Could not refresh user information for %1."
    }
  },

  onStart: async function ({
    args,
    threadsData,
    message,
    event,
    usersData,
    getLang
  }) {

    const type = String(args[0] || "").toLowerCase();

    /* =====================================================
       GROUP / THREAD
       ===================================================== */

    if (type === "group" || type === "thread" || !type) {

      const targetID =
        String(
          type === "group" || type === "thread"
            ? (args[1] || event.threadID)
            : event.threadID
        );

      try {

        if (!targetID) {
          return message.reply(
            "❌ | Thread ID not found."
          );
        }

        /*
         * Refresh only the requested thread.
         * No global/shared thread ID is used.
         */

        const refreshedThread =
            await threadsData.refreshInfo(targetID);

        /*
         * Sync current group members into global usersData.
         * Existing economy/settings/data are preserved.
         */
        const members = Array.isArray(refreshedThread?.members)
            ? refreshedThread.members.filter(
                member => member && member.inGroup !== false
            )
            : [];

        let updatedUsers = 0;
        let clearedAvatars = 0;

        /*
         * Clear cached profile pictures for current group members.
         * getAvatarUrl() will download the latest picture on next use.
         */
        const avatarCacheDir =
            path.join(__dirname, "../../rakib/cache");

        for (const member of members) {
            const userID = String(member.userID);

            try {
                const avatarCacheFile =
                    path.join(
                        avatarCacheDir,
                        `avatar_${userID}.jpg`
                    );

                if (fs.existsSync(avatarCacheFile)) {
                    fs.unlinkSync(avatarCacheFile);
                    clearedAvatars++;
                }
            } catch (avatarError) {
                console.error(
                    `[REFRESH AVATAR CACHE] ${userID}:`,
                    avatarError?.message || avatarError
                );
            }
        }

        for (const member of members) {
            const userID = String(member.userID);

            try {
                const existingUser =
                    usersData.existsSync(userID)
                        ? await usersData.get(userID)
                        : {};

                await usersData.set(userID, {
                    ...existingUser,

                    name:
                        member.name ||
                        existingUser.name ||
                        "Unknown User",

                    gender:
                        member.gender
                });

                updatedUsers++;

            } catch (userError) {
                console.error(
                    `[REFRESH USER SYNC] ${userID}:`,
                    userError?.message || userError
                );
            }
        }



        return message.reply(
          targetID === String(event.threadID)
            ? `${getLang("refreshMyThreadSuccess")}\n👥 User profiles synced: ${updatedUsers}\n🖼️ Avatar cache cleared: ${clearedAvatars}`
            : `${getLang("refreshThreadTargetSuccess", targetID)}\n👥 User profiles synced: ${updatedUsers}\n🖼️ Avatar cache cleared: ${clearedAvatars}`
        );

      } catch (error) {

        console.error(
          `[REFRESH THREAD ERROR] ${targetID}`,
          error
        );

        /*
         * Don't expose the huge FCA error to users.
         * Log it in console so the actual reason can be found.
         */

        return message.reply(
          targetID === String(event.threadID)
            ? getLang("errorRefreshMyThread")
            : getLang(
                "errorRefreshThreadTarget",
                targetID
              )
        );
      }
    }

    /* =====================================================
       USER
       ===================================================== */

    if (type === "user") {

      let targetID = String(event.senderID);

      if (args[1]) {

        if (
          event.mentions &&
          Object.keys(event.mentions).length
        ) {

          targetID = String(
            Object.keys(event.mentions)[0]
          );

        } else {

          targetID = String(args[1]);
        }
      }

      try {

        if (!targetID) {
          return message.reply(
            "❌ | User ID not found."
          );
        }

        /*
         * Refresh only the requested user.
         * This is completely independent from thread refresh.
         */

        await usersData.refreshInfo(targetID);

        return message.reply(
          targetID === String(event.senderID)
            ? getLang("refreshMyUserSuccess")
            : getLang(
                "refreshUserTargetSuccess",
                targetID
              )
        );

      } catch (error) {

        console.error(
          `[REFRESH USER ERROR] ${targetID}`,
          error
        );

        return message.reply(
          targetID === String(event.senderID)
            ? getLang("errorRefreshMyUser")
            : getLang(
                "errorRefreshUserTarget",
                targetID
              )
        );
      }
    }

    /* =====================================================
       INVALID ARGUMENT
       ===================================================== */

    if (typeof message.SyntaxError === "function") {
      return message.SyntaxError();
    }

    return message.reply(
      "❌ | Invalid command.\n\n" +
      "Use:\n" +
      "refresh\n" +
      "refresh group <threadID>\n" +
      "refresh user\n" +
      "refresh user <UID>"
    );
  }
};
