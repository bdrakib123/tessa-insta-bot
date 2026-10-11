const fs = require("fs-extra");
const path = require("path");

module.exports = {
    config: {
        name: "note",
        aliases: ["notes"],
        version: "1.0",
        author: "Hoon",
        countDown: 3,
        role: 3,
        shortDescription: {
            en: "Manage personal notes"
        },
        description: {
            en: "Add, list and delete user notes"
        },
        category: "user"
    },

    onStart: async function ({ event, api, message, args }) {
        try {
            console.log("[NOTE DEBUG] global.db exists:", !!global.db);
            console.log("[NOTE DEBUG] noteModel exists:", !!global.db?.noteModel);
            console.log("[NOTE DEBUG] db keys:", global.db ? Object.keys(global.db) : []);

            const Note = global.db?.noteModel;

            if (!Note)
                return message.reply("❌ Note database is not ready.");

            /*
             * Target user:
             * 1. Reply
             * 2. Mention
             * 3. Yourself
             */
            let targetID;

            if (event.messageReply?.senderID) {
                targetID = event.messageReply.senderID;
            }
            else if (event.mentions && Object.keys(event.mentions).length > 0) {
                targetID = Object.keys(event.mentions)[0];
            }
            else {
                targetID = event.senderID;
            }

            // Facebook name
            let targetName = "Unknown User";

            try {
                const info = await api.getUserInfo(targetID);
                targetName = info?.[targetID]?.name || targetName;
            }
            catch {}

            const action = String(args?.[0] || "").toLowerCase();

            /*
             * Help
             */
            if (!action || ["help", "-h", "--help"].includes(action)) {
                return message.reply(
`📝 NOTE COMMAND

━━━━━━━━━━━━━━━━━━
➕ note add <text>
   Add a new note

📄 Reply to a message:
   note add

📄 Reply to a TXT file:
   note add

📋 note list
   Show notes

🗑️ note del <number>
   Delete a note

━━━━━━━━━━━━━━━━━━
🎯 Reply/Mention করলে
নোট ওই user-এর account-এ যাবে।

না করলে নিজের note-এ যাবে।`
                );
            }

            /*
             * LIST
             */
            if (["list", "ls", "show"].includes(action)) {
                const notes = await Note.findAll({
                    where: {
                        userID: String(targetID)
                    },
                    order: [["noteNumber", "ASC"]]
                });

                if (!notes.length) {
                    return message.reply(
                        `📝 ${targetName}-এর কোনো note নেই।`
                    );
                }

                let text =
`📝 ${targetName}-এর Notes
━━━━━━━━━━━━━━━━━━\n`;

                for (const note of notes) {
                    text += `\n${note.noteNumber}. ${note.content}`;
                }

                text += "\n━━━━━━━━━━━━━━━━━━";

                return message.reply(text);
            }

            /*
             * DELETE
             */
            if (["del", "delete", "remove", "rm"].includes(action)) {
                const number = Number(args[1]);

                if (!Number.isInteger(number) || number < 1) {
                    return message.reply(
                        "❌ সঠিক note number দাও।\n\nExample: note del 1"
                    );
                }

                const note = await Note.findOne({
                    where: {
                        userID: String(targetID),
                        noteNumber: number
                    }
                });

                if (!note) {
                    return message.reply(
                        `❌ Note #${number} পাওয়া যায়নি।`
                    );
                }

                await note.destroy();

                /*
                 * Renumber remaining notes
                 */
                const remaining = await Note.findAll({
                    where: {
                        userID: String(targetID)
                    },
                    order: [["noteNumber", "ASC"]]
                });

                for (let i = 0; i < remaining.length; i++) {
                    const newNumber = i + 1;

                    if (remaining[i].noteNumber !== newNumber) {
                        await remaining[i].update({
                            noteNumber: newNumber
                        });
                    }
                }

                await rebuildTxtFolder(
                    Note,
                    targetID,
                    targetName
                );

                return message.reply(
                    `✅ Note #${number} deleted.\n` +
                    `📊 এখন মোট ${remaining.length}টি note আছে।`
                );
            }

            /*
             * ADD
             */
            if (["add", "new", "save"].includes(action)) {
                let content = args.slice(1).join(" ").trim();

                /*
                 * If no text was provided, try replied message/TXT.
                 */
                if (!content && event.messageReply) {
                    content = await getReplyContent(event.messageReply);
                }

                if (!content) {
                    return message.reply(
`❌ Note content পাওয়া যায়নি।

Example:
note add আজকে server update করতে হবে

অথবা কোনো message/TXT reply করে:
note add`
                    );
                }

                /*
                 * Get next serial number
                 */
                const last = await Note.findOne({
                    where: {
                        userID: String(targetID)
                    },
                    order: [["noteNumber", "DESC"]]
                });

                const nextNumber = last
                    ? Number(last.noteNumber) + 1
                    : 1;

                const note = await Note.create({
                    userID: String(targetID),
                    userName: targetName,
                    noteNumber: nextNumber,
                    content
                });

                /*
                 * Save TXT copy
                 */
                await saveTxtFile(
                    targetID,
                    targetName,
                    nextNumber,
                    content
                );

                return message.reply(
`✅ Note added successfully!

👤 User: ${targetName}
🔢 Note: #${note.noteNumber}

📝 ${content}`
                );
            }

            return message.reply(
                "❌ Unknown note action.\n\nUse: note help"
            );

        }
        catch (error) {
            console.error("[NOTE ERROR]", error);

            return message.reply(
                "❌ Note command-এ সমস্যা হয়েছে।"
            );
        }
    }
};


/*
 * Read replied message / TXT attachment
 */
async function getReplyContent(reply) {
    // Normal replied message
    if (typeof reply.body === "string" && reply.body.trim()) {
        return reply.body.trim();
    }

    if (typeof reply.message === "string" && reply.message.trim()) {
        return reply.message.trim();
    }

    // Attachments
    const attachments = Array.isArray(reply.attachments)
        ? reply.attachments
        : [];

    const txtAttachment = attachments.find(att => {
        const name = String(
            att?.name ||
            att?.filename ||
            att?.title ||
            ""
        ).toLowerCase();

        const type = String(att?.type || "").toLowerCase();

        return (
            name.endsWith(".txt") ||
            type === "text" ||
            type.includes("text")
        );
    });

    if (!txtAttachment?.url) {
        return "";
    }

    try {
        const response = await fetch(txtAttachment.url);

        if (!response.ok) {
            throw new Error(
                `TXT download failed: ${response.status}`
            );
        }

        return (await response.text()).trim();
    }
    catch (error) {
        console.error("[NOTE TXT ERROR]", error);
        return "";
    }
}


/*
 * Safe folder name
 */
function safeName(name) {
    return String(name || "Unknown")
        .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80) || "Unknown";
}


/*
 * Notes/<FacebookName_UID>/
 */
function getUserFolder(userID, userName) {
    return path.join(
        process.cwd(),
        "notes",
        `${safeName(userName)}_${userID}`
    );
}


/*
 * Save one TXT file
 */
async function saveTxtFile(
    userID,
    userName,
    number,
    content
) {
    const folder = getUserFolder(userID, userName);

    await fs.ensureDir(folder);

    await fs.writeFile(
        path.join(folder, `${number}.txt`),
        content,
        "utf8"
    );
}


/*
 * Rebuild TXT folder after delete
 */
async function rebuildTxtFolder(
    Note,
    userID,
    userName
) {
    const folder = getUserFolder(userID, userName);

    await fs.emptyDir(folder);

    const notes = await Note.findAll({
        where: {
            userID: String(userID)
        },
        order: [["noteNumber", "ASC"]]
    });

    for (const note of notes) {
        await fs.writeFile(
            path.join(
                folder,
                `${note.noteNumber}.txt`
            ),
            note.content,
            "utf8"
        );
    }
}
