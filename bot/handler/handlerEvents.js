const adultOutgoing = require("./adultOutgoing.js");
// HandlerEvent customized version by Hoon.
const fs = require("fs-extra");
const path = require("path");
const isAdultText = require("./adultfilter");
const { logAdminCommand } = require("./adminCommandLogger");
const {
    hasRolePermission,
    hasUserRolePermission
} = require("../../scripts/utils/rolePermissions");

const customLanguageCache =
    global.__tessaCustomLanguageCache ||
    (global.__tessaCustomLanguageCache = new Map());
const languageWatchers =
    global.__tessaLanguageWatchers ||
    (global.__tessaLanguageWatchers = new Map());
const MAX_CUSTOM_LANGUAGE_CACHE = 256;

function cacheCustomLanguage(filePath, data) {
    customLanguageCache.delete(filePath);
    customLanguageCache.set(filePath, data);
    while (customLanguageCache.size > MAX_CUSTOM_LANGUAGE_CACHE)
        customLanguageCache.delete(customLanguageCache.keys().next().value);
}

function watchLanguageDirectory(directory) {
    if (languageWatchers.has(directory))
        return true;

    try {
        const watcher = fs.watch(directory, (_eventType, filename) => {
            if (!filename) {
                for (const cachedPath of customLanguageCache.keys()) {
                    if (path.dirname(cachedPath) !== path.resolve(directory))
                        continue;

                    customLanguageCache.delete(cachedPath);
                    try {
                        delete require.cache[require.resolve(cachedPath)];
                    }
                    catch (error) {
                        if (error.code !== "MODULE_NOT_FOUND")
                            console.warn("[LANGUAGE WATCHER] Cache invalidation failed:", error.message);
                    }
                }
                return;
            }

            const changedPath = path.resolve(directory, filename.toString());
            customLanguageCache.delete(changedPath);

            try {
                delete require.cache[require.resolve(changedPath)];
            }
            catch (error) {
                if (error.code !== "MODULE_NOT_FOUND")
                    console.warn("[LANGUAGE WATCHER] Cache invalidation failed:", error.message);
            }
        });

        watcher.on("error", error => {
            console.warn("[LANGUAGE WATCHER] Watch failed:", error.message);
            watcher.close();
            languageWatchers.delete(directory);
        });

        languageWatchers.set(directory, watcher);

        if (!global.__tessaLanguageWatcherCleanup) {
            global.__tessaLanguageWatcherCleanup = () => {
                for (const activeWatcher of languageWatchers.values())
                    activeWatcher.close();
                languageWatchers.clear();
                process.off("exit", global.__tessaLanguageWatcherCleanup);
                global.__tessaLanguageWatcherCleanup = null;
            };
            process.once("exit", global.__tessaLanguageWatcherCleanup);
        }

        return true;
    }
    catch {
        return false;
    }
}

let analyticsWriteQueue = Promise.resolve();

function recordCommandAnalytics(globalData, commandName) {
    const update = async () => {
        const analytics = await globalData.get("analytics", "data", {});
        if (!analytics[commandName])
            analytics[commandName] = 0;
        analytics[commandName]++;
        await globalData.set("analytics", analytics, "data");
    };

    const result = analyticsWriteQueue.then(update, update);
    analyticsWriteQueue = result.catch(error => {
        global.utils.log.err(
            "COMMAND ANALYTICS",
            "Failed to update command analytics",
            error
        );
    });
    return result;
}

global.__spamRateCache = global.__spamRateCache || {
  userRate: {},
  groupRate: {},
  lastCleanupAt: 0
};
global.__spamRateCache.lastCleanupAt ||= 0;

async function spamProtect(
  api,
  threadID,
  senderID,
  commandName,
  threadsData
) {
  const now = Date.now();
  const data = global.__spamRateCache;

  data.userRate[senderID] =
    (data.userRate[senderID] || []).filter(
      t => now - t < 10000
    );

  data.userRate[senderID].push(now);
  while (data.userRate[senderID].length > 8)
    data.userRate[senderID].shift();

  data.groupRate[threadID] =
    (data.groupRate[threadID] || []).filter(
      t => now - t < 300000
    );

  data.groupRate[threadID].push(now);
  while (data.groupRate[threadID].length > 500)
    data.groupRate[threadID].shift();

  if (now - data.lastCleanupAt >= 60000) {
    data.lastCleanupAt = now;
    for (const [userID, timestamps] of Object.entries(data.userRate)) {
      const recent = timestamps.filter(time => now - time < 10000);
      if (recent.length)
        data.userRate[userID] = recent;
      else
        delete data.userRate[userID];
    }

    for (const [groupID, timestamps] of Object.entries(data.groupRate)) {
      const recent = timestamps.filter(time => now - time < 300000);
      if (recent.length)
        data.groupRate[groupID] = recent;
      else
        delete data.groupRate[groupID];
    }
  }

  // USER SPAM
  if (data.userRate[senderID].length >= 8) {
    try {
      const thread =
        global.db.allThreadData.find(
          t => t.threadID == threadID
        );

      if (!thread || !thread.data)
        return;

      if (!Array.isArray(thread.data.muted))
        thread.data.muted = [];

      if (!thread.data.muted.includes(senderID)) {
        thread.data.muted.push(senderID);

        await threadsData.set(
          threadID,
          thread.data,
          "data"
        );
      }

      api.sendMessage(
        "🛡️ Auto spam detected. Please off.",
        threadID
      );
    }
    catch (e) {
      console.log(e);
    }
  }

  // GROUP SPAM
  if (data.groupRate[threadID].length >= 500) {
    try {
      api.sendMessage(
        "📴 Too much spam detected.",
        threadID,
        () => {
          api.removeUserFromGroup(
            api.getCurrentUserID(),
            threadID
          );
        }
      );
    }
    catch {}
  }

}

const nullAndUndefined = [undefined, null];

function getType(obj) {
    return Object.prototype.toString.call(obj).slice(8, -1);
}


/**
 * Exact command permission hierarchy
 *
 * Role 5 Owner     -> 0,1,2,3,4,5
 * Role 4 Developer -> 0,1,2,3,4
 * Role 3 Premium   -> 0,3
 * Role 2 Bot Admin -> 0,1,2,3
 * Role 1 GC Admin  -> 0,1
 * Role 0 User      -> 0
 */
function getRole(threadData, senderID) {
    const config = global.GoatBot.config;
    const adminBot = config.adminBot || [];
    const devUsers = config.devUsers || [];
    const premiumUsers = config.premiumUsers || [];
    const ownerBot = config.ownerBot || [];
    if (!senderID)
        return 0;
    const adminBox = threadData ? threadData.adminIDs || [] : [];

    // ROLE 5 = OWNER
    // Owner always has the highest role and inherits
    // all permissions from Role 0, 1, 2, 3 and 4.
    if (ownerBot.map(String).includes(String(senderID)))
        return 5;

    if (devUsers.includes(senderID))
        return 4;
    if (premiumUsers.includes(senderID)) {
        const userData = global.db.allUserData.find(u => u.userID == senderID);
        if (userData && userData.data && userData.data.premiumExpireTime) {
            if (userData.data.premiumExpireTime < Date.now()) {
                global.temp.expiredPremiumUsers = global.temp.expiredPremiumUsers || [];
                if (!global.temp.expiredPremiumUsers.includes(senderID)) {
                    global.temp.expiredPremiumUsers.push(senderID);
                    if (global.temp.expiredPremiumUsers.length > 1000)
                        global.temp.expiredPremiumUsers.shift();
                }
                return adminBot.includes(senderID) ? 2 : (adminBox.includes(senderID) ? 1 : 0);
            }
        }
        return 3;
    }
    if (adminBot.includes(senderID))
        return 2;
    if (adminBox.includes(senderID))
        return 1;
    return 0;
}

async function checkMoneyRequirement(userData, requiredMoney) {
    if (!requiredMoney || requiredMoney <= 0)
        return true;
    const userMoney = userData.money || 0;
    return userMoney >= requiredMoney;
}

function isAdmin(senderID) {
    if (!senderID) return false;

    const config = global.GoatBot.config;
    const adminBot = config.adminBot || [];
    const ownerBot = (config.ownerBot || []).map(String);

    return (
        adminBot.includes(senderID) ||
        ownerBot.includes(String(senderID))
    );
}

function getText(type, reason, time, targetID, lang) {
    const utils = global.utils;
    if (type == "userBanned")
        return utils.getText({ lang, head: "handlerEvents" }, "userBanned", reason, time, targetID);
    else if (type == "threadBanned")
        return utils.getText({ lang, head: "handlerEvents" }, "threadBanned", reason, time, targetID);
    else if (type == "onlyAdminBox")
        return utils.getText({ lang, head: "handlerEvents" }, "onlyAdminBox");
    else if (type == "onlyAdminBot")
        return utils.getText({ lang, head: "handlerEvents" }, "onlyAdminBot");
}

function replaceShortcutInLang(text, prefix, commandName) {
    return text
        .replace(/\{(?:p|prefix)\}/g, prefix)
        .replace(/\{(?:n|name)\}/g, commandName)
        .replace(/\{pn\}/g, `${prefix}${commandName}`);
}

function levenshteinDistance(str1, str2) {
    const len1 = str1.length;
    const len2 = str2.length;
    if (Math.abs(len1 - len2) > 3)
        return Infinity;

    let shorter = str1;
    let longer = str2;
    if (len1 > len2) {
        shorter = str2;
        longer = str1;
    }

    let previousRow = Array.from({ length: shorter.length + 1 }, (_, index) => index);
    for (let row = 1; row <= longer.length; row++) {
        const currentRow = [row];
        for (let column = 1; column <= shorter.length; column++) {
            const cost = longer[row - 1] === shorter[column - 1] ? 0 : 1;
            currentRow[column] = Math.min(
                previousRow[column] + 1,
                currentRow[column - 1] + 1,
                previousRow[column - 1] + cost
            );
        }
        previousRow = currentRow;
    }

    return previousRow[shorter.length];
}

function findSimilarCommands(commandName, limit = 1) {
    if (commandName.length > 64)
        return [];

    const allCommands = Array.from(global.GoatBot.commands.keys());
    const allAliases = Array.from(global.GoatBot.aliases.keys());
    const allCommandNames = [...allCommands, ...allAliases];

    const similarities = allCommandNames.map(cmd => ({
        name: cmd,
        distance: levenshteinDistance(commandName.toLowerCase(), cmd.toLowerCase())
    }));

    similarities.sort((a, b) => a.distance - b.distance);

    return similarities.slice(0, limit).filter(s => s.distance <= 3).map(s => s.name);
}

function getRoleConfig(utils, command, isGroup, threadData, commandName) {
    let roleConfig;
    if (utils.isNumber(command.config.role)) {
        roleConfig = {
            onStart: command.config.role
        };
    }
    else if (typeof command.config.role == "object" && !Array.isArray(command.config.role)) {
        if (!command.config.role.onStart)
            command.config.role.onStart = 0;
        roleConfig = command.config.role;
    }
    else {
        roleConfig = {
            onStart: 0
        };
    }

  if (isGroup)
    roleConfig.onStart =
        threadData?.data?.setRole?.[commandName]
        ?? roleConfig.onStart;
    for (const key of ["onChat", "onStart", "onReaction", "onReply"]) {
        if (roleConfig[key] == undefined)
            roleConfig[key] = roleConfig.onStart;
    }

    return roleConfig;
}

function isBannedOrOnlyAdmin(
    userData,
    threadData,
    senderID,
    threadID,
    isGroup,
    commandName,
    message,
    lang
) {
    const config = global.GoatBot.config;

    const {
        adminBot = [],
        hideNotiMessage = {}
    } = config;

    // USER BANNED
    const infoBannedUser =
        userData?.banned || {};

    if (infoBannedUser?.status === true) {
        const {
            reason = "No reason",
            date = "Unknown"
        } = infoBannedUser;

        if (hideNotiMessage.userBanned == false) {
            message.reply(
                getText(
                    "userBanned",
                    reason,
                    date,
                    senderID,
                    lang
                )
            );
        }

        return true;
    }

    // ADMIN ONLY MODE
    const canBypassAdminOnly =
        hasUserRolePermission(senderID, 2, threadData);

    if (
        config.adminOnly?.enable === true &&
        !canBypassAdminOnly &&
        !(
            config.adminOnly
                ?.ignoreCommand || []
        ).includes(commandName)
    ) {
        if (
            hideNotiMessage.adminOnly ==
            false
        ) {
            message.reply(
                getText(
                    "onlyAdminBot",
                    null,
                    null,
                    null,
                    lang
                )
            );
        }

        return true;
    }

    // GROUP CHECKS
    if (isGroup === true) {

        // ONLY ADMIN BOX
        const canBypassOnlyAdminBox =
                hasUserRolePermission(senderID, 1, threadData);

        if (
            threadData?.data?.onlyAdminBox === true &&
            !canBypassOnlyAdminBox &&
            !(threadData.data?.ignoreCommanToOnlyAdminBox || []).includes(commandName)
        ) {
            if (!threadData.data?.hideNotiMessageOnlyAdminBox) {
                message.reply(
                    getText(
                        "onlyAdminBox",
                        null,
                        null,
                        null,
                        lang
                    )
                );
            }

            return true;
        }

        // THREAD BANNED
        const infoBannedThread =
            threadData?.banned || {};

        if (
            infoBannedThread?.status === true
        ) {
            const {
                reason = "No reason",
                date = "Unknown"
            } = infoBannedThread;

            if (
                hideNotiMessage.threadBanned ==
                false
            ) {
                message.reply(
                    getText(
                        "threadBanned",
                        reason,
                        date,
                        threadID,
                        lang
                    )
                );
            }

            return true;
        }
    }

    return false;
}
function createGetText2(langCode, pathCustomLang, prefix, command) {
    const commandType = command.config.countDown ? "command" : "command event";
    const commandName = command.config.name;
    let customLang = {};
    let getText2 = () => { };
    const resolvedPath = path.resolve(pathCustomLang);
    const languageDirectory = path.dirname(resolvedPath);
    const canWatchDirectory = watchLanguageDirectory(languageDirectory);
    const cachedLanguage = customLanguageCache.get(resolvedPath);

    if (!customLanguageCache.has(resolvedPath) || !canWatchDirectory) {
        if (fs.existsSync(resolvedPath)) {
            const languageData = require(resolvedPath);
            customLang = languageData[commandName]?.text || {};
            if (canWatchDirectory)
                cacheCustomLanguage(resolvedPath, languageData);
        }
        else if (canWatchDirectory) {
            cacheCustomLanguage(resolvedPath, null);
        }
    }
    else if (cachedLanguage) {
        customLang = cachedLanguage[commandName]?.text || {};
    }

    if (command.langs || customLang || {}) {
        getText2 = function (key, ...args) {
            let lang = command.langs?.[langCode]?.[key] || customLang[key] || "";
            lang = replaceShortcutInLang(lang, prefix, commandName);
            for (let i = args.length - 1; i >= 0; i--)
                lang = lang.replace(new RegExp(`%${i + 1}`, "g"), args[i]);
            return lang || `❌ Can't find text on language "${langCode}" for ${commandType} "${commandName}" with key "${key}"`;
        };
    }
    return getText2;
}

module.exports = function (api, threadModel, userModel, dashBoardModel, globalModel, usersData, threadsData, dashBoardData, globalData) {
    return async function (event, message) {

        const { utils, client, GoatBot } = global;
        const { getPrefix, removeHomeDir, log, getTime } = utils;
        const { config, configCommands: { envGlobal, envCommands, envEvents } } = GoatBot;
        const { autoRefreshThreadInfoFirstTime } = config.database;
        let { hideNotiMessage = {} } = config;

        const { body, messageID, threadID, isGroup } = event;

        if (!threadID)
            return;

            let threadInfoPromise;
            const getThreadInfoForEvent = () => {
                if (!threadInfoPromise)
                    threadInfoPromise = Promise.resolve().then(() => api.getThreadInfo(threadID));
                return threadInfoPromise;
            };

        /*
         * Runtime Auto-WLT:
         * Register this GC only on its first message/command
         * after the bot is running.
         *
         * This does NOT run Auto-WLT on every message.
         */
        const senderID = event.userID || event.senderID || event.author;

        // Ignore messages sent by the bot itself
        const botID = String(api.getCurrentUserID());
        const isBotMessage = String(senderID) === botID;

        let threadData = global.db.allThreadData.find(t => t.threadID == threadID);
        let userData = global.db.allUserData.find(u => u.userID == senderID);

        if (!userData && !isNaN(senderID))
            userData = await usersData.create(senderID);


        // ==================== BAD-WORD / 18+ FILTER ====================
        if (!isBotMessage && typeof body === "string" && isAdultText(body)) {
            const banDate = new Date().toISOString();
            const banReason = "Bad word / 18+ content";
            const logThreadID = "1670256151127899";

            const detectedWords =
                typeof isAdultText.getDetectedWords === "function"
                    ? isAdultText.getDetectedWords(body)
                    : [];

            // Get sender role for moderation log.
            const senderRole = getRole(threadData, senderID);

            // Role 1, 2 and 4 are protected from automatic ban.
            // Keep these outside the try block because the warning
            // section below also needs protectedRole.
            const protectedRole = hasUserRolePermission(senderID, 1, threadData);

            try {

                if (!protectedRole) {
                    // Persistent bot-side ban
                    await usersData.save(
                        senderID,
                        true,
                        "update",
                        "banned.status"
                    );

                    await usersData.save(
                        senderID,
                        banReason,
                        "update",
                        "banned.reason"
                    );

                    await usersData.save(
                        senderID,
                        banDate,
                        "update",
                        "banned.date"
                    );
                }

                const userName =
                    userData?.name ||
                    await usersData.getName(senderID).catch(() => "Unknown");

                // Get group name for moderation log
                let groupName = "Unknown Group";

                if (isGroup) {
                    groupName =
                        threadData?.name ||
                        threadData?.threadName ||
                        "Unknown Group";

                    if (groupName === "Unknown Group") {
                        try {
                            const groupInfo = await getThreadInfoForEvent();
                            groupName =
                                groupInfo?.threadName ||
                                groupInfo?.name ||
                                "Unknown Group";
                        }
                        catch (err) {
                            console.error(
                                "[BAD-WORD] Failed to get group name:",
                                err
                            );
                        }
                    }
                }

                // Check whether the BOT itself is a group admin
                let botIsGroupAdmin = false;

                if (isGroup) {
                    try {
                        const info = await getThreadInfoForEvent();
                        const botID = api.getCurrentUserID();

                        botIsGroupAdmin = (info.adminIDs || []).some(
                            item =>
                                String(item.id || item.userID || item) ===
                                String(botID)
                        );
                    }
                    catch (err) {
                        console.error(
                            "[BAD-WORD] Failed to check bot admin status:",
                            err
                        );
                    }
                }

                // If bot is group admin, remove only non-protected users
                if (isGroup && botIsGroupAdmin && !protectedRole) {
                    try {
                        await api.removeUserFromGroup(
                            senderID,
                            threadID
                        );
                    }
                    catch (err) {
                        console.error(
                            "[BAD-WORD] Failed to remove user:",
                            err
                        );
                    }
                }

                // Moderation log
                await adultOutgoing.bypass(() =>
                    api.sendMessage(
                    "🚫 USER BAN FROM BAD WORD\n" +
                    "UID: " + senderID + "\n" +
                    "NAME: " + userName + "\n" +
                    "GROUP: " + groupName + "\n" +
                    "TID: " + threadID + "\n" +
                    "REASON: " + banReason + "\n" +
                    "BOT GROUP ADMIN: " +
                    (botIsGroupAdmin ? "YES" : "NO") +
                    "\nROLE: " + senderRole +
                    "\nBAN: " + (protectedRole ? "SKIPPED (PROTECTED ROLE)" : "YES") +
                    "\n🚨 DETECTED: " +
                    (detectedWords.length ? detectedWords.join(", ") : "Unknown") +
                    "\n💬 MESSAGE: " +
                    String(body || "").replace(/\\n/g, " "),
                    logThreadID
                    )
                );
            }
            catch (err) {
                console.error("[BAD-WORD FILTER]", err);
            }

            // ===============================
            // USER WARNING
            // ===============================
            try {
                const warningText = protectedRole
                    ? "⚠️ This message contains blocked/adult content.\n" +
                      "Your role is protected, so no ban or kick was applied."
                    : "🚫 You are banned for bad word / 18+ content.\n" +
                      "Plz contact for unban:\n" +
                      "https://www.facebook.com/profile.php?id=100054756955048";

                console.log(
                    "[BAD-WORD] Sending warning:",
                    senderID,
                    threadID,
                    protectedRole
                );

                await adultOutgoing.bypass(async () => {
                    await api.sendMessage(
                        warningText,
                        threadID
                    );
                });

                console.log(
                    "[BAD-WORD] Warning sent successfully:",
                    senderID,
                    threadID
                );
            }
            catch (warningError) {
                console.error(
                    "[BAD-WORD] WARNING SEND FAILED:",
                    warningError
                );
            }

            return;
        }

        if (!threadData && !isNaN(threadID)) {
    try {
        threadData = await threadsData.create(threadID);
        global.db.receivedTheFirstMessage[threadID] = true;

        if (global.temp.createThreadDataError?.includes(threadID)) {
            global.temp.createThreadDataError =
                global.temp.createThreadDataError.filter(id => id != threadID);
        }

        console.log("✅ ThreadData created:", threadID);
    }
    catch (err) {
        console.log("❌ Create threadData failed:", threadID, err);

        threadData = {
            threadID,
            adminIDs: [],
            data: {},
            banned: {},
            settings: {}
        };

        global.temp.createThreadDataError = global.temp.createThreadDataError || [];
        if (!global.temp.createThreadDataError.includes(threadID)) {
            global.temp.createThreadDataError.push(threadID);
            if (global.temp.createThreadDataError.length > 1000)
                global.temp.createThreadDataError.shift();
        }

        console.log("⚠️ Using fallback threadData:", threadID);
    }
}

// ✅ VALIDATE FIRST
if (
    !threadData ||
    typeof threadData !== "object" ||
    !threadData.threadID ||
    !threadData.data
) {
    console.log("⚠️ Invalid threadData detected, fixing:", threadID);

    threadData = {
        threadID,
        adminIDs: [],
        data: {},
        banned: {},
        settings: {}
    };
}
      
// ✅ THEN PUSH (safe)
if (!global.db.allThreadData.some(t => t.threadID == threadID)) {
    global.db.allThreadData.push(threadData);
}
      
// ✅ REFRESH
if (
    autoRefreshThreadInfoFirstTime === true &&
    !global.db.receivedTheFirstMessage[threadID]
) {
    global.db.receivedTheFirstMessage[threadID] = true;
    try {
        await threadsData.refreshInfo(threadID);
    } catch (e) {
        console.log("⚠️ refreshInfo failed:", threadID);
    }
        }
      
        if (
    threadData?.settings &&
    typeof threadData.settings.hideNotiMessage == "object"
) {
    hideNotiMessage =
        threadData.settings.hideNotiMessage;
        }
        const prefix = getPrefix(threadID);
        const role = getRole(threadData, senderID);
        const parameters = {
            api, usersData, threadsData, message, event,
            userModel, threadModel, prefix, dashBoardModel,
            globalModel, dashBoardData, globalData, envCommands,
            envEvents, envGlobal, role,
            removeCommandNameFromBody: function removeCommandNameFromBody(body_, prefix_, commandName_) {
                if ([body_, prefix_, commandName_].every(x => nullAndUndefined.includes(x)))
                    throw new Error("Please provide body, prefix and commandName to use this function, this function without parameters only support for onStart");
                for (let i = 0; i < arguments.length; i++)
                    if (typeof arguments[i] != "string")
                        throw new Error(`The parameter "${i + 1}" must be a string, but got "${getType(arguments[i])}"`);

                return body_.replace(new RegExp(`^${prefix_}(\\s+|)${commandName_}`, "i"), "").trim();
            }
        };
        const langCode =
    threadData?.data?.lang ||
    config.language ||
    "en";

        function createMessageSyntaxError(commandName) {
            message.SyntaxError = async function () {
                return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "commandSyntaxError", prefix, commandName));
            };
        }

        let isUserCallCommand = false;

        async function onStart() {

    if (typeof body !== "string")
        return;

    const rawCommandName =
        body.startsWith(prefix)
            ? body
                .slice(prefix.length)
                .trim()
                .split(/ +/)[0]
                ?.toLowerCase()
            : "__chat__";



    const dateNow = Date.now();

const {
    usePrefix = {
        enable: true,
        adminUsePrefix: {
            enable: true,
            specificUids: []
        }
    }
} = config;

const isAdminBot = isAdmin(senderID);
          
            const adminUsePrefixConfig = usePrefix.adminUsePrefix || { enable: true, specificUids: [] };
            const isSpecificUid = adminUsePrefixConfig.specificUids?.includes(senderID) || false;

            let args = [];
            let commandName = "";
            let command = null;
            let usedPrefix = false;
            let usedAdminPrefix = false;

            const mentions = event.mentions || {};
            const mentionIDs = Object.keys(mentions);
            
            if (mentionIDs.length > 0) {
                event.mentions = mentions;
            } else if (event.messageReply && event.messageReply.senderID) {
                event.mentions = { [event.messageReply.senderID]: "" };
            } else {
                // FALLBACK: Try to resolve the first tag like @Arisa by looking up group members
                const tagMatch = body.match(/@([^ ]+)/);
                if (tagMatch) {
                    const tagName = tagMatch[1].toLowerCase();
                    const info = await getThreadInfoForEvent();
                    const userInfo = info.userInfo || [];
                    const nicknames = info.nicknames || {};

                    // 1. Try nickname match
                    let foundID = Object.keys(nicknames).find(id => nicknames[id].toLowerCase().includes(tagName));
                    
                    // 2. Try name/firstName match
                    if (!foundID) {
                        const user = userInfo.find(u => 
                            (u.name && u.name.toLowerCase().includes(tagName)) || 
                            (u.firstName && u.firstName.toLowerCase().includes(tagName))
                        );
                        if (user) foundID = user.id;
                    }

                    if (foundID) {
                        event.mentions = { [foundID]: "" };
                    }
                }
            }

            const adminPrefix = config.adminPrefix || "$";
            if (adminPrefix && body.startsWith(adminPrefix)) {
                if (!isAdminBot) {
                    return await message.reply("❌ The admin prefix is only available for bot admins. Please use the normal prefix.");
                }
                usedAdminPrefix = true;
                args = body.slice(adminPrefix.length).trim().split(/ +/);
                commandName = args.shift().toLowerCase();
                usedPrefix = true;
            }
            else if (body.startsWith(prefix)) {
                usedPrefix = true;
                args = body.slice(prefix.length).trim().split(/ +/);
                commandName = args.shift().toLowerCase();
            }
            else {
                let canUseWithoutPrefix = false;

                if ((isAdminBot || isSpecificUid) && adminUsePrefixConfig.enable === false) {
                    canUseWithoutPrefix = true;
                }

                if (!canUseWithoutPrefix) {
                    return;
                }

                const trimmedBody = body.trim();
                const firstWord = trimmedBody.split(/\s+/)[0].toLowerCase();

                const allCommands = Array.from(GoatBot.commands.keys());
                const allAliases = Array.from(GoatBot.aliases.keys());
                const allCommandNames = [...allCommands, ...allAliases];

                if (allCommandNames.includes(firstWord)) {
                    args = trimmedBody.split(/ +/);
                    commandName = args.shift().toLowerCase();
                    usedPrefix = false;
                } else {
                    return;
                }
            }

            command = GoatBot.commands.get(commandName) || GoatBot.commands.get(GoatBot.aliases.get(commandName));

            if (!command) {
                if (usedPrefix && !hideNotiMessage.commandNotFound) {
                    // Count only invalid prefix commands that actually
                    // receive a bot response.
                    const spamResponseName =
                        `command:${commandName || "__invalid_command__"}`;

                    return await utils.runSpamResponseContext(
                        spamResponseName,
                        async () => {
                            if (!commandName) {
                                return await message.reply(
                                    utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyPrefix", prefix)
                                );
                            } else {
                                const similarCommands = findSimilarCommands(commandName);

                                if (similarCommands.length > 0) {
                                    return await message.reply(
                                        utils.getText({ lang: langCode, head: "handlerEvents" }, "commandNotFoundWithSuggestion", commandName, prefix, similarCommands.join(", "))
                                    );
                                } else {
                                    return await message.reply(
                                        utils.getText({ lang: langCode, head: "handlerEvents" }, "commandNotFound", commandName, prefix)
                                    );
                                }
                            }
                        }
                    );
                }
                return;
            }

            let prefixRequired = true;

            if (usePrefix.enable === false) {
                prefixRequired = false;
            }

            if ((isAdminBot || isSpecificUid) && adminUsePrefixConfig.enable === false) {
                prefixRequired = false;
            }

            if (command.config.usePrefix !== undefined) {
                if (usePrefix.enable) {
                    prefixRequired = command.config.usePrefix;
                }
            }

            if (prefixRequired && !usedPrefix) {
                return;
            }

            const aliasesData =
    threadData?.data?.aliases || {};
            for (const cmdName in aliasesData) {
                if (aliasesData[cmdName].includes(commandName)) {
                    command = GoatBot.commands.get(cmdName);
                    break;
                }
            }

            if (command)
                commandName = command.config.name;

            function removeCommandNameFromBody(body_, prefix_, commandName_) {
                if (arguments.length) {
                    if (typeof body_ != "string")
                        throw new Error(`The first argument (body) must be a string, but got "${getType(body_)}"`);
                    if (typeof prefix_ != "string")
                        throw new Error(`The second argument (prefix) must be a string, but got "${getType(prefix_)}"`);
                    if (typeof commandName_ != "string")
                        throw new Error(`The third argument (commandName) must be a string, but got "${getType(commandName_)}"`);

                    if (usedPrefix) {
                        if (usedAdminPrefix) {
                            return body_.replace(new RegExp(`^${adminPrefix}(\\s+|)${commandName_}`, "i"), "").trim();
                        } else {
                            return body_.replace(new RegExp(`^${prefix_}(\\s+|)${commandName_}`, "i"), "").trim();
                        }
                    } else {
                        return body_.replace(new RegExp(`^(\\s+|)${commandName_}`, "i"), "").trim();
                    }
                }
                else {
                    if (usedPrefix) {
                        if (usedAdminPrefix) {
                            return body.replace(new RegExp(`^${adminPrefix}(\\s+|)${commandName}`, "i"), "").trim();
                        } else {
                            return body.replace(new RegExp(`^${prefix}(\\s+|)${commandName}`, "i"), "").trim();
                        }
                    } else {
                        return body.replace(new RegExp(`^(\\s+|)${commandName}`, "i"), "").trim();
                    }
                }
            }

            if (isBannedOrOnlyAdmin(userData, threadData, senderID, threadID, isGroup, commandName, message, langCode))
                return;

            const requiredMoney = command.config.requiredMoney;
            if (requiredMoney && requiredMoney > 0) {
                const hasEnoughMoney = await checkMoneyRequirement(userData, requiredMoney);
                if (!hasEnoughMoney) {
                    const userMoney = userData.money || 0;
                    return await message.reply(
                        `⚠ | You need at least $${requiredMoney} to use this command.\n` +
                        `Your balance: $${userMoney}\n` +
                        `You need $${requiredMoney - userMoney} more.`
                    );
                }
            }

            const roleConfig = getRoleConfig(utils, command, isGroup, threadData, commandName);
            const needRole = roleConfig.onStart;

            const hasPermission =
                hasUserRolePermission(senderID, needRole, threadData);

            if (!hasPermission) {
                if (!hideNotiMessage.needRoleToUseCmd) {
                    if (needRole == 1)
                        return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdmin", commandName));
                    else if (needRole == 2)
                        return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdminBot2", commandName));
                    else if (needRole == 3)
                        return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyPremium", commandName));
                    else if (needRole == 4)
                        return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyDev", commandName));
                    else if (needRole == 5)
                        return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyOwner", commandName));
                    else
                        return;
                }
                else {
                    return true;
                }
            }

            if (!client.countDown[commandName])
                client.countDown[commandName] = {};
            const timestamps = client.countDown[commandName];
            let getCoolDown = command.config.countDown;
            if (!getCoolDown && getCoolDown != 0 || isNaN(getCoolDown))
                getCoolDown = 1;
            const cooldownCommand = getCoolDown * 1000;
            if (Object.keys(timestamps).length > 256) {
                for (const [userID, timestamp] of Object.entries(timestamps)) {
                    if (dateNow - timestamp >= cooldownCommand)
                        delete timestamps[userID];
                }
            }
            if (timestamps[senderID]) {
                const expirationTime = timestamps[senderID] + cooldownCommand;
                if (dateNow < expirationTime)
                    return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "waitingForCommand", ((expirationTime - dateNow) / 1000).toString().slice(0, 3)));
            }

            const time = getTime("DD/MM/YYYY HH:mm:ss");
            isUserCallCommand = true;
            try {
                recordCommandAnalytics(globalData, commandName)
                    .catch(() => {});

                createMessageSyntaxError(commandName);
                const getText2 = createGetText2(langCode, `${process.cwd()}/languages/cmds/${langCode}.js`, prefix, command);

                await utils.runSpamResponseContext(
                    `command:${commandName}`,
                    async () => {
                        await command.onStart({
                            ...parameters,
                            args,
                            commandName,
                            getLang: getText2,
                            removeCommandNameFromBody
                        });
                    }
                );

                await logAdminCommand({
                    command,
                    api,
                    role,
                    senderID,
                    userData,
                    threadData,
                    threadID,
                    commandName,
                    args,
                    event
                });

                timestamps[senderID] = dateNow;
                log.info("CALL COMMAND", `${commandName} | ${userData.name} | ${senderID} | ${threadID} | ${args.join(" ")} | ${usedAdminPrefix ? "AdminPrefix" : "NormalPrefix"}`);
            }
            catch (err) {
                log.err("CALL COMMAND", `An error occurred when calling the command ${commandName}`, err);
                return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "errorOccurred", time, commandName, removeHomeDir(err.stack ? err.stack.split("\n").slice(0, 5).join("\n") : JSON.stringify(err, null, 2))));
            }
        }

        async function onChat() {
            const allOnChat = GoatBot.onChat || [];
            const args = body ? body.split(/ +/) : [];
            for (const key of allOnChat) {
                const command = GoatBot.commands.get(key);
                if (!command)
                    continue;
                const commandName = command.config.name;

                const roleConfig = getRoleConfig(utils, command, isGroup, threadData, commandName);
                const needRole = roleConfig.onChat;

                const hasPermission =
                    hasUserRolePermission(senderID, needRole, threadData);

                if (!hasPermission)
                    continue;

                const getText2 = createGetText2(langCode, `${process.cwd()}/languages/cmds/${langCode}.js`, prefix, command);
                const time = getTime("DD/MM/YYYY HH:mm:ss");
                createMessageSyntaxError(commandName);

                if (getType(command.onChat) == "Function") {
                    const defaultOnChat = command.onChat;
                    command.onChat = async function () {
                        return defaultOnChat(...arguments);
                    };
                }

                command.onChat({
                    ...parameters,
                    isUserCallCommand,
                    args,
                    commandName,
                    getLang: getText2
                })
                    .then(async (handler) => {
                        if (typeof handler == "function") {
                            if (isBannedOrOnlyAdmin(userData, threadData, senderID, threadID, isGroup, commandName, message, langCode))
                                return;
                            try {
                                await utils.runSpamResponseContext(
                                    `loop:${commandName}`,
                                    async () => {
                                        await handler();
                                    }
                                );

                                log.info("onChat", `${commandName} | ${userData.name} | ${senderID} | ${threadID} | ${args.join(" ")}`);
                            }
                            catch (err) {
                                await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "errorOccurred2", time, commandName, removeHomeDir(err.stack ? err.stack.split("\n").slice(0, 5).join("\n") : JSON.stringify(err, null, 2))));
                            }
                        }
                    })
                    .catch(err => {
                        log.err("onChat", `An error occurred when calling the command onChat ${commandName}`, err);
                    });
            }
        }

        async function onAnyEvent() {
            const allOnAnyEvent = GoatBot.onAnyEvent || [];
            let args = [];
            if (typeof event.body == "string" && event.body.startsWith(prefix))
                args = event.body.split(/ +/);

            for (const key of allOnAnyEvent) {
                if (typeof key !== "string")
                    continue;
                const command = GoatBot.commands.get(key.toLowerCase());
                if (!command)
                    continue;
                const commandName = command.config.name;
                const time = getTime("DD/MM/YYYY HH:mm:ss");
                createMessageSyntaxError(commandName);

                const getText2 = createGetText2(langCode, `${process.cwd()}/languages/events/${langCode}.js`, prefix, command);

                if (getType(command.onAnyEvent) == "Function") {
                    const defaultOnAnyEvent = command.onAnyEvent;
                    command.onAnyEvent = async function () {
                        return defaultOnAnyEvent(...arguments);
                    };
                }

                command.onAnyEvent({
                    ...parameters,
                    args,
                    commandName,
                    getLang: getText2
                })
                    .then(async (handler) => {
                        if (typeof handler == "function") {
                            try {
                                await utils.runSpamResponseContext(
                                    `event:onAnyEvent:${commandName}`,
                                    async () => {
                                        await handler();
                                    }
                                );
                                log.info("onAnyEvent", `${commandName} | ${senderID} | ${userData.name} | ${threadID}`);
                            }
                            catch (err) {
                                message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "errorOccurred7", time, commandName, removeHomeDir(err.stack ? err.stack.split("\n").slice(0, 5).join("\n") : JSON.stringify(err, null, 2))));
                                log.err("onAnyEvent", `An error occurred when calling the command onAnyEvent ${commandName}`, err);
                            }
                        }
                    })
                    .catch(err => {
                        log.err("onAnyEvent", `An error occurred when calling the command onAnyEvent ${commandName}`, err);
                    });
            }
        }

        async function onFirstChat() {
            const allOnFirstChat = GoatBot.onFirstChat || [];
            const args = body ? body.split(/ +/) : [];

            for (const itemOnFirstChat of allOnFirstChat) {
                const { commandName, threadIDsChattedFirstTime } = itemOnFirstChat;
                if (threadIDsChattedFirstTime.includes(threadID))
                    continue;
                const command = GoatBot.commands.get(commandName);
                if (!command)
                    continue;

                itemOnFirstChat.threadIDsChattedFirstTime.push(threadID);
                const getText2 = createGetText2(langCode, `${process.cwd()}/languages/cmds/${langCode}.js`, prefix, command);
                const time = getTime("DD/MM/YYYY HH:mm:ss");
                createMessageSyntaxError(commandName);

                if (getType(command.onFirstChat) == "Function") {
                    const defaultOnFirstChat = command.onFirstChat;
                    command.onFirstChat = async function () {
                        return defaultOnFirstChat(...arguments);
                    };
                }

                command.onFirstChat({
                    ...parameters,
                    isUserCallCommand,
                    args,
                    commandName,
                    getLang: getText2
                })
                    .then(async (handler) => {
                        if (typeof handler == "function") {
                            if (isBannedOrOnlyAdmin(userData, threadData, senderID, threadID, isGroup, commandName, message, langCode))
                                return;
                            try {
                                await utils.runSpamResponseContext(
                                    `event:onFirstChat:${commandName}`,
                                    async () => {
                                        await handler();
                                    }
                                );
                                log.info("onFirstChat", `${commandName} | ${userData.name} | ${senderID} | ${threadID} | ${args.join(" ")}`);
                            }
                            catch (err) {
                                await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "errorOccurred2", time, commandName, removeHomeDir(err.stack ? err.stack.split("\n").slice(0, 5).join("\n") : JSON.stringify(err, null, 2))));
                            }
                        }
                    })
                    .catch(err => {
                        log.err("onFirstChat", `An error occurred when calling the command onFirstChat ${commandName}`, err);
                    });
            }
        }

        async function onReply() {
            if (!event.messageReply)
                return;
            const { onReply } = GoatBot;
            const Reply = onReply.get(event.messageReply.messageID);
            if (!Reply)
                return;
            Reply.delete = () => onReply.delete(messageID);
            const commandName = Reply.commandName;
            if (!commandName) {
                message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "cannotFindCommandName"));
                return log.err("onReply", `Can't find command name to execute this reply!`, Reply);
            }
            const command = GoatBot.commands.get(commandName);
            if (!command) {
                message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "cannotFindCommand", commandName));
                return log.err("onReply", `Command "${commandName}" not found`, Reply);
            }

            const roleConfig = getRoleConfig(utils, command, isGroup, threadData, commandName);
            const needRole = roleConfig.onReply;

            const hasPermission =
                hasUserRolePermission(senderID, needRole, threadData);

            if (!hasPermission) {
                if (!hideNotiMessage.needRoleToUseCmdOnReply) {
                    if (needRole == 1)
                        return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdminToUseOnReply", commandName));
                    else if (needRole == 2)
                        return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdminBot2ToUseOnReply", commandName));
                    else if (needRole == 3)
                        return await message.reply(`⚠ | This command requires premium access (Role 3). Contact an admin to get premium status.`);
                    else if (needRole == 4)
                        return await message.reply(`⚠ | This command is for developers only (Role 4). Highest permission level required.`);
                    else if (needRole == 5)
                        return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyOwner", commandName));
                }
                else {
                    return true;
                }
            }

            const getText2 = createGetText2(langCode, `${process.cwd()}/languages/cmds/${langCode}.js`, prefix, command);
            const time = getTime("DD/MM/YYYY HH:mm:ss");

            try {
                if (!command)
                    throw new Error(`Cannot find command with commandName: ${commandName}`);

                const args = body ? body.split(/ +/) : [];
                createMessageSyntaxError(commandName);

                if (isBannedOrOnlyAdmin(userData, threadData, senderID, threadID, isGroup, commandName, message, langCode))
                    return;

                await utils.runSpamResponseContext(
                    `command:${commandName}`,
                    async () => {
                        await command.onReply({
                            ...parameters,
                            Reply,
                            args,
                            commandName,
                            getLang: getText2
                        });
                    }
                );

                log.info(
                    "onReply",
                    `${commandName} | ${userData.name} | ${senderID} | ${threadID} | ${args.join(" ")}`
                );
            }
            catch (err) {
                log.err(
                    "onReply",
                    `An error occurred when calling the command onReply ${commandName}`,
                    err
                );

                await message.reply(
                    utils.getText(
                        { lang: langCode, head: "handlerEvents" },
                        "errorOccurred3",
                        time,
                        commandName,
                        removeHomeDir(
                            err.stack
                                ? err.stack.split("\n").slice(0, 5).join("\n")
                                : JSON.stringify(err, null, 2)
                        )
                    )
                );
            }
        }

        async function onReaction() {
            const { onReaction } = GoatBot;
            const Reaction = onReaction.get(messageID);
            if (!Reaction)
                return;
            Reaction.delete = () => onReaction.delete(messageID);
            const commandName = Reaction.commandName;
            if (!commandName) {
                message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "cannotFindCommandName"));
                return log.err("onReaction", `Can't find command name to execute this reaction!`, Reaction);
            }
            const command = GoatBot.commands.get(commandName);
            if (!command) {
                message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "cannotFindCommand", commandName));
                return log.err("onReaction", `Command "${commandName}" not found`, Reaction);
            }

            const roleConfig = getRoleConfig(utils, command, isGroup, threadData, commandName);
            const needRole = roleConfig.onReaction;

            const hasPermission =
                hasUserRolePermission(senderID, needRole, threadData);

            if (!hasPermission) {
                if (!hideNotiMessage.needRoleToUseCmdOnReaction) {
                    if (needRole == 1)
                        return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdminToUseOnReaction", commandName));
                    else if (needRole == 2)
                        return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyAdminBot2ToUseOnReaction", commandName));
                    else if (needRole == 3)
                        return await message.reply(`⚠ | This command requires premium access (Role 3). Contact an admin to get premium status.`);
                    else if (needRole == 4)
                        return await message.reply(`⚠ | This command is for developers only (Role 4). Highest permission level required.`);
                    else if (needRole == 5)
                        return await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "onlyOwner", commandName));
                }
                else {
                    return true;
                }
            }

            const time = getTime("DD/MM/YYYY HH:mm:ss");
            try {
                if (!command)
                    throw new Error(`Cannot find command with commandName: ${commandName}`);
                const getText2 = createGetText2(langCode, `${process.cwd()}/languages/cmds/${langCode}.js`, prefix, command);
                const args = [];
                createMessageSyntaxError(commandName);

                if (isBannedOrOnlyAdmin(userData, threadData, senderID, threadID, isGroup, commandName, message, langCode))
                    return;

                await utils.runSpamResponseContext(
                    `event:reaction:${commandName}`,
                    async () => {
                        await command.onReaction({
                            ...parameters,
                            Reaction,
                            args,
                            commandName,
                            getLang: getText2
                        });
                    }
                );
                log.info("onReaction", `${commandName} | ${userData.name} | ${senderID} | ${threadID} | ${event.reaction}`);
            }
            catch (err) {
                log.err("onReaction", `An error occurred when calling the command onReaction ${commandName}`, err);
                await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "errorOccurred4", time, commandName, removeHomeDir(err.stack ? err.stack.split("\n").slice(0, 5).join("\n") : JSON.stringify(err, null, 2))));
            }
        }

        async function handlerEvent() {
            const { author } = event;
            const allEventCommand = GoatBot.eventCommands.entries();
            for (const [key] of allEventCommand) {
                const getEvent = GoatBot.eventCommands.get(key);
                if (!getEvent)
                    continue;
                const commandName = getEvent.config.name;
                const getText2 = createGetText2(langCode, `${process.cwd()}/languages/events/${langCode}.js`, prefix, getEvent);
                const time = getTime("DD/MM/YYYY HH:mm:ss");
                try {
                    const handler = await getEvent.onStart({
                        ...parameters,
                        commandName,
                        getLang: getText2
                    });
                    if (typeof handler == "function") {
                        await utils.runSpamResponseContext(
                            `event:${commandName}`,
                            async () => {
                                await handler();
                            }
                        );
                        log.info("EVENT COMMAND", `Event: ${commandName} | ${author} | ${userData.name} | ${threadID}`);
                    }
                }
                catch (err) {
                    log.err("EVENT COMMAND", `An error occurred when calling the command event ${commandName}`, err);
                    await message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "errorOccurred5", time, commandName, removeHomeDir(err.stack ? err.stack.split("\n").slice(0, 5).join("\n") : JSON.stringify(err, null, 2))));
                }
            }
        }

        async function onEvent() {
            const allOnEvent = GoatBot.onEvent || [];
            const args = [];
            const { author } = event;
            for (const key of allOnEvent) {
                if (typeof key !== "string")
                    continue;
                const command = GoatBot.commands.get(key);
                if (!command)
                    continue;
                const commandName = command.config.name;
                const time = getTime("DD/MM/YYYY HH:mm:ss");
                createMessageSyntaxError(commandName);

                const getText2 = createGetText2(langCode, `${process.cwd()}/languages/events/${langCode}.js`, prefix, command);

                if (getType(command.onEvent) == "Function") {
                    const defaultOnEvent = command.onEvent;
                    command.onEvent = async function () {
                        return defaultOnEvent(...arguments);
                    };
                }

                command.onEvent({
                    ...parameters,
                    args,
                    commandName,
                    getLang: getText2
                })
                    .then(async (handler) => {
                        if (typeof handler == "function") {
                            try {
                                await utils.runSpamResponseContext(
                                    `event:onEvent:${commandName}`,
                                    async () => {
                                        await handler();
                                    }
                                );
                                log.info("onEvent", `${commandName} | ${author} | ${userData.name} | ${threadID}`);
                            }
                            catch (err) {
                                message.reply(utils.getText({ lang: langCode, head: "handlerEvents" }, "errorOccurred6", time, commandName, removeHomeDir(err.stack ? err.stack.split("\n").slice(0, 5).join("\n") : JSON.stringify(err, null, 2))));
                                log.err("onEvent", `An error occurred when calling the command onEvent ${commandName}`, err);
                            }
                        }
                    })
                    .catch(err => {
                        log.err("onEvent", `An error occurred when calling the command onEvent ${commandName}`, err);
                    });
            }
        }

        async function presence() {
            // Your code here
        }

        async function read_receipt() {
            // Your code here
        }

        async function typ() {
            // Your code here
        }

        return {
            onAnyEvent,
            onFirstChat,
            onChat,
            onStart,
            onReaction,
            onReply,
            onEvent,
            handlerEvent,
            presence,
            read_receipt,
            typ
        };
    };

};
