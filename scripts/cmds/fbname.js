module.exports = {
 config: {
 name: "fbname",
 version: "4.0",
 author: "Hoon",
 countDown: 5,
 role: 0,

 shortDescription: {
 en: "Show Facebook profile info"
 },

 description: {
 en: "Show Facebook profile information"
 },

 category: "user"
 },

 onStart: async function ({
 event,
 api,
 message
 }) {

 try {

 // ============================================
 // GET UID
 // ============================================

 let uid;

 // Reply
 if (event.messageReply) {

 uid = event.messageReply.senderID;

 }

 // Mention
 else if (
 event.mentions &&
 Object.keys(event.mentions).length > 0
 ) {

 uid = Object.keys(event.mentions)[0];

 }

 // Own account
 else {

 uid = event.senderID;
 }

 uid = String(uid).trim();

 // ============================================
 // GET FACEBOOK PROFILE
 // ============================================

 const userInfo =
 await api.getUserInfo(uid);

 const profile =
 userInfo?.[uid];

 if (!profile) {

 return message.reply(
 "❌ Facebook profile information পাওয়া যায়নি।"
 );
 }

 // ============================================
 // DATA
 // ============================================

 const name =
 String(profile.name || "Unknown");

 const firstName =
 String(profile.firstName || "Unknown");

 const vanity =
 String(profile.vanity || "N/A");

 const profileUrl =
 String(
 profile.profileUrl ||
 `https://www.facebook.com/${uid}`
 );

 const gender =
 String(profile.gender || "Unknown");

 const type =
 String(profile.type || "Unknown");

 const isMessengerUser =
 profile.isMessengerUser
 ? "Yes"
 : "No";

 const isFriend =
 profile.isFriend
 ? "Yes"
 : "No";

 // ============================================
 // CONSOLE DEBUG
 // ============================================

 console.log(
 "\n========================================"
 );

 console.log(
 "[FBNAME PROFILE]"
 );

 console.log(
 "UID:",
 uid
 );

 console.log(
 "Name:",
 name
 );

 console.log(
 "First Name:",
 firstName
 );

 console.log(
 "Vanity:",
 vanity
 );

 console.log(
 "Profile URL:",
 profileUrl
 );

 console.log(
 "Gender:",
 gender
 );

 console.log(
 "Type:",
 type
 );

 console.log(
 "Messenger User:",
 isMessengerUser
 );

 console.log(
 "Friend:",
 isFriend
 );

 console.log(
 "========================================\n"
 );

 // ============================================
 // SEND RESULT
 // ============================================

 return message.reply(

 `👤 Facebook Profile\n\n` +

 `🆔 UID:\n${uid}\n\n` +

 `📛 Name:\n${name}\n\n` +

 `🔤 First Name:\n${firstName}\n\n` +

 `🔗 Vanity:\n${vanity}\n\n` +

 `🌐 Profile URL:\n${profileUrl}\n\n` +

 `⚧ Gender:\n${gender}\n\n` +

 `👤 Type:\n${type}\n\n` +

 `💬 Messenger User:\n${isMessengerUser}\n\n` +

 `🤝 Friend:\n${isFriend}`

 );

 } catch (error) {

 console.error(
 "[FBNAME ERROR]",
 error
 );

 return message.reply(
 "⚠️ Facebook profile আনতে সমস্যা হয়েছে!\n\n" +
 String(
 error?.message ||
 error
 )
 );
 }
 }
};