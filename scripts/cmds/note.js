const fs = require("fs-extra");
const path = require("path");

module.exports = {
  config: {
    name: "note",
    aliases: ["notes"],
    version: "3.0",
    author: "Hoon",
    countDown: 3,
    role: 3,
    shortDescription: { en: "Manage personal notes" },
    description: { en: "Add, list and delete notes in the Instagram JSON user database" },
    category: "user"
  },

  onStart: async function ({ event, message, args, usersData }) {
    try {
      const targetID = String(
        event.messageReply?.senderID ||
        Object.keys(event.mentions || {})[0] ||
        event.senderID
      );
      const isOwnNotes = targetID === String(event.senderID);
      const targetName = await usersData.getName(targetID).catch(() => "Unknown User");
      const target = await usersData.get(targetID) || {};
      const notes = Array.isArray(target.data?.notes) ? target.data.notes : [];
      const action = String(args?.[0] || "").toLowerCase();

      if (!action || ["help", "-h", "--help"].includes(action)) {
        return message.reply(
          "📝 NOTE COMMAND\n\n" +
          "━━━━━━━━━━━━━━━━━━\n" +
          "➕ note add <text>\n" +
          "   Add a new note\n\n" +
          "📄 Message/TXT file reply করে:\n" +
          "   note add\n\n" +
          "📋 note list\n" +
          "   Show notes\n\n" +
          "🗑️ note del <number>\n" +
          "   Delete a note\n\n" +
          "━━━━━━━━━━━━━━━━━━\n" +
          "নিজের note add/delete করতে নিজের মেসেজ ব্যবহার করো।\n" +
          "অন্য user-এর note শুধু দেখা যাবে।"
        );
      }

      if (["list", "ls", "show"].includes(action)) {
        if (!notes.length) {
          return message.reply("📝 " + targetName + "-এর কোনো note নেই।");
        }

        let text = "📝 " + targetName + "-এর Notes\n━━━━━━━━━━━━━━━━━━";
        for (const note of notes) {
          text += "\n\n" + note.noteNumber + ". " + note.content;
        }
        text += "\n━━━━━━━━━━━━━━━━━━";
        return message.reply(text);
      }

      if (!isOwnNotes) {
        return message.reply("❌ অন্য user-এর personal note add/delete করা যাবে না। নিজের note পরিবর্তন করতে reply/mention ছাড়া কমান্ড দাও।");
      }

      if (["del", "delete", "remove", "rm"].includes(action)) {
        const number = Number(args[1]);
        if (!Number.isInteger(number) || number < 1) {
          return message.reply("❌ সঠিক note number দাও।\n\nExample:\nnote del 1");
        }

        const index = notes.findIndex(note => Number(note.noteNumber) === number);
        if (index === -1) {
          return message.reply("❌ Note #" + number + " পাওয়া যায়নি।");
        }

        notes.splice(index, 1);
        notes.forEach((note, i) => { note.noteNumber = i + 1; });
        await usersData.set(targetID, {
          data: { ...(target.data || {}), notes }
        });
        await rebuildTxtFolder(targetID, targetName, notes);

        return message.reply("✅ Note #" + number + " deleted!\n\n📊 এখন মোট " + notes.length + "টি note আছে।");
      }

      if (["add", "new", "save"].includes(action)) {
        let content = args.slice(1).join(" ").trim();
        if (!content && event.messageReply) {
          content = await getReplyContent(event.messageReply);
        }

        if (!content) {
          return message.reply(
            "❌ Note content পাওয়া যায়নি।\n\n" +
            "Example:\nnote add আজকে server update করতে হবে\n\n" +
            "অথবা কোনো message/TXT reply করে:\nnote add"
          );
        }

        const nextNumber = notes.reduce((max, note) => Math.max(max, Number(note.noteNumber) || 0), 0) + 1;
        notes.push({ noteNumber: nextNumber, content, createdAt: Date.now() });

        await usersData.set(targetID, {
          data: { ...(target.data || {}), notes }
        });
        await saveTxtFile(targetID, targetName, nextNumber, content);

        return message.reply(
          "✅ Note added successfully!\n\n" +
          "👤 User: " + targetName + "\n" +
          "🔢 Note: #" + nextNumber + "\n\n" +
          "📝 " + content
        );
      }

      return message.reply("❌ Unknown note action.\n\nUse:\nnote help");
    } catch (error) {
      console.error("[NOTE ERROR]", error);
      return message.reply("❌ Note command-এ সমস্যা হয়েছে।");
    }
  }
};

async function getReplyContent(reply) {
  if (typeof reply.body === "string" && reply.body.trim()) return reply.body.trim();
  if (typeof reply.message === "string" && reply.message.trim()) return reply.message.trim();

  const attachments = Array.isArray(reply.attachments) ? reply.attachments : [];
  const txtAttachment = attachments.find(att => {
    const name = String(att?.name || att?.filename || att?.title || "").toLowerCase();
    const type = String(att?.type || "").toLowerCase();
    return name.endsWith(".txt") || type === "text" || type.includes("text");
  });
  if (!txtAttachment?.url) return "";

  try {
    const response = await fetch(txtAttachment.url);
    if (!response.ok) throw new Error("TXT download failed: " + response.status);
    return (await response.text()).trim();
  } catch (error) {
    console.error("[NOTE TXT ERROR]", error);
    return "";
  }
}

function safeName(name) {
  return String(name || "Unknown")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80) || "Unknown";
}

function getUserFolder(userID, userName) {
  return path.join(process.cwd(), "notes", safeName(userName) + "_" + String(userID));
}

async function saveTxtFile(userID, userName, number, content) {
  const folder = getUserFolder(userID, userName);
  await fs.ensureDir(folder);
  await fs.writeFile(path.join(folder, number + ".txt"), content, "utf8");
}

async function rebuildTxtFolder(userID, userName, notes) {
  const folder = getUserFolder(userID, userName);
  await fs.emptyDir(folder);
  for (const note of notes) {
    await fs.writeFile(path.join(folder, note.noteNumber + ".txt"), note.content, "utf8");
  }
}
