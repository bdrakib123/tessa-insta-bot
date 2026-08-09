const fs = require("fs-extra");

async function updateWhitelist(threadID, api) {
  const { config } = global.GoatBot;

  if (!config?.whiteListModeThread) {
    return;
  }

  try {
    const info = await api.getThreadInfo(threadID);

    const adminBot = Array.isArray(config.adminBot)
      ? config.adminBot.map(String)
      : [];

    const participantIDs = Array.isArray(info?.participantIDs)
      ? info.participantIDs.map(String)
      : [];

    const hasBotAdmin = participantIDs.some(uid =>
      adminBot.includes(uid)
    );

    if (!Array.isArray(config.whiteListModeThread.whiteListThreadIds)) {
      config.whiteListModeThread.whiteListThreadIds = [];
    }

    const list = config.whiteListModeThread.whiteListThreadIds;
    const tid = String(threadID);

    if (hasBotAdmin) {
      if (!list.map(String).includes(tid)) {
        list.push(tid);
      }
    } else {
      config.whiteListModeThread.whiteListThreadIds =
        list.filter(id => String(id) !== tid);
    }

    fs.writeFileSync(
      global.client.dirConfig,
      JSON.stringify(config, null, 2)
    );

  } catch (e) {
    console.log(
      `[AutoWhitelist] Error for thread ${threadID}:`,
      e.message
    );
  }
}

module.exports = {
  config: {
    name: "autoUpdateThreadInfo",
    version: "2.0",
    author: "NTKhang & Rakib",
    category: "events"
  },

  onLoad: async ({ api }) => {
    try {
      const listThread = await api.getThreadList(
        100,
        null,
        ["INBOX"]
      );

      const groupThreads = Array.isArray(listThread)
        ? listThread.filter(
            thread =>
              thread &&
              thread.isGroup &&
              thread.isSubscribed
          )
        : [];

      console.log(
        `[Whitelist AutoCheck] Scanning ${groupThreads.length} groups...`
      );

      for (const thread of groupThreads) {
        if (!thread?.threadID) {
          continue;
        }

        await updateWhitelist(
          thread.threadID,
          api
        );
      }

      console.log(
        "[Whitelist AutoCheck] Scan completed successfully."
      );

    } catch (error) {
      console.log(
        "[Whitelist AutoCheck Error]:",
        error
      );
    }
  },

  onStart: async ({
    threadsData,
    event,
    api
  }) => {

    const types = [
      "log:subscribe",
      "log:unsubscribe",
      "log:thread-admins",
      "log:thread-name",
      "log:thread-image",
      "log:thread-icon",
      "log:thread-color",
      "log:user-nickname"
    ];

    if (!types.includes(event.logMessageType)) {
      return;
    }

    const threadID = event.threadID;

    if (!threadID) {
      return;
    }

    const logMessageData =
      event.logMessageData || {};

    /*
     * Get cached thread data safely
     */
    let threadInfo;

    try {
      threadInfo =
        await threadsData.get(threadID);
    } catch (error) {
      console.log(
        `[AutoUpdate] threadsData.get failed for ${threadID}:`,
        error.message
      );

      return;
    }

    threadInfo = threadInfo || {};

    /*
     * ALWAYS make sure these are arrays/objects.
     * New FCA may not provide some fields.
     */

    let members = Array.isArray(threadInfo.members)
      ? threadInfo.members
      : [];

    let adminIDs = Array.isArray(threadInfo.adminIDs)
      ? threadInfo.adminIDs
      : [];

    switch (event.logMessageType) {

      // ==========================================
      // USER ADDED
      // ==========================================

      case "log:subscribe": {
        try {
          const addedParticipants =
            Array.isArray(
              logMessageData.addedParticipants
            )
              ? logMessageData.addedParticipants
              : [];

          if (!addedParticipants.length) {
            await updateWhitelist(
              threadID,
              api
            );
            return;
          }

          let threadInfoFca;

          try {
            threadInfoFca =
              await api.getThreadInfo(threadID);
          } catch (error) {
            console.log(
              `[AutoUpdate] getThreadInfo failed:`,
              error.message
            );

            return;
          }

          /*
           * IMPORTANT:
           *
           * Old FCA:
           * userInfo = Array
           *
           * New FCA:
           * userInfo may be undefined/object.
           *
           * Therefore NEVER directly call:
           *
           * userInfo.find(...)
           */

          const userInfo = Array.isArray(
            threadInfoFca?.userInfo
          )
            ? threadInfoFca.userInfo
            : [];

          const nicknames =
            threadInfoFca?.nicknames &&
            typeof threadInfoFca.nicknames === "object"
              ? threadInfoFca.nicknames
              : {};

          /*
           * Refresh cached thread info
           */
          try {
            await threadsData.refreshInfo(
              threadID,
              threadInfoFca
            );
          } catch (error) {
            console.log(
              "[AutoUpdate] refreshInfo warning:",
              error.message
            );
          }

          for (const user of addedParticipants) {

            if (!user?.userFbId) {
              continue;
            }

            const userID = String(
              user.userFbId
            );

            /*
             * Find existing member safely
             */
            let oldData = members.find(
              member =>
                String(member?.userID) === userID
            );

            const isOldMember = Boolean(
              oldData
            );

            oldData = oldData || {};

            /*
             * Get gender safely
             */
            let gender = null;

            const foundUser = userInfo.find(
              u =>
                String(u?.id) === userID
            );

            if (foundUser) {
              gender =
                foundUser.gender || null;
            }

            /*
             * New FCA may not provide userInfo.
             *
             * Try getUserInfo as fallback.
             */
            if (!gender) {
              try {
                const userData =
                  await api.getUserInfo(userID);

                const userObject =
                  userData?.[userID];

                if (userObject?.gender) {
                  gender =
                    userObject.gender;
                }
              } catch {}
            }

            const newData = {
              userID,
              name:
                user.fullName ||
                oldData.name ||
                "Unknown",

              gender,

              nickname:
                nicknames[userID] ||
                null,

              inGroup: true,

              count:
                Number(oldData.count) || 0
            };

            if (!isOldMember) {
              members.push(newData);
            } else {
              const index =
                members.findIndex(
                  member =>
                    String(member?.userID) === userID
                );

              if (index !== -1) {
                members[index] = newData;
              }
            }
          }

          await threadsData.set(
            threadID,
            members,
            "members"
          );

          await updateWhitelist(
            threadID,
            api
          );

        } catch (error) {
          console.log(
            `[AutoUpdate] Subscribe error for ${threadID}:`,
            error
          );
        }

        return;
      }

      // ==========================================
      // USER LEFT
      // ==========================================

      case "log:unsubscribe": {
        try {
          const leftID =
            logMessageData.leftParticipantFbId;

          if (!leftID) {
            return;
          }

          const index =
            members.findIndex(
              member =>
                String(member?.userID) ===
                String(leftID)
            );

          if (index !== -1) {
            members[index].inGroup = false;

            await threadsData.set(
              threadID,
              members,
              "members"
            );
          }

          await updateWhitelist(
            threadID,
            api
          );

        } catch (error) {
          console.log(
            `[AutoUpdate] Unsubscribe error for ${threadID}:`,
            error
          );
        }

        return;
      }

      // ==========================================
      // GROUP ADMIN CHANGED
      // ==========================================

      case "log:thread-admins": {
        try {
          const action =
            logMessageData.ADMIN_EVENT;

          const targetID =
            logMessageData.TARGET_ID;

          if (!targetID) {
            return;
          }

          const target =
            String(targetID);

          if (
            action === "add_admin"
          ) {
            if (
              !adminIDs
                .map(String)
                .includes(target)
            ) {
              adminIDs.push(
                targetID
              );
            }
          } else {
            adminIDs =
              adminIDs.filter(
                uid =>
                  String(uid) !== target
              );
          }

          /*
           * Remove duplicates
           */
          adminIDs = [
            ...new Map(
              adminIDs.map(uid => [
                String(uid),
                uid
              ])
            ).values()
          ];

          await threadsData.set(
            threadID,
            adminIDs,
            "adminIDs"
          );

          await updateWhitelist(
            threadID,
            api
          );

        } catch (error) {
          console.log(
            `[AutoUpdate] Admin update error for ${threadID}:`,
            error
          );
        }

        return;
      }

      // ==========================================
      // GROUP NAME
      // ==========================================

      case "log:thread-name": {
        try {
          const threadName =
            logMessageData.name ||
            "";

          await threadsData.set(
            threadID,
            threadName,
            "threadName"
          );

        } catch (error) {
          console.log(
            `[AutoUpdate] Thread name error:`,
            error
          );
        }

        return;
      }

      // ==========================================
      // GROUP IMAGE
      // ==========================================

      case "log:thread-image": {
        try {
          const imageURL =
            logMessageData.url ||
            "";

          await threadsData.set(
            threadID,
            imageURL,
            "imageSrc"
          );

        } catch (error) {
          console.log(
            `[AutoUpdate] Thread image error:`,
            error
          );
        }

        return;
      }

      // ==========================================
      // GROUP ICON / EMOJI
      // ==========================================

      case "log:thread-icon": {
        try {
          const emoji =
            logMessageData.thread_icon ||
            "";

          await threadsData.set(
            threadID,
            emoji,
            "emoji"
          );

        } catch (error) {
          console.log(
            `[AutoUpdate] Thread icon error:`,
            error
          );
        }

        return;
      }

      // ==========================================
      // GROUP COLOR / THEME
      // ==========================================

      case "log:thread-color": {
        try {
          const themeID =
            logMessageData.theme_id ||
            null;

          await threadsData.set(
            threadID,
            themeID,
            "threadThemeID"
          );

        } catch (error) {
          console.log(
            `[AutoUpdate] Thread color error:`,
            error
          );
        }

        return;
      }

      // ==========================================
      // USER NICKNAME
      // ==========================================

      case "log:user-nickname": {
        try {
          const participantID =
            logMessageData.participant_id;

          const nickname =
            logMessageData.nickname || null;

          if (!participantID) {
            return;
          }

          const index =
            members.findIndex(
              member =>
                String(member?.userID) ===
                String(participantID)
            );

          if (index !== -1) {
            members[index].nickname =
              nickname;

            await threadsData.set(
              threadID,
              members,
              "members"
            );
          }

        } catch (error) {
          console.log(
            `[AutoUpdate] Nickname error for ${threadID}:`,
            error
          );
        }

        return;
      }

      default:
        return;
    }
  }
};