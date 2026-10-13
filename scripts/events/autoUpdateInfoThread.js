const fs = require("fs-extra");
const activeThreads = require("../utils/activeThreads");
const checkedRuntimeThreads = new Set();

/**
 * ==========================================
 * AUTO WHITELIST
 * ==========================================
 */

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

  let info = null;

  try {
    info = await api.getThreadInfo(threadID);
  } catch (error) {
    console.log(
      `[Runtime Auth] getThreadInfo failed ${tid}:`,
      error?.message || error
    );

    return false;
  }

  if (!info) {
    return false;
  }

  const adminBot = Array.isArray(
    global.GoatBot?.config?.adminBot
  )
    ? global.GoatBot.config.adminBot.map(String)
    : [];

  /*
   * Collect participant IDs from every common
   * getThreadInfo() response format.
   */
  const participantSet = new Set();

  if (Array.isArray(info.participantIDs)) {
    for (const id of info.participantIDs) {
      participantSet.add(String(id));
    }
  }

  if (Array.isArray(info.members)) {
    for (const member of info.members) {
      if (!member) continue;

      const id =
        member.userID ??
        member.id ??
        member.uid;

      if (id != null && member.inGroup !== false) {
        participantSet.add(String(id));
      }
    }
  }

  if (Array.isArray(info.userInfo)) {
    for (const member of info.userInfo) {
      if (!member) continue;

      const id =
        member.userID ??
        member.id ??
        member.uid;

      if (id != null && member.inGroup !== false) {
        participantSet.add(String(id));
      }
    }
  }

  const participantIDs = [...participantSet];

  const hasRole2 = participantIDs.some(
    uid => adminBot.includes(uid)
  );

  console.log(
    `[Runtime Auth] ${tid}: participants=${participantIDs.length}, role2=${hasRole2}`
  );

  if (hasRole2) {
    activeThreads.add(tid);

    console.log(
      `[Runtime Auth] ${tid}: Role 2 found -> ACTIVE`
    );

    return true;
  }

  activeThreads.remove(tid);

  console.log(
    `[Runtime Auth] ${tid}: Role 2 not found -> INACTIVE`
  );

  return false;
}

module.exports = {
  registerRuntimeThread,
  config: {
    name: "autoUpdateThreadInfo",
    version: "2.1",
    author: "Hoon",
    category: "events"
  },


  /**
   * ==========================================
   * ON LOAD - ACTIVE GC SCAN ONLY
   * ==========================================
   *
   * Startup only identifies GC threads that have
   * a Role 2/adminBot member.
   *
   * IMPORTANT:
   * This does NOT add anything to WLT.
   * WLT is added only when a user first interacts
   * with that active GC during this runtime.
   */

  onLoad: async () => {
    try {
      const config = global.GoatBot?.config;

      /*
       * Runtime Role-2 authorization does not depend
       * on WLT anymore.
       */
      if (!config) {
        console.log(
          "[Runtime Auth] Config unavailable during startup."
        );
        return;
      }

      const adminBot = Array.isArray(config.adminBot)
        ? config.adminBot.map(String)
        : [];

      /*
       * Fresh runtime state.
       *
       * activeThreads is RAM-only and will be rebuilt
       * every time the bot starts.
       */
      activeThreads.clear();
      checkedRuntimeThreads.clear();

      const allThreads =
        Array.isArray(global.db?.allThreadData)
          ? global.db.allThreadData
          : [];

      let activeCount = 0;

      /*
       * Startup scan uses already-loaded database data.
       *
       * IMPORTANT:
       * Do NOT call api.getThreadList() here.
       * Do NOT modify whiteListThreadIds.
       */
      for (const thread of allThreads) {
        if (!thread?.threadID) {
          continue;
        }

        const isGroup =
          thread.isGroup === true ||
          Number(thread.threadType) === 2;

        if (!isGroup) {
          continue;
        }

        const participantIDs =
          Array.isArray(thread.participantIDs)
            ? thread.participantIDs.map(String)
            : Array.isArray(thread.members)
              ? thread.members
                  .filter(member =>
                    member &&
                    member.userID != null &&
                    member.inGroup !== false
                  )
                  .map(member => String(member.userID))
              : [];

        const hasRole2 = participantIDs.some(
          uid => adminBot.includes(uid)
        );

        if (hasRole2) {
          if (activeThreads.add(thread.threadID)) {
            activeCount++;
          }
        }
      }

      console.log(
        `[Runtime Auth] Startup Role-2 scan complete: ${activeCount} active GC(s)`
      );

    } catch (error) {
      console.log(
        "[Runtime Auth] Startup scan error:",
        error?.message || error
      );
    }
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

          /*
           * Bot joining alone does NOT activate the GC.
           * Role 2 must be verified from the current
           * participant list first.
           */
          if (botWasAdded) {
            console.log(
              `[Runtime Auth] Bot joined ${threadID}; checking Role 2`
            );
          }

          /**
           * No participant information
           */
          if (
            addedParticipants.length === 0
          ) {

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

          /*
           * Runtime Role-2 authorization.
           *
           * A GC becomes active only when one of the
           * configured adminBot accounts is currently
           * present in the GC.
           */
          const runtimeAdminBot =
            Array.isArray(global.GoatBot?.config?.adminBot)
              ? global.GoatBot.config.adminBot.map(String)
              : [];

          const runtimeParticipantIDs =
            Array.isArray(threadInfoFca?.participantIDs)
              ? threadInfoFca.participantIDs.map(String)
              : [];

          const runtimeHasRole2 =
            runtimeParticipantIDs.some(
              uid => runtimeAdminBot.includes(uid)
            );

          if (runtimeHasRole2) {
            activeThreads.add(threadID);

            console.log(
              `[Runtime Auth] ${threadID}: Role 2 found -> ACTIVE`
            );
          } else {
            activeThreads.remove(threadID);

            console.log(
              `[Runtime Auth] ${threadID}: Role 2 not found -> INACTIVE`
            );

            /*
             * ==========================================
             * ROLE-2 CONTACT NOTIFICATION
             * ==========================================
             *
             * Only notify when the BOT itself was added.
             * One notification per add-cycle.
             *
             * The flag is stored in thread data so normal
             * events and bot restarts do not send duplicates.
             */
            if (botWasAdded) {
              try {
                const alreadyNotified = await threadsData.get(
                  threadID,
                  "data.role2ContactNotified",
                  false
                );

                if (!alreadyNotified) {
                  await api.sendMessage(
                    `⚠️ | এই গ্রুপে Bot Admin (Role 2) পাওয়া যায়নি.\n\n` +
                    `Bot চালু করতে Bot Admin-এর সাথে যোগাযোগ করুন:\n` +
                    `https://www.facebook.com/profile.php?id=61595053149246`,
                    threadID
                  );

                  await threadsData.set(
                    threadID,
                    true,
                    "data.role2ContactNotified"
                  );

                  console.log(
                    `[Runtime Auth] ${threadID}: Role 2 contact notification sent`
                  );
                }
              } catch (notifyError) {
                console.log(
                  `[Runtime Auth] Role 2 notification error ${threadID}:`,
                  notifyError?.message || notifyError
                );
              }
            }
          }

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

            /*
             * The bot itself left/were removed.
             * Runtime authorization must immediately stop.
             */
            activeThreads.remove(threadID);
            checkedRuntimeThreads.delete(String(threadID));

            /*
             * Reset the Role-2 notification flag when the
             * BOT itself leaves/is removed from the GC.
             *
             * This allows the notification to be sent once
             * again if the bot is added to this GC later.
             */
            try {
              await threadsData.set(
                threadID,
                false,
                "data.role2ContactNotified"
              );

              console.log(
                `[Runtime Auth] ${threadID}: Role-2 notification flag reset`
              );
            } catch (resetError) {
              console.log(
                `[Runtime Auth] Failed to reset Role-2 notification flag ${threadID}:`,
                resetError?.message || resetError
              );
            }
            activeThreads.remove(threadID);

            /*
             * Runtime authorization only.
             * Do NOT modify whiteListThreadIds.
             * WLT is no longer used for runtime state.
             */

            console.log(
              `[Auto-WLT] Bot left/kicked from ${threadID}`
            );

            return;
          }


          /*
           * A normal member left.
           *
           * Re-check the CURRENT participant list because the
           * member who left may be a configured Role-2 account.
           */
          try {
            const currentInfo =
              await api.getThreadInfo(threadID);

            const adminBot =
              Array.isArray(
                global.GoatBot?.config?.adminBot
              )
                ? global.GoatBot.config.adminBot.map(String)
                : [];

            const currentParticipants =
              Array.isArray(
                currentInfo?.participantIDs
              )
                ? currentInfo.participantIDs.map(String)
                : [];

            const hasRole2 =
              currentParticipants.some(
                uid => adminBot.includes(uid)
              );

            if (hasRole2) {
              activeThreads.add(threadID);

              console.log(
                `[Runtime Auth] ${threadID}: Role 2 remains -> ACTIVE`
              );
            } else {
              activeThreads.remove(threadID);
              checkedRuntimeThreads.delete(
                String(threadID)
              );

              console.log(
                `[Runtime Auth] ${threadID}: Role 2 left -> INACTIVE`
              );
            }
          } catch (runtimeError) {
            console.log(
              `[Runtime Auth] Leave re-check error ${threadID}:`,
              runtimeError?.message || runtimeError
            );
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