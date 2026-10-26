module.exports = {
 config: {
 name: "gchat",
 aliases: ["gcchat"],
 version: "18.1",
 author: "Rakib",
 countDown: 5,
 role: 0,
 category: "system"
 },

 langs: {
 en: {
 noContent: "Please provide survey text."
 },
 bn: {
 noContent: "কমান্ডের পরে জোরিপ লিখো।"
 }
 },

 // ================= START =================
 onStart: async function ({
 api,
 message,
 event,
 args,
 threadsData,
 getLang
 }) {

 // যেই group থেকে gchat চালানো হয়েছে
 const adminThreadID = String(event.threadID);

 let content = args.join(" ").trim();

 if (!content && event.messageReply?.body) {
 content = event.messageReply.body;
 }

 if (!content) {
 return message.reply(getLang("noContent"));
 }

 const progressMsg = await message.reply(
 "🚀 𝐆-𝐂𝐇𝐀𝐓 𝐒𝐓𝐀𝐑𝐓𝐈𝐍𝐆..."
 );

 // ================= GET THREADS =================
 let allThreads = [];

 try {
 allThreads = await threadsData.getAll();
 } catch (err) {
 console.error("[GCHAT] getAll error:", err);
 }

 if (
 (!allThreads || allThreads.length === 0) &&
 global.db?.allThreadData
 ) {
 allThreads = global.db.allThreadData;
 }

 if (!Array.isArray(allThreads) || allThreads.length === 0) {
 return api.editMessage(
 "❌ No thread data found.",
 progressMsg.messageID
 );
 }

 // ================= GROUP TARGETS ONLY =================
 const botID = String(api.getCurrentUserID());

 const targets = allThreads
 // Personal inbox বাদ
 .filter(t => t.isGroup === true)

 // Bot এই group-এর member হতে হবে
 .filter(t =>
 Array.isArray(t.members) &&
 t.members.some(
 m => String(m.userID) === botID
 )
 )

 // Banned group বাদ
 .filter(
 t =>
 !(t.banned?.status || t.data?.banned?.status)
 )

 // Thread ID
 .map(t => t.threadID || t.id)

 .filter(Boolean)

 .map(String);

 // Duplicate thread ID বাদ
 // যেই group থেকে G-CHAT চালানো হয়েছে,
 // সেই group-এ message পাঠানো হবে না
 const uniqueTargets = [
   ...new Set(
     targets.filter(
       tid => String(tid) !== String(adminThreadID)
     )
   )
 ];

 if (uniqueTargets.length === 0) {
 return api.editMessage(
 "❌ No valid group found.",
 progressMsg.messageID
 );
 }

 // ================= MESSAGE =================
 const surveyBody =
 "📩 𝐆𝐋𝐎𝐁𝐀𝐋 𝐂𝐇𝐀𝐓\n\n" +
 content +
 "\n\n" +
 "👉 Reply to this message to give your opinion.";

 let success = 0;
 let fail = 0;

 // ================= SEND =================
 for (const tid of uniqueTargets) {

 try {

 await new Promise((resolve, reject) => {

 api.sendMessage(
 surveyBody,
 tid,
 (err, info) => {

 if (err) {
 reject(err);
 return;
 }

 if (info?.messageID) {

 success++;

 global.GoatBot.onReply.set(
 info.messageID,
 {
 commandName: this.config.name,
 type: "joripReply",

 // যেই group থেকে command চালানো হয়েছে
 adminThreadID,

 originalMessage: content
 }
 );

 } else {
 fail++;
 }

 resolve();
 }
 );

 });

 } catch (err) {

 fail++;

 console.error(
 `[GCHAT] Failed to send to ${tid}:`,
 err?.message || err
 );
 }

 // Rate limit protection
 await new Promise(
 resolve => setTimeout(resolve, 120)
 );
 }

 // ================= RESULT =================
 return api.editMessage(
 `✅ G-CHAT FINISHED\n\n` +
 `📤 Sent: ${success}\n` +
 `❌ Failed: ${fail}`,
 progressMsg.messageID
 );
 },

 // ================= REPLY SYSTEM =================
 onReply: async function ({
 api,
 event,
 Reply,
 usersData,
 threadsData
 }) {

 const senderID = String(event.senderID);
 const threadID = String(event.threadID);
 const text = event.body || "(no text)";

 // ================= USER NAME =================
 let senderName = "User";

 try {
 senderName = await usersData.getName(senderID);
 } catch (err) {
 console.error(
 "[GCHAT] Failed to get sender name:",
 err?.message || err
 );
 }

 // ================= GROUP NAME =================
 let currentGroupName = "Unknown Group";

 try {

 const info = await threadsData.get(threadID);

 currentGroupName =
 info?.threadName || "Unknown Group";

 } catch (err) {
 console.error(
 "[GCHAT] Failed to get group name:",
 err?.message || err
 );
 }

 const previousMessage =
 Reply.originalMessage || "(no previous message)";

 // ================= FORMAT =================
 const formattedMessage =
 "📢 𝐆-𝐂𝐇𝐀𝐓 𝐑𝐄𝐏𝐋𝐘\n\n" +
 "👤 From: " +
 senderName +
 "\n" +
 "👥 Group: " +
 currentGroupName +
 "\n\n" +
 "🔁 Replying to:\n" +
 `"${previousMessage}"\n\n` +
 text;

 // ==================================================
 // USER → ADMIN / ORIGINAL GCHAT THREAD
 // ==================================================
 if (
 Reply.type === "joripReply" ||
 Reply.type === "ownerReplyBack"
 ) {

 const adminThreadID =
 String(Reply.adminThreadID);

 if (!adminThreadID) {
 return;
 }

 api.sendMessage(
 formattedMessage,
 adminThreadID,
 (err, info) => {

 if (err) {

 console.error(
 "[GCHAT] Failed to forward reply:",
 err
 );

 return;
 }

 if (info?.messageID) {

 global.GoatBot.onReply.set(
 info.messageID,
 {
 commandName: this.config.name,

 type: "ownerReply",

 originalThreadID: threadID,

 originalUserID: senderID,

 adminThreadID,

 originalMessage: text
 }
 );
 }
 }
 );

 try {
   await api.setMessageReaction(
     "✅",
     event.messageID,
     threadID
   );
 } catch (err) {
   console.error(
     "[GCHAT] Reaction failed:",
     err?.message || err
   );
 }

 return;
 }

 // ==================================================
 // ADMIN → USER
 // ==================================================
 if (Reply.type === "ownerReply") {

 const targetThread =
 String(Reply.originalThreadID);

 const targetUser =
 String(Reply.originalUserID);

 if (!targetThread || !targetUser) {
 return;
 }

 let targetUserName = "User";

 try {
 targetUserName =
 await usersData.getName(targetUser);
 } catch {}

 api.sendMessage(
 {
 body: formattedMessage,

 mentions: [
 {
 id: targetUser,
 tag: `@${targetUserName}`
 }
 ]
 },

 targetThread,

 (err, info) => {

 if (err) {

 console.error(
 "[GCHAT] Failed to send admin reply:",
 err
 );

 return;
 }

 if (info?.messageID) {

 global.GoatBot.onReply.set(
 info.messageID,
 {
 commandName: this.config.name,

 type: "ownerReplyBack",

 adminThreadID:
 Reply.adminThreadID,

 originalMessage: text
 }
 );
 }
 }
 );

 try {
   await api.setMessageReaction(
     "✅",
     event.messageID,
     threadID
   );
 } catch (err) {
   console.error(
     "[GCHAT] Reaction failed:",
     err?.message || err
   );
 }

 return;
 }
 }
};