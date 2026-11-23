"use strict";
const { collectThreadUsers, getName } = require("../../bot/utils/igPair");
module.exports = {
  config: { name: "findgay", aliases: ["gayfinder"], version: "2.0.0", author: "Hoon / Instagram port", role: 0, countDown: 10, category: "fun", shortDescription: "Random fun-vibe picker; does not infer identity", guide: "{pn}" },
  onStart: async function ({ api, event, usersData, message }) {
    try {
      const info = await api.getThreadInfo(String(event.threadID));
      const botID = String(api.getCurrentUserID?.() || "");
      const users = collectThreadUsers(info).filter(x => x.id !== botID);
      if (!users.length) return message.reply("❌ এই DM থেকে অন্য participant পাওয়া যায়নি।");
      const user = users[Math.floor(Math.random()*users.length)];
      const name = await getName(usersData,api,user.id,user.name || "Instagram User");
      const vibes = ["Rainbow sparkle","Main character energy","Drama magnet","Fashion icon","Certified mood-maker"];
      const vibe = vibes[Math.floor(Math.random()*vibes.length)], score = Math.floor(Math.random()*101);
      return message.reply({body:"✨ RANDOM VIBE PICKER\n\n🎯 Pick: "+name+"\n🎲 Fun score: "+score+"%\n💫 Vibe: "+vibe+"\n\nℹ️ সম্পূর্ণ random entertainment; কারও sexuality বা identity বোঝায় না।",mentions:[{tag:name,id:String(user.id)}]});
    } catch(e) { console.error("[FINDGAY PICKER]",e); return message.reply("❌ Random fun picker চালানো যায়নি।"); }
  }
};