"use strict";

const {
 getJoinData,
 saveJoinTime,
 init
} = require("../../utils/joindateData");

function formatDate(timestamp) {
 return new Intl.DateTimeFormat("en-GB", {
 timeZone: "Asia/Dhaka",
 day: "2-digit",
 month: "2-digit",
 year: "numeric"
 }).format(new Date(timestamp));
}

function formatTime(timestamp) {
 return new Intl.DateTimeFormat("en-US", {
 timeZone: "Asia/Dhaka",
 hour: "2-digit",
 minute: "2-digit",
 second: "2-digit",
 hour12: true
 }).format(new Date(timestamp));
}

function timeAgo(timestamp) {
 let diff = Date.now() - Number(timestamp);

 if (diff < 0) {
 return "just now";
 }

 const seconds = Math.floor(diff / 1000);
 const minutes = Math.floor(seconds / 60);
 const hours = Math.floor(minutes / 60);
 const days = Math.floor(hours / 24);
 const months = Math.floor(days / 30);
 const years = Math.floor(days / 365);

 const parts = [];

 if (years > 0) {
 parts.push(`${years} year${years !== 1 ? "s" : ""}`);
 diff -= years * 365 * 24 * 60 * 60 * 1000;
 }

 const remainingDays = Math.floor(diff / (24 * 60 * 60 * 1000));

 if (remainingDays > 0) {
 parts.push(`${remainingDays} day${remainingDays !== 1 ? "s" : ""}`);
 diff -= remainingDays * 24 * 60 * 60 * 1000;
 }

 const remainingHours = Math.floor(
 diff / (60 * 60 * 1000)
 );

 if (remainingHours > 0) {
 parts.push(`${remainingHours} hour${remainingHours !== 1 ? "s" : ""}`);
 diff -= remainingHours * 60 * 60 * 1000;
 }

 const remainingMinutes = Math.floor(
 diff / (60 * 1000)
 );

 if (remainingMinutes > 0) {
 parts.push(`${remainingMinutes} minute${remainingMinutes !== 1 ? "s" : ""}`);
 }

 if (!parts.length) {
 return "just now";
 }

 return parts.join(" ") + " ago";
}

function getTargetID(event, args) {

 // Reply
 if (event.messageReply?.senderID) {
 return String(event.messageReply.senderID);
 }

 // Mention
 if (
 event.mentions &&
 Object.keys(event.mentions).length
 ) {
 return String(
 Object.keys(event.mentions)[0]
 );
 }

 // UID
 if (
 args?.[0] &&
 /^\d+$/.test(String(args[0]))
 ) {
 return String(args[0]);
 }

 // Self
 return String(event.senderID);
}

/**
 * Search old Facebook thread history for the original
 * log:subscribe event.
 */
async function findHistoricalJoinTime(
 api,
 threadID,
 targetID
) {
 if (
 typeof api?.getThreadHistory !== "function"
 ) {
 return null;
 }

 const LIMIT = 100;
 const MAX_PAGES = 20;

 let before = Date.now();

 for (let page = 0; page < MAX_PAGES; page++) {

 let history;

 try {
 history = await api.getThreadHistory(
 threadID,
 LIMIT,
 before
 );
 }
 catch (error) {
 console.error(
 "[JOINDATE HISTORY]",
 error?.message || error
 );
 return null;
 }

 if (
 !Array.isArray(history) ||
 history.length === 0
 ) {
 return null;
 }

 let oldestTimestamp = Infinity;

 for (const item of history) {

 const logType =
 item?.logMessageType ||
 item?.eventType;

 if (
 logType === "log:subscribe"
 ) {

 const data =
 item?.logMessageData ||
 item?.eventData ||
 {};

 const participants =
 data?.addedParticipants ||
 data?.participantsAdded ||
 [];

 for (
 const participant of participants
 ) {

 let uid = null;
 let name = "Unknown";

 if (
 typeof participant === "string" ||
 typeof participant === "number"
 ) {
 uid = String(participant);
 }
 else if (participant) {
 uid =
 participant.userFbId ||
 participant.userID ||
 participant.id ||
 participant.user?.id;

 name =
 participant.fullName ||
 participant.name ||
 participant.user?.name ||
 "Unknown";
 }

 if (
 uid &&
 String(uid) ===
 String(targetID)
 ) {

 const timestamp = Number(
 item?.timestamp ||
 item?.timestampPrecise ||
 item?.timestamp_precise ||
 item?.time
 );

 if (
 Number.isFinite(timestamp) &&
 timestamp > 0
 ) {

 /*
 * saveJoinTime() uses INSERT OR IGNORE,
 * so temporarily insert if missing.
 */
 await saveJoinTime(
 threadID,
 targetID,
 name
 );

 /*
 * Replace the temporary timestamp
 * with the real historical timestamp.
 */
 const dataModule =
 require("../../utils/joindateData");

 /*
 * Access the same Sequelize connection
 * through the bot.
 */
 const sequelize =
 global.db?.sequelize;

 if (sequelize) {

 await sequelize.query(
 `
 UPDATE JoinDates
 SET joinTime = :joinTime,
 name = :name
 WHERE threadID = :threadID
 AND userID = :userID
 `,
 {
 replacements: {
 threadID:
 String(threadID),
 userID:
 String(targetID),
 name,
 joinTime:
 timestamp
 }
 }
 );

 }
 else {
 /*
 * If global.db is unavailable,
 * do not claim a historical
 * timestamp was saved.
 */
 return null;
 }

 return await getJoinData(
 threadID,
 targetID
 );
 }
 }
 }
 }

 const ts = Number(
 item?.timestamp ||
 item?.timestampPrecise ||
 item?.timestamp_precise ||
 item?.time
 );

 if (
 Number.isFinite(ts) &&
 ts > 0 &&
 ts < oldestTimestamp
 ) {
 oldestTimestamp = ts;
 }
 }

 if (
 !Number.isFinite(oldestTimestamp) ||
 oldestTimestamp >= before
 ) {
 return null;
 }

 before = oldestTimestamp - 1;

 if (history.length < LIMIT) {
 return null;
 }
 }

 return null;
}

module.exports = {

 config: {
 name: "joindate",

 aliases: [
 "join",
 "joined",
 "jointime"
 ],

 version: "3.0.0",

 author: "Hoon",

 countDown: 3,

 role: 0,

 shortDescription:
 "Show group join date",

 longDescription:
 "Shows when a member joined the group.",

 category: "group"
 },

 onStart: async function ({
 api,
 event,
 args
 }) {

 try {

 await init();

 const threadID =
 String(event.threadID);

 const targetID =
 getTargetID(event, args);

 console.log(
 "[JOINDATE]",
 "threadID =", threadID,
 "targetID =", targetID
 );

 /*
 * First check local database.
 */
 let data =
 await getJoinData(
 threadID,
 targetID
 );

 /*
 * If old member is not in local DB,
 * search Facebook history.
 */
 if (!data) {
 data =
 await findHistoricalJoinTime(
 api,
 threadID,
 targetID
 );
 }

 if (!data) {

 return api.sendMessage(
 "❌ | এই সদস্যের historical Join Time পাওয়া যায়নি।\n\n" +
 "💡 | Facebook history-তেও তার join event পাওয়া যায়নি।",
 threadID,
 event.messageID
 );
 }

 const timestamp =
 Number(data.joinTime);

 if (
 !Number.isFinite(timestamp) ||
 timestamp <= 0
 ) {

 return api.sendMessage(
 "❌ | Join Time data invalid.",
 threadID,
 event.messageID
 );
 }

 let name =
 data.name || "Unknown";

 /*
 * Get latest Facebook name.
 */
 try {

 const info =
 await api.getUserInfo(
 targetID
 );

 if (
 info?.[targetID]?.name
 ) {
 name =
 info[targetID].name;
 }

 }
 catch {}

 const message =
 `╭─「 GROUP JOIN INFO 」\n` +
 `│\n` +
 `│ 👤 Name: ${name}\n` +
 `│ 🆔 UID: ${targetID}\n` +
 `│\n` + `│ 📅 Joined: ${formatDate(timestamp)}\n` + `│ 🕐 Time: ${formatTime(timestamp)}\n` +
 `│ ⏳ Ago: ${timeAgo(timestamp)}\n` + `│\n` +
 `╰──────────────`; 
 return api.sendMessage( message,
 threadID, event.messageID
 ); 
 } catch (error) { console.error( "[JOINDATE CMD]", error
 ); 
 return api.sendMessage( "❌ | Join Date বের করার সময় সমস্যা হয়েছে.\n\n" + `Error: ${error.message}`,
 event.threadID, event.messageID ); } }, onEvent: async function ({
 api, event }) {

 try {

 if (
 event.logMessageType !==
 "log:subscribe"
 ) {
 return;
 }

 const participants =
 event.logMessageData
 ?.addedParticipants ||
 [];

 if (!participants.length) {
 return;
 }

 for ( const participant of participants
 ) {

 const userID =
 participant?.userFbId ||
 participant?.userID ||
 participant?.id;

 if (!userID) {
 continue;
 }

 const name =
 participant?.fullName ||
 participant?.name ||
 "Unknown";

 await saveJoinTime(
 event.threadID, userID,
 name
 );
 }

 }
 catch (error) {

 console.error(
 "[JOINDATE EVENT]", error
 ); }
 } };