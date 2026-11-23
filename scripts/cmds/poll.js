"use strict";

const activePolls = new Map();

module.exports = {
  config: {
    name: "poll",
    version: "2.0.0",
    author: "Hoon / Instagram port",
    countDown: 5,
    role: 0,
    shortDescription: "Create a reply-vote poll in Instagram DM",
    longDescription: "Create a temporary poll. Users vote by replying with an option number.",
    category: "fun",
    guide: "{pn} Question - Option 1 - Option 2 [- Option 3]"
  },

  onStart: async function ({ message, args, event }) {
    const input = (args || []).join(" ").trim();
    const parts = input.split("-").map(value => value.trim()).filter(Boolean);
    if (parts.length < 3) {
      return message.reply("📌 Format:\n.poll Question - Option 1 - Option 2 - Option 3");
    }

    const question = parts[0];
    const options = parts.slice(1);
    if (options.length > 10) return message.reply("⚠️ সর্বোচ্চ ১০টি option দেওয়া যাবে।");

    const lines = ["📊 INSTAGRAM DM POLL", "", "❓ " + question, ""];
    options.forEach((option, index) => lines.push((index + 1) + "️⃣ " + option));
    lines.push("", "🗳️ Vote দিতে এই poll message-এ reply করে option number পাঠাও।", "⏳ সময়: ৫ মিনিট");

    const sent = await message.reply(lines.join("\n"));
    if (!sent?.messageID) return;

    const poll = {
      question,
      options,
      votes: new Map(),
      threadID: String(event.threadID),
      author: String(event.senderID),
      messageID: String(sent.messageID),
      timer: null
    };
    activePolls.set(poll.messageID, poll);

    global.GoatBot.onReply.set(poll.messageID, {
      commandName: this.config.name,
      messageID: poll.messageID,
      pollID: poll.messageID,
      author: poll.author
    });

    poll.timer = setTimeout(async () => {
      const current = activePolls.get(poll.messageID);
      if (!current) return;
      activePolls.delete(poll.messageID);
      global.GoatBot.onReply.delete(poll.messageID);

      const counts = Array(options.length).fill(0);
      for (const choice of current.votes.values()) counts[choice]++;
      const total = current.votes.size;
      const result = ["📊 POLL RESULT", "", "❓ " + question, ""];
      options.forEach((option, index) => result.push((index + 1) + "️⃣ " + option + ": " + counts[index] + " vote(s)"));
      const max = Math.max(...counts);
      const winners = counts.map((count, index) => count === max && max > 0 ? options[index] : null).filter(Boolean);
      if (winners.length) result.push("", "🏆 Winner: " + winners.join(" / "));
      result.push("👥 Total votes: " + total);
      try { await message.reply(result.join("\n")); }
      catch (error) { console.error("[POLL] Result send failed:", error?.message || error); }
    }, 5 * 60 * 1000);
    poll.timer.unref?.();
  },

  onReply: async function ({ event, message, Reply }) {
    const pollID = String(Reply?.pollID || Reply?.messageID || "");
    const poll = activePolls.get(pollID);
    if (!poll) return;

    const body = String(event.body || "").trim();
    if (!/^\d+$/.test(body)) return;
    const choice = Number(body);
    if (!Number.isInteger(choice) || choice < 1 || choice > poll.options.length) {
      return message.reply("⚠️ Option number 1-" + poll.options.length + " এর মধ্যে দাও।");
    }

    poll.votes.set(String(event.senderID), choice - 1);
    const counts = Array(poll.options.length).fill(0);
    for (const selected of poll.votes.values()) counts[selected]++;

    const lines = ["🗳️ Vote recorded!", "", "📊 LIVE POLL", "❓ " + poll.question, ""];
    poll.options.forEach((option, index) => lines.push((index + 1) + "️⃣ " + option + ": " + counts[index]));
    lines.push("", "👥 Total voters: " + poll.votes.size, "ℹ️ একজনের সর্বশেষ vote-টাই গণনা হবে।");
    return message.reply(lines.join("\n"));
  }
};
