const fs = require("fs-extra");
const activeThreads = require("../utils/activeThreads");

/**
 * ==========================================
 * AUTO WHITELIST
 * ==========================================
 */

async function updateWhitelist(threadID, api, threadsData) {
  try {
    const goatBot = global.GoatBot;

    if (!goatBot?.config?.whiteListModeThread?.enable) {
      return;
    }

    const tid = String(threadID);

    /*
     * Auto-WLT is allowed ONLY for GC observed
     * during the current runtime.
     */
    if (!activeThreads.has(tid)) {
      return;
    }

    const config = goatBot.config;

    /*
     * Use cached thread data.
     * NEVER call getThreadInfo() here.
     */
    const info = threadsData
      ? await threadsData.get(threadID)
      : global.db?.allThreadData?.find(
          t => String(t?.threadID) === tid
        );

    if (!info) {
      return;
    }

    const isGroup =
      info.isGroup === true ||
      Number(info.threadType) === 2;

    if (!isGroup) {
      return;
    }

    const adminBot = Array.isArray(config.adminBot)
      ? config.adminBot.map(String)
      : [];

    /*
     * Only CURRENT members count.
     */
    const participantIDs = Array.isArray(info.members)
      ? info.members
          .filter(member =>
            member &&
            member.userID != null &&
            member.inGroup !== false
          )
          .map(member => String(member.userID))
      : Array.isArray(info.participantIDs)
        ? info.participantIDs.map(String)
        : [];

    const hasBotAdmin = participantIDs.some(
      uid => adminBot.includes(uid)
    );
if (!Array.isArray(
      config.whiteListModeThread.whiteListThreadIds
    )) {
      config.whiteListModeThread.whiteListThreadIds = [];
    }

    const list =
      config.whiteListModeThread.whiteListThreadIds;

    const exists = list.some(
      id => String(id) === tid
    );

    if (hasBotAdmin) {
      if (!exists) {
        list.push(threadID);

        console.log(
          `[Whitelist] Added thread ${tid}`
        );
      }
    }
    else if (
      exists &&
      tid !== "1744788026837243"
    ) {
      config.whiteListModeThread.whiteListThreadIds =
        list.filter(
          id => String(id) !== tid
        );

      console.log(
        `[Whitelist] Removed thread ${tid}`
      );
    }
    else {
      return;
    }

    if (global.client?.dirConfig) {
      fs.writeFileSync(
        global.client.dirConfig,
        JSON.stringify(config, null, 2)
      );
    }

  } catch (error) {
    console.log(
      `[AutoWhitelist Error] ${threadID}:`,
      error?.message || error
    );
  }
}


function normalizeEventGender(gender) {
  if (typeof gender === "number") {
    if ([1, 3, 8].includes(gender)) return 1;
    if ([2, 4, 9].includes(gender)) return 2;
    return 0;
  }

  if (typeof gender === "string") {
    const value = gender.trim().toUpperCase();

    if (["FEMALE", "FEMALE_SINGULAR", "FEMALE_SINGULAR_GUESS", "FEMALE_PLURAL"].includes(value))
      return 1;

    if (["MALE", "MALE_SINGULAR", "MALE_SINGULAR_GUESS", "MALE_PLURAL"].includes(value))
      return 2;

    const number = Number(value);

    if ([1, 3, 8].includes(number)) return 1;
    if ([2, 4, 9].includes(number)) return 2;
  }

  return 0;
}


/**
 * Register a GC when it is observed during runtime.
 * Returns true only when this is the first observation.
 */
async function registerRuntimeThread(threadID, api, threadsData) {
  const tid = String(threadID);

  /*
   * Only the first runtime observation is checked.
   * Later messages do nothing.
   */
  if (activeThreads.has(tid)) {
    return false;
  }

  /*
   * Determine whether this is actually a group
   * from cached thread data.
   */
  let info = null;

  try {
    info = threadsData
      ? await threadsData.get(threadID)
      : global.db?.allThreadData?.find(
          t => String(t?.threadID) === tid
        );
  } catch (error) {
    console.log(
      `[Runtime Auto-WLT] Thread data error ${tid}:`,
      error?.message || error
    );
    return false;
  }

  if (!info) {
    return false;
  }

  const isGroup =
    info.isGroup === true ||
    Number(info.threadType) === 2;

  const debugAdminBot = Array.isArray(global.GoatBot?.config?.adminBot)
    ? global.GoatBot.config.adminBot.map(String)
    : [];

  const debugMembers = Array.isArray(info.members)
    ? info.members
        .filter(member =>
          member &&
          member.userID != null &&
          member.inGroup !== false
        )
        .map(member => String(member.userID))
    : Array.isArray(info.participantIDs)
      ? info.participantIDs.map(String)
      : [];

  const debugMatches = debugMembers.filter(uid =>
    debugAdminBot.includes(uid)
  );

  console.log("[Auto-WLT CHECK]", {
    threadID: tid,
    isGroup,
    memberCount: debugMembers.length,
    role2Matches: debugMatches
  });

  if (!isGroup) {
    return false;
  }

  /*
   * Register this GC as active for this runtime.
   */
  activeThreads.add(tid);

  /*
   * First observation only:
   * check Role 2 / adminBot membership.
   */
  await updateWhitelist(
    threadID,
    api,
    threadsData
  );

  return true;
}

module.exports = {
  registerRuntimeThread,
  config: {
    name: "autoUpdateThreadInfo",
    version: "2.1",
    author: "NTKhang & Rakib",
    category: "events"
  },


  /**
   * ==========================================
   * ON LOAD
   *
   * IMPORTANT:
   * getThreadList() removed because the
   * current FCA throws:
   *
   * getThreadList: [object Object]
   *
   * Whitelist is updated through events instead.
   * ==========================================
   */

  onLoad: async () => {
    console.log(
      "[Whitelist AutoCheck] Startup scan skipped."
    );

    console.log(
      "[Whitelist AutoCheck] Event-based whitelist system is active."
    );
  },


  /**
   * ==========================================
   * ON START
   * ==========================================
   */

  onStart: async ({
    threadsData,
    event,
    api
  }) => {

    try {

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

      // Ignore unrelated events
      if (
        !types.includes(
          event.logMessageType
        )
      ) {
        return;
      }

      const threadID =
        event.threadID;

      if (!threadID) {
        return;
      }

      const logMessageData =
        event.logMessageData || {};


      /**
       * ========================================
       * GET THREAD DATA
       * ========================================
       */

      let threadInfo = {};

      try {
        threadInfo =
          await threadsData.get(threadID);
      } catch (error) {
        console.log(
          `[AutoUpdate] threadsData.get error ${threadID}:`,
          error?.message || error
        );

        return;
      }

      threadInfo =
        threadInfo || {};


      /**
       * ========================================
       * SAFE MEMBERS
       * ========================================
       */

      let members = Array.isArray(
        threadInfo.members
      )
        ? threadInfo.members
        : [];


      /**
       * ========================================
       * SAFE ADMINS
       * ========================================
       */

      let adminIDs = Array.isArray(
        threadInfo.adminIDs
      )
        ? threadInfo.adminIDs
        : [];


      /**
       * ========================================
       * USER JOINED
       * ========================================
       */

      if (
        event.logMessageType ===
        "log:subscribe"
      ) {

        try {

          const addedParticipants =
            Array.isArray(
              logMessageData.addedParticipants
            )
              ? logMessageData.addedParticipants
              : [];

          /*
           * Register ONLY when the BOT itself joins/is added.
           */
          const botID = String(
            api.getCurrentUserID()
          );

          const botWasAdded =
            addedParticipants.some(user => {
              const uid =
                user?.userFbId ??
                user?.id ??
                user?.userID;

              return (
                uid != null &&
                String(uid) === botID
              );
            });

          if (botWasAdded) {
            activeThreads.add(threadID);
          }

          /**
           * No participant information
           */
          if (
            addedParticipants.length === 0
          ) {
            await updateWhitelist(
              threadID,
              api,
              threadsData
            );

            return;
          }


          /**
           * Get latest FCA thread info
           */
          let threadInfoFca = {};

          try {
            threadInfoFca =
              await api.getThreadInfo(
                threadID
              );
          } catch (error) {
            console.log(
              `[AutoUpdate] getThreadInfo error ${threadID}:`,
              error?.message || error
            );

            return;
          }


          /**
           * ====================================
           * SAFE USER INFO
           *
           * Old FCA:
           * userInfo = Array
           *
           * New FCA:
           * may be undefined/object
           * ====================================
           */

          const userInfo =
            Array.isArray(
              threadInfoFca?.userInfo
            )
              ? threadInfoFca.userInfo
              : [];


          /**
           * SAFE NICKNAMES
           */

          const nicknames =
            threadInfoFca?.nicknames &&
            typeof threadInfoFca.nicknames ===
              "object"
              ? threadInfoFca.nicknames
              : {};


          /**
           * Refresh thread info
           */

          try {

            if (
              typeof threadsData.refreshInfo ===
              "function"
            ) {
              await threadsData.refreshInfo(
                threadID,
                threadInfoFca
              );
            }

          } catch (error) {

            console.log(
              `[AutoUpdate] refreshInfo warning ${threadID}:`,
              error?.message || error
            );

          }


          /**
           * ====================================
           * PROCESS EACH NEW USER
           * ====================================
           */

          for (
            const user of addedParticipants
          ) {

            if (!user) {
              continue;
            }

            const userFbId =
              user.userFbId ||
              user.id;

            if (!userFbId) {
              continue;
            }

            const userID =
              String(userFbId);


            /**
             * Find old member safely
             */

            let oldData =
              members.find(
                member =>
                  member &&
                  String(
                    member.userID
                  ) === userID
              );


            const isOldMember =
              Boolean(oldData);


            oldData =
              oldData || {};


            /**
             * =================================
             * FIND GENDER
             * =================================
             */

            let gender = null;


            /**
             * First try userInfo array
             */

            const foundUser =
              userInfo.find(
                item =>
                  item &&
                  String(item.id) ===
                  userID
              );


            if (foundUser) {
              gender =
                foundUser.gender ||
                null;
            }


            /**
             * If not found, try getUserInfo
             */

            if (!gender) {

              try {

                const userData =
                  await api.getUserInfo(
                    userID
                  );

                const userObject =
                  userData?.[userID];

                if (
                  userObject?.gender
                ) {
                  gender =
                    userObject.gender;
                }

              } catch {}

            }


            /**
             * =================================
             * USER NAME
             * =================================
             */

            let userName =
              user.fullName ||
              user.name ||
              oldData.name ||
              "Unknown";


            /**
             * =================================
             * NICKNAME
             * =================================
             */

            const nickname =
              nicknames[userID] ||
              null;


            /**
             * =================================
             * NEW MEMBER DATA
             * =================================
             */

            const newData = {

              userID,

              name: userName,

              gender: normalizeEventGender(gender),

              nickname,

              inGroup: true,

              count:
                Number(
                  oldData.count
                ) || 0

            };


            /**
             * Add new member
             */

            if (!isOldMember) {

              members.push(
                newData
              );

            }

            /**
             * Update old member
             */

            else {

              const index =
                members.findIndex(
                  member =>
                    member &&
                    String(
                      member.userID
                    ) === userID
                );


              if (index !== -1) {

                members[index] =
                  newData;

              }

            }

          }


          /**
           * Save members
           */

          await threadsData.set(
            threadID,
            members,
            "members"
          );


          /**
           * Update whitelist
           */

          await updateWhitelist(
            threadID,
            api,
            threadsData
          );

        } catch (error) {

          console.log(
            `[AutoUpdate] Subscribe error ${threadID}:`,
            error?.message || error
          );

        }

        return;
      }


      /**
       * ========================================
       * USER LEFT
       * ========================================
       */

      if (
        event.logMessageType ===
        "log:unsubscribe"
      ) {

        try {

          const leftID =
            logMessageData.leftParticipantFbId;

          if (!leftID) {
            return;
          }

          /*
           * If the BOT itself left/were kicked,
           * this GC is no longer an active runtime GC.
           */
          const botID = String(
            api.getCurrentUserID()
          );

          if (String(leftID) === botID) {
            activeThreads.remove(threadID);

            const config = global.GoatBot?.config;

            if (
              config?.whiteListModeThread &&
              Array.isArray(
                config.whiteListModeThread.whiteListThreadIds
              )
            ) {
              config.whiteListModeThread.whiteListThreadIds =
                config.whiteListModeThread.whiteListThreadIds.filter(
                  id => String(id) !== String(threadID)
                );

              if (global.client?.dirConfig) {
                fs.writeFileSync(
                  global.client.dirConfig,
                  JSON.stringify(config, null, 2)
                );
              }
            }

            console.log(
              `[Auto-WLT] Bot left/kicked from ${threadID}`
            );

            return;
          }


          const index =
            members.findIndex(
              member =>
                member &&
                String(
                  member.userID
                ) ===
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
            api,
            threadsData
          );

        } catch (error) {

          console.log(
            `[AutoUpdate] Unsubscribe error ${threadID}:`,
            error?.message || error
          );

        }

        return;
      }


      /**
       * ========================================
       * ADMIN CHANGE
       * ========================================
       */

      if (
        event.logMessageType ===
        "log:thread-admins"
      ) {

        try {

          const adminEvent =
            logMessageData.ADMIN_EVENT;

          const targetID =
            logMessageData.TARGET_ID;


          if (!targetID) {
            return;
          }


          const target =
            String(targetID);


          /**
           * Add admin
           */

          if (
            adminEvent ===
            "add_admin"
          ) {

            if (
              !adminIDs.some(
                id =>
                  String(id) ===
                  target
              )
            ) {

              adminIDs.push(
                targetID
              );

            }

          }

          /**
           * Remove admin
           */

          else {

            adminIDs =
              adminIDs.filter(
                id =>
                  String(id) !==
                  target
              );

          }


          /**
           * Remove duplicate IDs
           */

          adminIDs =
            Array.from(
              new Map(
                adminIDs.map(
                  id => [
                    String(id),
                    id
                  ]
                )
              ).values()
            );


          await threadsData.set(
            threadID,
            adminIDs,
            "adminIDs"
          );


          /**
           * Update whitelist
           */

          await updateWhitelist(
            threadID,
            api,
            threadsData
          );

        } catch (error) {

          console.log(
            `[AutoUpdate] Admin error ${threadID}:`,
            error?.message || error
          );

        }

        return;
      }


      /**
       * ========================================
       * GROUP NAME
       * ========================================
       */

      if (
        event.logMessageType ===
        "log:thread-name"
      ) {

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
            `[AutoUpdate] Name error ${threadID}:`,
            error?.message || error
          );

        }

        return;
      }


      /**
       * ========================================
       * GROUP IMAGE
       * ========================================
       */

      if (
        event.logMessageType ===
        "log:thread-image"
      ) {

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
            `[AutoUpdate] Image error ${threadID}:`,
            error?.message || error
          );

        }

        return;
      }


      /**
       * ========================================
       * GROUP ICON
       * ========================================
       */

      if (
        event.logMessageType ===
        "log:thread-icon"
      ) {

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
            `[AutoUpdate] Icon error ${threadID}:`,
            error?.message || error
          );

        }

        return;
      }


      /**
       * ========================================
       * GROUP COLOR
       * ========================================
       */

      if (
        event.logMessageType ===
        "log:thread-color"
      ) {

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
            `[AutoUpdate] Color error ${threadID}:`,
            error?.message || error
          );

        }

        return;
      }


      /**
       * ========================================
       * USER NICKNAME
       * ========================================
       */

      if (
        event.logMessageType ===
        "log:user-nickname"
      ) {

        try {

          const participantID =
            logMessageData.participant_id;

          const nickname =
            logMessageData.nickname ||
            null;


          if (!participantID) {
            return;
          }


          const index =
            members.findIndex(
              member =>
                member &&
                String(
                  member.userID
                ) ===
                String(
                  participantID
                )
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
            `[AutoUpdate] Nickname error ${threadID}:`,
            error?.message || error
          );

        }

        return;
      }

    } catch (error) {

      console.log(
        "[autoUpdateThreadInfo] Fatal error:",
        error?.message || error
      );

    }
  }
};