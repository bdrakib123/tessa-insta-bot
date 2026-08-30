const { getStreamsFromAttachment } = global.utils;
const mediaTypes = ["photo", "png", "animated_image", "video", "audio"];
const groupCache = {}; 

module.exports = {
config: {
name: "randomchat",
aliases: ["rchat"],
version: "1.0.0",
author: "Rakib",
countDown: 2,
role: { onStart: 4, onReply: 0 },
shortDescription: "rchat for all users with Expanded Group List",
category: "Communication",
guide: { en: "{pn} [Serial/TID] [Message] | {pn} list" }
},

onStart: async function ({ api, event, args, usersData, commandName }) {
const { threadID, messageID, senderID, attachments } = event;

// 1. Expanded List Option
if (args[0] === "list") {
try {
const list = await api.getThreadList(100, null, ["INBOX"]);
let msg = "┏━━━❰GROUP LIST❱━━━┓\n\n";
let count = 1;
groupCache[threadID] = {}; 

list.forEach(item => {
if (item.isGroup && item.threadID !== threadID) { 
msg += `${count}. 🏷️ ${item.name || "Unnamed Group"}\n🆔 ${item.threadID}\n\n`;
groupCache[threadID][count] = item.threadID; 
count++;
}
});

if (count === 1) return api.sendMessage("❌ No other groups found!", threadID, messageID);

msg += "┗━━━━━━━━━━━━┛\n💡 Usage: .rchat [Number] [Message]";
return api.sendMessage(msg, threadID, messageID);
} catch (err) {
return api.sendMessage("❌ Error: Could not fetch the group list.", threadID, messageID);
}
}

// 2. Send Rchat Message
let targetTID = args[0];
const content = args.slice(1).join(" ");

if (!targetTID || !content) {
return api.sendMessage("⚠️ Please provide a Serial Number or TID and a message.\nExample: .rchat 3 Hello", threadID, messageID);
}

// Serial Check
if (!isNaN(targetTID) && targetTID.length <= 3) {
if (groupCache[threadID] && groupCache[threadID][targetTID]) {
targetTID = groupCache[threadID][targetTID];
} else {
return api.sendMessage("❌ Serial number not found. Please run '.rchat list' first.", threadID, messageID);
}
}

const senderName = await usersData.getName(senderID);

const formMessage = {
body: `🔗 random connected group admin\n━━━━━━━━━━━━━━━━━━\n👤 From: ${senderName}\n💬 Message: ${content}\n━━━━━━━━━━━━━━━━━━\n(Reply to this message to send back!)`,
attachment: await getStreamsFromAttachment(
[...attachments, ...(event.messageReply?.attachments || [])]
.filter(item => mediaTypes.includes(item.type))
)
};

try {
api.sendMessage(formMessage, targetTID, (err, info) => {
if (err) return;
global.GoatBot.onReply.set(info.messageID, {
commandName,
targetMessageID: info.messageID,
backToTID: threadID,
backToMID: messageID
});
});
return api.sendMessage(`✅ Message sent successfully!`, threadID, messageID);
} catch (err) {
return api.sendMessage("❌ Error: Failed to send the message.", threadID, messageID);
}
},

onReply: async ({ api, event, Reply, usersData, commandName }) => {
const { threadID, messageID, senderID, body, attachments, messageReply } = event;
const senderName = await usersData.getName(senderID);

const sendToTID = (threadID == Reply.backToTID) ? (messageReply ? messageReply.threadID : Reply.targetMessageID) : Reply.backToTID;
const replyToMID = (threadID == Reply.backToTID) ? Reply.targetMessageID : Reply.backToMID;

const formMessage = {
body: `📩 Rchat Reply from ${senderName}:\n━━━━━━━━━━━━━━━━━━\n${body || "Sent an attachment"}\n━━━━━━━━━━━━━━━━━━\n(Reply to continue)`,
attachment: await getStreamsFromAttachment(
attachments.filter(item => mediaTypes.includes(item.type))
)
};

try {
api.sendMessage(formMessage, sendToTID, (err, info) => {
if (err) return;
global.GoatBot.onReply.set(info.messageID, {
commandName,
targetMessageID: info.messageID,
backToTID: threadID,
backToMID: messageID
});
}, replyToMID);
api.setMessageReaction("✅", messageID, event.threadID, () => {}, true);
} catch (e) {
console.error(e);
}
}
};
