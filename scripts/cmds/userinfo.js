const fs = require("fs");
const utils = require("../../utils.js");
const { getAvatarUrl } = require("../../hoon/customApi/getAvatarUrl");

module.exports = {
 config: {
 name: "userinfo",
 aliases: ["spy"],
 version: "4.0",
 author: "Hoon",
 countDown: 5,
 role: 0,
 shortDescription: "Detailed Facebook user information",
 longDescription:
 "Show real Facebook profile information, bot statistics, avatar, Messenger status and group information.",
 category: "utility",
 },

 onStart: async function ({
 event,
 message,
 api,
 usersData,
 args,
 }) {
 try {
 const requesterID = String(event.senderID);
 const mentionIDs = Object.keys(event.mentions || {});
 const mentionedID = mentionIDs[0];

 let targetID;

 /* ================= LOADING ================= */

 api.setMessageReaction(
 "🕜",
 event.messageID,
 event.threadID,
 () => {},
 true
 );

 /* ================= UID / LINK ================= */

 if (args[0]) {
 // Direct UID
 if (/^\d+$/.test(args[0])) {
 targetID = args[0];
 }

 // profile.php?id=UID
 else {
 const match = args[0].match(
 /profile\.php\?id=(\d+)/i
 );

 if (match) {
 targetID = match[1];
 }

 // facebook.com/UID or facebook.com/username
 if (!targetID) {
 const fbMatch = args[0].match(
 /facebook\.com\/([^/?#]+)/i
 );

 if (fbMatch) {
 const value = fbMatch[1];

 if (/^\d+$/.test(value)) {
 targetID = value;
 } else {
 try {
 const info = await api.getUserInfo(value);

 const found = Object.keys(info || {})[0];

 if (found && /^\d+$/.test(found)) {
 targetID = found;
 }
 } catch {}
 }
 }
 }
 }
 }

 /* ================= FALLBACK ================= */

 if (!targetID) {
 targetID =
 event.type === "message_reply" &&
 event.messageReply?.senderID
 ? event.messageReply.senderID
 : mentionedID || requesterID;
 }

 targetID = String(targetID);

 /* ================= FACEBOOK INFO ================= */

 let fbData = {};

 try {
 fbData = await api.getUserInfo(targetID);
 } catch (error) {
 console.error(
 "USERINFO getUserInfo:",
 error?.message || error
 );
 }

 const info = fbData?.[targetID];

 if (!info) {
 api.setMessageReaction(
 "❌",
 event.messageID,
 event.threadID,
 () => {},
 true
 );

 return message.reply(
 "⚠️ Could not retrieve Facebook profile information."
 );
 }

 /* ================= AVATAR ================= */

 let avatarPath = null;

 try {
 avatarPath = await getAvatarUrl(targetID);
 } catch (error) {
 console.log(
 "USERINFO Avatar Error:",
 error?.message || error
 );
 }

 /* ================= DATABASE ================= */

 const userData =
 (await usersData.get(targetID)) || {};

 const requesterData =
 (await usersData.get(requesterID)) || {};

 /* ================= NAME ================= */

 // Facebook API name is the primary source.
 // Database name is only used as fallback.
 const fullName =
 info.name ||
 info.fullName ||
 userData.name ||
 "Unknown";

 const firstName =
 info.firstName ||
 (typeof fullName === "string"
 ? fullName.split(/\s+/)[0]
 : "Unknown");

 const lastName =
 info.lastName ||
 (typeof fullName === "string" &&
 fullName.trim().split(/\s+/).length > 1
 ? fullName.trim().split(/\s+/).slice(1).join(" ")
 : "Not available");

 const requesterName =
 requesterData.name ||
 "Friend";

 /* ================= USERNAME ================= */

 const username =
 info.vanity ||
 info.username ||
 "Not available";

 /* ================= PROFILE URL ================= */

 const profileURL =
 info.profileUrl ||
 info.profileURL ||
 (username !== "Not available"
 ? `https://www.facebook.com/${username}`
 : `https://www.facebook.com/${targetID}`);

 /* ================= GENDER ================= */

 const GENDERS = {
 0: "Unknown",
 1: "Female",
 2: "Male",
 3: "Female (Guess)",
 4: "Male (Guess)",
 5: "Mixed",
 6: "Neuter",
 7: "Unknown (Singular)",
 8: "Female (Plural)",
 9: "Male (Plural)",
 10: "Neuter (Plural)",
 11: "Unknown (Plural)",
 };

 const rawGender = info.gender;

 let gender = "N/A";

 if (
 rawGender !== null &&
 rawGender !== undefined &&
 String(rawGender).trim() !== ""
 ) {
 const genderNumber = Number(rawGender);

 if (
 Number.isInteger(genderNumber) &&
 Object.prototype.hasOwnProperty.call(
 GENDERS,
 genderNumber
 )
 ) {
 gender =
 `${genderNumber} - ${GENDERS[genderNumber]}`;
 } else {
 gender = String(rawGender);
 }
 }

 /* ================= BIRTHDAY ================= */

 let birthday = "Not available";

 if (info.isBirthday === true) {
 birthday = "🎉 Today!";
 } else if (info.birthday) {
 birthday = info.birthday;
 } else if (info.birthdayText) {
 birthday = info.birthdayText;
 } else if (info.isBirthday === false) {
 birthday = "Not today / Hidden";
 }

 /* ================= FRIEND ================= */

 const friendStatus =
 info.isFriend === true
 ? "✅ Yes"
 : info.isFriend === false
 ? "❌ No"
 : "Unknown";

 /* ================= VERIFIED ================= */

 const verified =
 info.isVerified === true
 ? "✅ Yes"
 : info.isVerified === false
 ? "❌ No"
 : "Not available";

 /* ================= ACCOUNT TYPE ================= */

 const accountType =
 info.type ||
 info.accountType ||
 "User";

 /* ================= MESSENGER ================= */

 const messengerUser =
 info.isMessengerUser === true
 ? "✅ Yes"
 : info.isMessengerUser === false
 ? "❌ No"
 : "Unknown";

 const messengerStatus =
 info.messengerStatus ||
 "Unknown";

 const messageBlocked =
 info.isMessageBlockedByViewer === true
 ? "🚫 Yes"
 : info.isMessageBlockedByViewer === false
 ? "✅ No"
 : "Unknown";

 /* ================= WORK ================= */

 let work = "Not available";

 try {
 const workInfo =
 info.workInfo ||
 info.work ||
 info.works;

 if (typeof workInfo === "string") {
 work = workInfo;
 } else if (Array.isArray(workInfo)) {
 work =
 workInfo
 .map((item) => {
 if (typeof item === "string") {
 return item;
 }

 return (
 item?.employer_name ||
 item?.employer?.name ||
 item?.company?.name ||
 item?.name ||
 item?.title ||
 null
 );
 })
 .filter(Boolean)
 .join(", ") ||
 "Not available";
 } else if (
 workInfo &&
 typeof workInfo === "object"
 ) {
 work =
 workInfo.employer_name ||
 workInfo.employer?.name ||
 workInfo.company?.name ||
 workInfo.name ||
 workInfo.title ||
 "Not available";
 }
 } catch {
 work = "Not available";
 }

 /* ================= LOCATION ================= */

 const location =
 info.hometown ||
 info.hometown_name ||
 info.location ||
 info.locationName ||
 "Not available";

 /* ================= ABOUT / BIO ================= */

 const bio =
 info.bio ||
 info.about ||
 info.description ||
 "Not available";

 /* ================= MONEY ================= */

 let wallet = 0n;
 let bank = 0n;

 try {
 wallet = BigInt(
 userData.money ?? 0
 );
 } catch {}

 try {
 bank = BigInt(
 userData.data?.bank ??
 userData.bank ??
 0
 );
 } catch {}

 const totalBalance =
 wallet + bank;

 /* ================= XP / LEVEL ================= */

 const exp =
 Number(userData.exp || 0);

 const level =
 Math.floor(
 Math.sqrt(Math.max(exp, 0)) * 0.1
 );

 /* ================= GROUP NICKNAME ================= */

 let nickname = "—";

 try {
 const threadInfo =
 await api.getThreadInfo(
 event.threadID
 );

 nickname =
 threadInfo?.nicknames?.[targetID] ||
 "—";
 } catch {}

 /* ================= GROUP INFO ================= */

 let threadName = "Unknown";

 try {
 const threadInfo =
 await api.getThreadInfo(
 event.threadID
 );

 threadName =
 threadInfo?.threadName ||
 "Unnamed Group";
 } catch {}

 /* ================= RANK ================= */

 let rank = "—";

 try {
 const allUsers =
 await usersData.getAll();

 const sortedUsers =
 allUsers
 .filter((u) => {
 const value = Number(u.exp);
 return Number.isFinite(value);
 })
 .sort(
 (a, b) =>
 Number(b.exp || 0) -
 Number(a.exp || 0)
 );

 const rankIndex =
 sortedUsers.findIndex(
 (u) =>
 String(
 u.userID ||
 u.uid ||
 u.id
 ) === String(targetID)
 );

 if (rankIndex !== -1) {
 rank =
 `#${rankIndex + 1}`;
 }
 } catch {}

 /* ================= USER DATABASE STATUS ================= */

 let botUserStatus = "Registered";

 if (!userData || !userData.userID) {
 botUserStatus = "Not registered";
 }

 /* ================= EXTRA REAL INFO ================= */

 const locale =
 info.locale ||
 info.language ||
 null;

 const timezone =
 info.timezone ||
 info.timeZone ||
 null;

 const website =
 info.website ||
 info.websiteUrl ||
 null;

 /* ================= CLEAN VALUE ================= */

 const show = (value) => {
 if (
 value === null ||
 value === undefined ||
 String(value).trim() === ""
 ) {
 return "Not available";
 }

 return String(value);
 };

 /* ================= PROFILE ================= */

 const body = `
╔══════════════════════════════╗
║ 👤 𝐔𝐒𝐄𝐑 𝐈𝐍𝐅𝐎𝐑𝐌𝐀𝐓𝐈𝐎𝐍 ║
╚══════════════════════════════╝

👤 𝐍𝐚𝐦𝐞 : ${show(fullName)}
🪪 𝐅𝐢𝐫𝐬𝐭 𝐍𝐚𝐦𝐞 : ${show(firstName)}
📝 𝐋𝐚𝐬𝐭 𝐍𝐚𝐦𝐞 : ${show(lastName)}
💬 𝐍𝐢𝐜𝐤𝐧𝐚𝐦𝐞 : ${show(nickname)}

🆔 𝐔𝐈𝐃 : ${targetID}
🔖 𝐔𝐬𝐞𝐫𝐧𝐚𝐦𝐞 : ${show(username)}

⚧ 𝐆𝐞𝐧𝐝𝐞𝐫 : ${show(gender)}
🎂 𝐁𝐢𝐫𝐭𝐡𝐝𝐚𝐲 : ${show(birthday)}
📍 𝐋𝐨𝐜𝐚𝐭𝐢𝐨𝐧 : ${show(location)}
💼 𝐖𝐨𝐫𝐤 : ${show(work)}
📝 𝐁𝐢𝐨 : ${show(bio)}

🤝 𝐅𝐫𝐢𝐞𝐧𝐝 : ${friendStatus}
✓ 𝐕𝐞𝐫𝐢𝐟𝐢𝐞𝐝 : ${verified}
👤 𝐀𝐜𝐜𝐨𝐮𝐧𝐭 𝐓𝐲𝐩𝐞 : ${show(accountType)}

📨 𝐌𝐞𝐬𝐬𝐞𝐧𝐠𝐞𝐫 : ${messengerUser}
📡 𝐌𝐞𝐬𝐬𝐞𝐧𝐠𝐞𝐫 𝐒𝐭𝐚𝐭𝐮𝐬 : ${show(messengerStatus)}
🚫 𝐁𝐥𝐨𝐜𝐤𝐞𝐝 : ${messageBlocked}

${locale ? `🌐 𝐋𝐚𝐧𝐠𝐮𝐚𝐠𝐞 : ${locale}` : ""}
${timezone ? `🕐 𝐓𝐢𝐦𝐞𝐳𝐨𝐧𝐞 : ${timezone}` : ""}
${website ? `🔗 𝐖𝐞𝐛𝐬𝐢𝐭𝐞 : ${website}` : ""}

╭────── 🤖 𝐁𝐎𝐓 𝐃𝐀𝐓𝐀 ──────╮
💵 𝐖𝐚𝐥𝐥𝐞𝐭 : ${utils.formatMoney(wallet)}
🏦 𝐁𝐚𝐧𝐤 : ${utils.formatMoney(bank)}
💰 𝐓𝐨𝐭𝐚𝐥 : ${utils.formatMoney(totalBalance)}

⚡ 𝐗𝐏 : ${exp}
🎚 𝐋𝐞𝐯𝐞𝐥 : ${level}
🏅 𝐑𝐚𝐧𝐤 : ${rank}
📊 𝐒𝐭𝐚𝐭𝐮𝐬 : ${botUserStatus}
╰──────────────────────────╯

╭────── 👥 𝐆𝐑𝐎𝐔𝐏 ──────╮
💬 𝐆𝐫𝐨𝐮𝐩 : ${show(threadName)}
🪪 𝐍𝐢𝐜𝐤𝐧𝐚𝐦𝐞 : ${show(nickname)}
╰────────────────────────╯

🔗 𝐏𝐫𝐨𝐟𝐢𝐥𝐞:
${profileURL}

✨ 𝐑𝐞𝐪𝐮𝐞𝐬𝐭𝐞𝐝 𝐛𝐲 : ${requesterName}
────────────────────────────
`;

 /* ================= SEND ================= */

 api.setMessageReaction(
 "✅",
 event.messageID,
 event.threadID,
 () => {},
 true
 );

 return message.reply({
 body,
 attachment:
 avatarPath &&
 fs.existsSync(avatarPath)
 ? fs.createReadStream(avatarPath)
 : null,
 });

 } catch (err) {
 console.error(
 "USERINFO CMD ERROR:",
 err
 );

 api.setMessageReaction(
 "❌",
 event.messageID,
 event.threadID,
 () => {},
 true
 );

 return message.reply(
 "❌ Userinfo command failed.\n\n" +
 `Error: ${err?.message || err}`
 );
 }
 },
};