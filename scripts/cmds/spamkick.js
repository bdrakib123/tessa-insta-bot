module.exports.config = {
  name: "spamkick",
  version: "3.0.0",
  role: 1,
  author: "Rakib",
  usePrefix: true,
  description: {
    en: "Auto kick spammer"
  },
  category: "group",
  guide: {
    en: "spamkick on/off/status"
  },
  countDown: 5
};

if (!global.antispam) {
  global.antispam = new Map();
}

function getThreadData(threadID) {
  if (!global.antispam.has(threadID)) {
    global.antispam.set(threadID, {
      enabled: true,
      users: {}
    });
  }

  return global.antispam.get(threadID);
}

module.exports.onChat = async ({
  api,
  event,
  usersData,
  commandName
}) => {
  const { senderID, threadID } = event;
  const threadInfo = getThreadData(threadID);

  if (threadInfo.enabled !== true) {
    return;
  }

  try {
    if (global.GoatBot && global.GoatBot.config) {
      const config = global.GoatBot.config;
      const adminBot = config.adminBot || [];
      const ownerBot = (config.ownerBot || []).map(String);

      if (
        adminBot.includes(senderID) ||
        ownerBot.includes(String(senderID))
      ) {
        return;
      }
    }
  } catch (err) {
    console.log(
      "SpamKick admin check error:",
      err.message
    );
  }

  if (!threadInfo.users[senderID]) {
    threadInfo.users[senderID] = {
      count: 1,
      time: Date.now(),
      kicking: false
    };
  } else {
    threadInfo.users[senderID].count++;
  }

  const userData = threadInfo.users[senderID];
  const timePassed = Date.now() - userData.time;
  const messages = userData.count;

  const timeLimit = 80000;
  const messageLimit = 14;

  if (timePassed > timeLimit) {
    threadInfo.users[senderID] = {
      count: 1,
      time: Date.now(),
      kicking: false
    };

    global.antispam.set(threadID, threadInfo);
    return;
  }

  if (
    messages > messageLimit &&
    timePassed < timeLimit
  ) {
    if (userData.kicking) {
      return;
    }

    userData.kicking = true;

    try {
      await new Promise((resolve, reject) => {
        api.removeUserFromGroup(
          senderID,
          threadID,
          err => {
            if (err) return reject(err);
            resolve();
          }
        );
      });

      let name = "User";

      try {
        name = await usersData.getName(senderID);
      } catch (err) {
        console.log(
          "SpamKick getName error:",
          err.message
        );
      }

      const info = await api.sendMessage(
        {
          body:
            `🚫 ${name} has been removed for spamming.\n` +
            `UID: ${senderID}\n` +
            `👉 React to add again.`
        },
        threadID
      );

      if (
        info &&
        info.messageID &&
        global.GoatBot &&
        global.GoatBot.onReaction
      ) {
        global.GoatBot.onReaction.set(
          info.messageID,
          {
            commandName,
            uid: senderID,
            messageID: info.messageID,
            threadID
          }
        );
      }

      console.log(
        `🚫 SpamKick: ${senderID} removed from ${threadID}`
      );

    } catch (err) {
      console.error(
        `❌ SpamKick failed for ${senderID}:`,
        err
      );
    }

    threadInfo.users[senderID] = {
      count: 1,
      time: Date.now(),
      kicking: false
    };

    global.antispam.set(threadID, threadInfo);
  }
};

module.exports.onReaction = async ({
  api,
  event,
  Reaction,
  role
}) => {
  const {
    uid,
    messageID,
    threadID: reactionThreadID
  } = Reaction;

  if (role < 1) {
    return;
  }

  const threadID =
    event.threadID || reactionThreadID;

  if (!uid || !threadID) {
    return;
  }

  try {
    await api.addUserToGroup(
      uid,
      threadID
    );

    if (messageID) {
      try {
        await api.unsendMessage(
          messageID,
          threadID
        );
      } catch (err) {
        console.error(
          "❌ SpamKick unsend failed:",
          err.message
        );
      }
    }

    const threadInfo =
      getThreadData(threadID);

    delete threadInfo.users[uid];

    global.antispam.set(
      threadID,
      threadInfo
    );

    console.log(
      `✅ SpamKick: ${uid} added back to ${threadID}`
    );

  } catch (err) {
    console.error(
      "❌ Failed to re-add user:",
      err.message
    );
  }
};

module.exports.onStart = async ({
  api,
  event,
  args
}) => {
  const threadID = event.threadID;
  const action =
    String(args[0] || "").toLowerCase();

  if (action === "on") {
    global.antispam.set(
      threadID,
      {
        enabled: true,
        users: {}
      }
    );

    return api.sendMessage(
      "✅ Spam kick is ON.",
      threadID
    );
  }

  if (action === "off") {
    global.antispam.set(
      threadID,
      {
        enabled: false,
        users: {}
      }
    );

    return api.sendMessage(
      "❌ Spam kick is OFF.\nBot will not kick spammers in this group.",
      threadID
    );
  }

  if (action === "status") {
    const data =
      getThreadData(threadID);

    return api.sendMessage(
      data.enabled
        ? "🟢 Spam kick is ON."
        : "🔴 Spam kick is OFF.",
      threadID
    );
  }

  return api.sendMessage(
    "⚙️ SpamKick\n\n" +
    "spamkick on\n" +
    "spamkick off\n" +
    "spamkick status",
    threadID
  );
};
