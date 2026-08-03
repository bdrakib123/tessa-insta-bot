const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

module.exports = {
  config: {
    name: "pnduser",
    aliases: ["ap"],
    version: "1.0",
    author: "Rakib",
    countDown: 5,
    role: 1,
    description: {
      en: "View approval queue or approve all members automatically"
    },
    category: "box chat",
    guide: {
      en: "   {pn} - পেন্ডিং লিস্ট দেখতে\n   {pn} all - সবাইকে অটোমেটিক অ্যাড করতে"
    }
  },

  onStart: async function ({ message, api, event, args }) {
    try {
      const info = await api.getThreadInfo(event.threadID);
      const queue = info.approvalQueue || [];
      
      if (queue.length === 0) {
        return message.reply("❌ বর্তমানে গ্রুপের পেন্ডিং লিস্টে (Approval Queue) কোনো মেম্বার নেই।");
      }

      // ইউজারদের সঠিক নাম পাওয়ার জন্য ইউজার ইনফো ফেচ করা
      const uids = queue.map(u => u.requesterID);
      let usersData = {};
      try {
        usersData = await api.getUserInfo(uids);
      } catch (e) {
        console.error("User info fetch error:", e);
      }

      if (args.length === 0) {
        let msg = `== [ পেন্ডিং মেম্বার লিস্ট ] ==\nTotal: ${queue.length} জন\n━━━━━━━━━━━━━━━━━━\n`;
        queue.forEach((user, index) => {
          const uid = user.requesterID;
          const name = usersData[uid]?.name || user.name || "Facebook User";
          msg += `${index + 1}. নাম: ${name}\n   UID: ${uid}\n━━━━━━━━━━━━━━━━━━\n`;
        });
        return message.reply(msg.slice(0, 4000));
      }

      if (args[0].toLowerCase() === "all") {
        message.reply(`🔄 পেন্ডিং লিস্টে থাকা ${queue.length} জনকে একে একে অ্যাড করা শুরু হচ্ছে... অনুগ্রহ করে অপেক্ষা করুন।`);

        let successCount = 0;
        let failCount = 0;

        for (const user of queue) {
          const uid = user.requesterID;
          try {
            await api.addUserToGroup(uid, event.threadID);
            successCount++;
          } catch (err) {
            failCount++;
          }
          
          // ফেসবুকের রেট-লিমিট এড়াতে ১.৫ সেকেন্ড ডিলে দেওয়া হয়েছে
          await sleep(1500); 
        }

        return message.reply(`✅ প্রসেস সম্পন্ন হয়েছে!\n🎉 সফলভাবে অ্যাড হয়েছে: ${successCount} জন\n❌ ব্যর্থ হয়েছে: ${failCount} জন`);
      }

      // ভুল কমান্ড দিলে গাইড দেখাবে
      return message.reply("❌ ভুল কমান্ড! শুধু লিস্ট দেখতে লিখুন: pnduser\nসবাইকে একসাথে অ্যাড করতে লিখুন: pnduser all");

    } catch (e) {
      return message.reply("⚠️ ত্রুটি ঘটেছে: " + e.message);
    }
  }
};
