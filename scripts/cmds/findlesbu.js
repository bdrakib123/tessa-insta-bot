"use strict";
const { collectThreadUsers, getName } = require("../../bot/utils/igPair");
module.exports = {
  config: { name: "findlesbu", aliases: ["lesbufinder"], version: "2.0.0", author: "Hoon / Instagram port", role: 0, countDown: 10, category: "fun", shortDescription: "Random fun-title picker; does not infer identity", guide: "{pn}" },
  onStart: async function ({ api, event, usersData, message }) {
    try {
      const info = await api.getThreadInfo(String(event.threadID));
      const botID = String(api.getCurrentUserID?.() || "");
      const users = collectThreadUsers(info).filter(x => x.id !== botID);
      if (!users.length) return message.reply("❌ এই DM থেকে অন্য participant পাওয়া যায়নি।");
      const user = users[Math.floor(Math.random()*users.length)];
      const name = await getName(usersData,api,user.id,user.name || "Instagram User");
      const titles = ["Queen of Confidence","Positive Energy","Style Icon","Kindness Champion","Shining Star"];
      const title = titles[Math.floor(Math.random()*titles.length)], score = Math.floor(Math.random()*101);
      return message.reply({body:"🌟 RANDOM TITLE PICKER\n\n🎯 Pick: "+name+"\n🏆 Title: "+title+"\n🎲 Fun score: "+score+"%\n\nℹ️ Random entertainment; কারও sexuality বা identity অনুমান করে না।",mentions:[{tag:name,id:String(user.id)}]});
    } catch(e) { console.error("[FINDLESBU PICKER]",e); return message.reply("❌ Random title picker চালানো যায়নি।"); }
  }
};