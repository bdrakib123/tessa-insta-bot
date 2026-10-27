const fs = require("fs-extra");
const path = require("path");

module.exports = {
    config: {
        name: "note",
        aliases: ["notes"],
        version: "2.2",
        author: "Hoon",
        countDown: 3,
        role: 3,
        shortDescription: { en: "Manage personal notes" },
        description: { en: "Add, list and delete user notes" },
        category: "user"
    },

    onStart: async function ({ event, api, message, args }) {
        try {
            const Note = global.db?.noteModel;

            if (!Note)
                return message.reply("❌ Note database is not ready.");

            let targetID;

            if (event.messageReply?.senderID) {
                targetID = event.messageReply.senderID;
            } else if (
                event.mentions &&
                Object.keys(event.mentions).length > 0
            ) {
                targetID = Object.keys(event.mentions)[0];
            } else {
                targetID = event.senderID;
            }

            targetID = String(targetID);

            let targetName = "Unknown User";

            try {
                const info = await api.getUserInfo(targetID);
                targetName = info?.[targetID]?.name || targetName;
            } catch {}

            const action = String(args?.[0] || "").toLowerCase();

            if (!action || ["help", "-h", "--help"].includes(action)) {
                return message.reply(
                    "📝 NOTE COMMAND\n\n" +
                    "━━━━━━━━━━━━━━━━━━\n" +
                    "➕ note add <text>\n" +
                    "   Add a new note\n\n" +
                    "📄 Message reply করে:\n" +
                    "   note add\n\n" +
                    "📄 TXT file reply করে:\n" +
                    "   note add\n\n" +
                    "📋 note list\n" +
                    "   Show notes\n\n" +
                    "🗑️ note del <number>\n" +
                    "   Delete a note\n\n" +
                    "━━━━━━━━━━━━━━━━━━\n" +
                    "🎯 Reply/Mention করলে\n" +
                    "নোট ওই user-এর account-এ যাবে।\n\n" +
                    "না করলে নিজের note-এ যাবে।"
                );
            }

            if (["list", "ls", "show"].includes(action)) {
                const notes = await Note.find({
                    userID: targetID
                })
                    .sort({ noteNumber: 1 })
                    .lean();

                if (!notes.length) {
                    return message.reply(
                        "📝 " + targetName + "-এর কোনো note নেই।"
                    );
                }

                let text =
                    "📝 " + targetName + "-এর Notes\n" +
                    "━━━━━━━━━━━━━━━━━━";

                for (const note of notes) {
                    text +=
                        "\n\n" +
                        note.noteNumber +
                        ". " +
                        note.content;
                }

                text += "\n━━━━━━━━━━━━━━━━━━";

                return message.reply(text);
            }

            if (["del", "delete", "remove", "rm"].includes(action)) {
                const number = Number(args[1]);

                if (!Number.isInteger(number) || number < 1) {
                    return message.reply(
                        "❌ সঠিক note number দাও.\n\n" +
                        "Example:\n" +
                        "note del 1"
                    );
                }

                const note = await Note.findOne({
                    userID: targetID,
                    noteNumber: number
                });

                if (!note) {
                    return message.reply(
                        "❌ Note #" +
                        number +
                        " পাওয়া যায়নি।"
                    );
                }

                await Note.deleteOne({
                    _id: note._id
                });

                const remaining = await Note.find({
                    userID: targetID
                }).sort({
                    noteNumber: 1
                });

                for (let i = 0; i < remaining.length; i++) {
                    const newNumber = i + 1;

                    if (remaining[i].noteNumber !== newNumber) {
                        await Note.updateOne(
                            { _id: remaining[i]._id },
                            {
                                $set: {
                                    noteNumber: newNumber
                                }
                            }
                        );
                    }
                }

                await rebuildTxtFolder(
                    Note,
                    targetID,
                    targetName
                );

                return message.reply(
                    "✅ Note #" +
                    number +
                    " deleted!\n\n" +
                    "📊 এখন মোট " +
                    remaining.length +
                    "টি note আছে।"
                );
            }

            if (["add", "new", "save"].includes(action)) {
                let content = args
                    .slice(1)
                    .join(" ")
                    .trim();

                if (!content && event.messageReply) {
                    content = await getReplyContent(
                        event.messageReply
                    );
                }

                if (!content) {
                    return message.reply(
                        "❌ Note content পাওয়া যায়নি.\n\n" +
                        "Example:\n" +
                        "note add আজকে server update করতে হবে\n\n" +
                        "অথবা কোনো message/TXT reply করে:\n" +
                        "note add"
                    );
                }

                const last = await Note.findOne({
                    userID: targetID
                })
                    .sort({ noteNumber: -1 })
                    .lean();

                const nextNumber = last
                    ? Number(last.noteNumber) + 1
                    : 1;

                const note = await Note.create({
                    userID: targetID,
                    userName: targetName,
                    noteNumber: nextNumber,
                    content
                });

                await saveTxtFile(
                    targetID,
                    targetName,
                    nextNumber,
                    content
                );

                return message.reply(
                    "✅ Note added successfully!\n\n" +
                    "👤 User: " +
                    targetName +
                    "\n" +
                    "🔢 Note: #" +
                    note.noteNumber +
                    "\n\n" +
                    "📝 " +
                    content
                );
            }

            return message.reply(
                "❌ Unknown note action.\n\n" +
                "Use:\n" +
                "note help"
            );

        } catch (error) {
            console.error("[NOTE ERROR]", error);

            return message.reply(
                "❌ Note command-এ সমস্যা হয়েছে।"
            );
        }
    }
};


async function getReplyContent(reply) {
    if (
        typeof reply.body === "string" &&
        reply.body.trim()
    ) {
        return reply.body.trim();
    }

    if (
        typeof reply.message === "string" &&
        reply.message.trim()
    ) {
        return reply.message.trim();
    }

    const attachments = Array.isArray(
        reply.attachments
    )
        ? reply.attachments
        : [];

    const txtAttachment = attachments.find(att => {
        const name = String(
            att?.name ||
            att?.filename ||
            att?.title ||
            ""
        ).toLowerCase();

        const type = String(
            att?.type || ""
        ).toLowerCase();

        return (
            name.endsWith(".txt") ||
            type === "text" ||
            type.includes("text")
        );
    });

    if (!txtAttachment?.url)
        return "";

    try {
        const response = await fetch(
            txtAttachment.url
        );

        if (!response.ok) {
            throw new Error(
                "TXT download failed: " +
                response.status
            );
        }

        return (
            await response.text()
        ).trim();

    } catch (error) {
        console.error(
            "[NOTE TXT ERROR]",
            error
        );

        return "";
    }
}


function safeName(name) {
    return String(name || "Unknown")
        .replace(
            /[<>:"/\\|?*\x00-\x1F]/g,
            "_"
        )
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80) || "Unknown";
}


function getUserFolder(userID, userName) {
    return path.join(
        process.cwd(),
        "notes",
        safeName(userName) + "_" + userID
    );
}


async function saveTxtFile(
    userID,
    userName,
    number,
    content
) {
    const folder = getUserFolder(
        userID,
        userName
    );

    await fs.ensureDir(folder);

    await fs.writeFile(
        path.join(
            folder,
            number + ".txt"
        ),
        content,
        "utf8"
    );
}


async function rebuildTxtFolder(
    Note,
    userID,
    userName
) {
    const folder = getUserFolder(
        userID,
        userName
    );

    await fs.emptyDir(folder);

    const notes = await Note.find({
        userID: String(userID)
    })
        .sort({ noteNumber: 1 })
        .lean();

    for (const note of notes) {
        await fs.writeFile(
            path.join(
                folder,
                note.noteNumber + ".txt"
            ),
            note.content,
            "utf8"
        );
    }
}
