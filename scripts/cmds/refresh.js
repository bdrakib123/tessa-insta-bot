const fs = require("fs");
const path = require("path");
const sqlite3 = require("sqlite3").verbose();

module.exports = {
  config: {
    name: "refresh",
    version: "4.0",
    author: "Hoon",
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

    // =====================================================
    // GROUP / THREAD REFRESH
    // =====================================================

    if (type === "group" || type === "thread" || !type) {

      const targetID = String(
        type === "group" || type === "thread"
          ? (args[1] || event.threadID)
          : event.threadID
      );

      try {

        if (!targetID) {
          return message.reply("❌ | Thread ID not found.");
        }

        // -------------------------------------------------
        // Refresh group information
        // -------------------------------------------------

        const refreshedThread =
          await threadsData.refreshInfo(targetID);

        const members =
          Array.isArray(refreshedThread?.members)
            ? refreshedThread.members.filter(
                member =>
                  member &&
                  member.inGroup !== false &&
                  member.userID
              )
            : [];

        let updatedUsers = 0;
        let clearedAvatars = 0;
        let joinDatesUpdated = 0;
        let freshNames = 0;

        // -------------------------------------------------
        // Avatar cache directory
        // -------------------------------------------------

        const avatarCacheDir = path.join(
          __dirname,
          "../../hoon/cache"
        );

        // -------------------------------------------------
        // Open JoinDates database once
        // -------------------------------------------------

        const dbPath = path.join(
          process.cwd(),
          "Fca_Database",
          "database.sqlite"
        );

        let joinDB = null;
        let updateJoinDate = null;

        if (fs.existsSync(dbPath)) {

          joinDB = new sqlite3.Database(dbPath);

          updateJoinDate = joinDB.prepare(`
            UPDATE JoinDates
            SET name = ?
            WHERE userID = ?
            AND threadID = ?
          `);

        } else {

          console.error(
            `[REFRESH JOINDATES] Database not found: ${dbPath}`
          );

        }

        // -------------------------------------------------
        // Process every group member
        // -------------------------------------------------

        for (const member of members) {

          const userID =
            String(member.userID || "").trim();

          if (!userID) continue;

          // =================================================
          // 1. Clear avatar cache
          // =================================================

          try {

            const avatarCacheFile = path.join(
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

          // =================================================
          // 2. FORCE USER INFO REFRESH
          // =================================================

          let latestName = "";

          try {

            /*
             * IMPORTANT:
             * Do NOT use member.name as the final name.
             *
             * Refresh directly through usersData first.
             */

            await usersData.refreshInfo(userID);

            const freshUser =
              await usersData.get(userID);

            latestName =
              String(
                freshUser?.name || ""
              ).trim();

            // Fallback only if fresh data has no name
            if (!latestName) {

              latestName =
                String(
                  member.name || ""
                ).trim();
            }

            if (latestName) {
              freshNames++;
            }

          } catch (userRefreshError) {

            console.error(
              `[REFRESH FACEBOOK NAME] ${userID}:`,
              userRefreshError?.message ||
              userRefreshError
            );

            // Fallback to current group member name
            latestName =
              String(
                member.name || ""
              ).trim();
          }

          // =================================================
          // 3. Update usersData
          // =================================================

          try {

            const existingUser =
              usersData.existsSync(userID)
                ? await usersData.get(userID)
                : {};

            await usersData.set(userID, {

              ...existingUser,

              name:
                latestName ||
                existingUser.name ||
                "Unknown User",

              gender:
                member.gender ??
                existingUser.gender

            });

            updatedUsers++;

          } catch (userError) {

            console.error(
              `[REFRESH USER SYNC] ${userID}:`,
              userError?.message || userError
            );
          }

          // =================================================
          // 4. Update JoinDates with FRESH name
          // =================================================

          if (
            updateJoinDate &&
            latestName
          ) {

            await new Promise(resolve => {

              updateJoinDate.run(
                latestName,
                userID,
                targetID,
                function (err) {

                  if (err) {

                    console.error(
                      `[REFRESH JOINDATES] ${userID}:`,
                      err.message
                    );

                  } else {

                    /*
                     * this.changes = number of JoinDates
                     * records actually updated.
                     */

                    joinDatesUpdated +=
                      this.changes || 0;
                  }

                  resolve();
                }
              );

            });
          }
        }

        // =================================================
        // 5. Close JoinDates statement/database
        // =================================================

        if (updateJoinDate) {

          await new Promise(resolve => {

            updateJoinDate.finalize(() => {
              resolve();
            });

          });
        }

        if (joinDB) {

          await new Promise(resolve => {

            joinDB.close(() => {
              resolve();
            });

          });
        }

        // =================================================
        // Garbage collection
        // =================================================

        if (global.gc) {
          global.gc();
        }

        // =================================================
        // SUCCESS MESSAGE
        // =================================================

        return message.reply(

          targetID === String(event.threadID)

            ? `${getLang("refreshMyThreadSuccess")}

👥 User profiles synced: ${updatedUsers}
🔄 Fresh Facebook names: ${freshNames}
🖼️ Avatar cache cleared: ${clearedAvatars}
🗃️ JoinDates synced: ${joinDatesUpdated}`

            : `${getLang(
                "refreshThreadTargetSuccess",
                targetID
              )}

👥 User profiles synced: ${updatedUsers}
🔄 Fresh Facebook names: ${freshNames}
🖼️ Avatar cache cleared: ${clearedAvatars}
🗃️ JoinDates synced: ${joinDatesUpdated}`
        );

      } catch (error) {

        console.error(
          `[REFRESH THREAD ERROR] ${targetID}`,
          error
        );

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

    // =====================================================
    // USER REFRESH
    // =====================================================

    if (type === "user") {

      let targetID =
        String(event.senderID);

      if (args[1]) {

        if (
          event.mentions &&
          Object.keys(event.mentions).length
        ) {

          targetID =
            String(
              Object.keys(event.mentions)[0]
            );

        } else {

          targetID =
            String(args[1]);
        }
      }

      try {

        if (!targetID) {
          return message.reply(
            "❌ | User ID not found."
          );
        }

        // -------------------------------------------------
        // Force fresh Facebook user information
        // -------------------------------------------------

        await usersData.refreshInfo(targetID);

        const freshUser =
          await usersData.get(targetID);

        const latestName =
          String(
            freshUser?.name || ""
          ).trim();

        // -------------------------------------------------
        // Update JoinDates for current thread
        // -------------------------------------------------

        let joinDatesUpdated = 0;

        const dbPath = path.join(
          process.cwd(),
          "Fca_Database",
          "database.sqlite"
        );

        if (
          latestName &&
          fs.existsSync(dbPath)
        ) {

          const joinDB =
            new sqlite3.Database(dbPath);

          await new Promise(resolve => {

            joinDB.run(
              `
              UPDATE JoinDates
              SET name = ?
              WHERE userID = ?
              AND threadID = ?
              `,
              latestName,
              targetID,
              String(event.threadID),
              function (err) {

                if (err) {

                  console.error(
                    `[REFRESH USER JOINDATES] ${targetID}:`,
                    err.message
                  );

                } else {

                  joinDatesUpdated =
                    this.changes || 0;
                }

                resolve();
              }
            );

          });

          await new Promise(resolve => {

            joinDB.close(() => {
              resolve();
            });

          });
        }

        // -------------------------------------------------
        // Success
        // -------------------------------------------------

        return message.reply(

          targetID === String(event.senderID)

            ? `${getLang(
                "refreshMyUserSuccess"
              )}

👤 Fresh Facebook name: ${
  latestName || "Unknown User"
}
🗃️ JoinDates synced: ${joinDatesUpdated}`

            : `${getLang(
                "refreshUserTargetSuccess",
                targetID
              )}

👤 Fresh Facebook name: ${
  latestName || "Unknown User"
}
🗃️ JoinDates synced: ${joinDatesUpdated}`
        );

      } catch (error) {

        console.error(
          `[REFRESH USER ERROR] ${targetID}`,
          error
        );

        return message.reply(

          targetID === String(event.senderID)

            ? getLang(
                "errorRefreshMyUser"
              )

            : getLang(
                "errorRefreshUserTarget",
                targetID
              )
        );
      }
    }

    // =====================================================
    // INVALID COMMAND
    // =====================================================

    if (
      typeof message.SyntaxError === "function"
    ) {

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