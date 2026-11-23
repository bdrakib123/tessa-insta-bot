"use strict";
const ADMIN_THREAD_ID = "1829332271542655";
async function sendTo(api, text, tid, replyTo) {
  const result = await api.sendMessage(text, String(tid), undefined, replyTo);
  const id = result?.messageID || result?.id || result?.item_id || result?.message?.id;
  return id ? String(id) : null;
}
module.exports = {
  config: { name: "adcall", aliases: ["admincall"], version: "6.0.0", author: "Hoon / Instagram port", role: 0, countDown: 10, category: "utility", shortDescription: "Send message to configured admin Instagram DM", guide: "{pn} <message>" },
  onStart: async function ({ api, event, args, usersData, commandName, message }) {
    const body = args.join(" ").trim();
    if (!body) return message.reply("❌ Admin-কে পাঠানোর message লিখো।");
    if (String(event.threadID) === ADMIN_THREAD_ID) return message.reply("❌ Admin DM-এর ভেতর থেকে adcall পাঠানো যাবে না।");
    const senderID = String(event.senderID || event.userID || ""), sourceThreadID = String(event.threadID || "");
    if (!senderID || !sourceThreadID) return message.reply("❌ Sender বা DM thread ID পাওয়া যায়নি।");
    let name = "Instagram User"; try { name = await usersData.getName(senderID) || name; } catch (_) {}
    const alert = ["📢 TESSA BOT — ADMIN DM ALERT","","👤 From: "+name,"🆔 UID: "+senderID,"💬 Message:",body,"","📍 Source DM: "+sourceThreadID,"↩️ এই alert-এ reply দিলে উত্তর sender-এর DM-এ যাবে।"].join("\n");
    try {
      const id = await sendTo(api, alert, ADMIN_THREAD_ID);
      if (!id) return message.reply("⚠️ Admin DM send result-এ message ID পাওয়া যায়নি; reply route তৈরি হয়নি।");
      global.GoatBot.onReply.set(id,{commandName,routeType:"admin",adminThreadID:ADMIN_THREAD_ID,sourceThreadID,sourceMessageID:String(event.messageID || ""),sourceUserID:senderID});
      return message.reply("✅ Admin DM-এ পাঠানো হয়েছে। Admin ওই alert-এ reply করলে উত্তর এখানে আসবে।");
    } catch(e) { console.error("[ADCALL]",e); return message.reply("❌ Admin DM-এ পাঠানো যায়নি: "+(e.message || e)); }
  },
  onReply: async function ({ api, event, Reply, commandName, usersData, message }) {
    const tid = String(event.threadID || ""), uid = String(event.senderID || event.userID || "");
    const body = String(event.body || "").trim() || (event.attachments?.length ? "[Attachment received; attachment forwarding is not supported]" : "");
    if (!body) return message.reply("❌ Empty reply পাওয়া গেছে।");
    try {
      if (Reply.routeType === "admin") {
        if (tid !== ADMIN_THREAD_ID) return message.reply("❌ এই route শুধু configured Admin DM-এ কাজ করবে।");
        const adminName = await usersData.getName(uid).catch(() => "Admin");
        const text = ["📩 ADMIN REPLY","👤 Admin: "+(adminName || "Admin"),"💬 "+body,"","↩️ Reply দিলে Admin-এর কাছে ফিরে যাবে।"].join("\n");
        const id = await sendTo(api,text,Reply.sourceThreadID,Reply.sourceMessageID || undefined);
        if (id) global.GoatBot.onReply.set(id,{commandName,routeType:"user",adminThreadID:ADMIN_THREAD_ID,sourceThreadID:String(Reply.sourceThreadID),sourceMessageID:id,adminMessageID:String(event.messageID || ""),sourceUserID:String(Reply.sourceUserID || "")});
        return;
      }
      if (Reply.routeType === "user") {
        if (tid !== String(Reply.sourceThreadID)) return message.reply("❌ এই route মূল sender-এর DM-এর জন্য।");
        const name = await usersData.getName(uid).catch(() => "Instagram User");
        const text = ["📨 USER FOLLOW-UP","👤 From: "+(name || "Instagram User"),"🆔 UID: "+uid,"💬 "+body,"","↩️ Reply দিলে user-এর DM-এ যাবে।"].join("\n");
        const id = await sendTo(api,text,ADMIN_THREAD_ID,Reply.adminMessageID || undefined);
        if (id) global.GoatBot.onReply.set(id,{commandName,routeType:"admin",adminThreadID:ADMIN_THREAD_ID,sourceThreadID:String(Reply.sourceThreadID),sourceMessageID:String(Reply.sourceMessageID || ""),sourceUserID:String(Reply.sourceUserID || uid)});
        return;
      }
      return message.reply("⚠️ Reply route expired বা invalid।");
    } catch(e) { console.error("[ADCALL REPLY]",e); return message.reply("❌ Reply forward করা যায়নি: "+(e.message || e)); }
  }
};