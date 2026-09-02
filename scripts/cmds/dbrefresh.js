const mongoose = require("mongoose");

module.exports = {
	config: {
		name: "dbrefresh",
		version: "3.4",
		author: "Rakib",
		countDown: 10,
		role: 4,

		description: {
			en: "Fast and safe db refresh preserving message counts"
		},

		category: "system",

		guide: {
			en:
				"{pn} → refresh current group & members\n" +
				"{pn} <tid> → refresh specific group by Thread ID\n" +
				"{pn} reconnect → reconnect mongodb"
		}
	},

	onStart: async function ({ args, api, event, message, threadsData, usersData }) {
		try {
			const firstArg = (args[0] || "").toLowerCase();

			// ================= RECONNECT =================
			if (firstArg === "reconnect") {
				try {
					if (mongoose.connection.readyState !== 0) {
						await mongoose.connection.close();
					}

					const mongoUri = process.env.MONGO_URI || global.GoatBot?.config?.database?.uriMongodb;
					if (!mongoUri) {
						return message.reply("❌ | MongoDB URI not found");
					}

					await mongoose.connect(mongoUri);

					return message.reply("✅ | MongoDB reconnected successfully");
				} catch (err) {
					return message.reply("❌ | Reconnect failed\n" + err.message);
				}
			}

			// ================= THREAD SELECTION =================
			let targetThreadID = event.threadID;

			if (args[0] && !isNaN(args[0])) {
				targetThreadID = args[0];
			} else if (firstArg && firstArg !== "thread") {
				return message.reply(
					"⚠️ | Usage:\n" +
					".dbrefresh (current group)\n" +
					".dbrefresh <tid>\n" +
					".dbrefresh reconnect"
				);
			}

			await message.reply(`🔄 | Fetching group data for TID: ${targetThreadID} from Facebook...`);

			// ১. ফেসবুক থেকে ডাটা আনা
			const threadInfo = await api.getThreadInfo(targetThreadID);

			if (!threadInfo) {
				return message.reply(`❌ | Could not fetch group info for TID: ${targetThreadID}`);
			}

			// ২. ডাটাবেসের পুরোনো ডাটা পড়া (যাতে মেসেজ কাউন্ট বা অন্যান্য ফিল্ড ডিলিট না হয়)
			const existingThreadData = (await threadsData.get(targetThreadID)) || {};
			const existingMembers = existingThreadData.members || [];

			// 📌 জেন্ডার কনভার্ট করার লজিক (String -> Number)
			const getGenderNumber = (gender) => {
                                if (typeof gender === "number") {
                                        if ([1, 3, 8].includes(gender)) return 1;
                                        if ([2, 4, 9].includes(gender)) return 2;
                                        return 0;
                                }

                                if (typeof gender === "string") {
                                        const g = gender.trim().toUpperCase();

                                        if ([
                                                "FEMALE",
                                                "FEMALE_SINGULAR",
                                                "FEMALE_SINGULAR_GUESS",
                                                "FEMALE_PLURAL"
                                        ].includes(g)) return 1;

                                        if ([
                                                "MALE",
                                                "MALE_SINGULAR",
                                                "MALE_SINGULAR_GUESS",
                                                "MALE_PLURAL"
                                        ].includes(g)) return 2;

                                        const n = Number(g);
                                        if ([1, 3, 8].includes(n)) return 1;
                                        if ([2, 4, 9].includes(n)) return 2;
                                }

                                return 0;
                        };

			// ৩. পুরানো মেম্বারদের মেসেজ কাউন্ট বজায় রেখে শুধু নাম ও জেন্ডার আপডেট
			const updatedMembers = (threadInfo.userInfo || []).map(newUser => {
			    const newUserID = String(newUser.id);

			    const oldMember =
			        existingMembers.find(member =>
			            String(
			                member?.userID ??
			                member?.id ??
			                ""
			            ) === newUserID
			        ) || {};

			    return {
			        ...oldMember,

			        userID: newUserID,

			        name:
			            newUser.name ||
			            oldMember.name ||
			            "Unknown User",

			        gender:
			            getGenderNumber(newUser.gender),

			        inGroup: true,

			        count:
			            typeof oldMember.count === "number"
			                ? oldMember.count
			                : Number(oldMember.count) || 0
			    };
			});

			// ৪. গ্রুপের মূল ডাটাবেস মার্চ করে সেভ করা
			await threadsData.set(targetThreadID, {
				...existingThreadData, // পুরানো সব কাস্টম ফিল্ড সেফ রাখা হলো
				threadName: threadInfo.threadName,
				participantIDs: threadInfo.participantIDs,
				adminIDs: threadInfo.adminIDs,
				members: updatedMembers
			});

			// ৫. ইউজারের গ্লোবাল ডাটাবেসে মার্চ করে সেভ
			if (threadInfo.userInfo && Array.isArray(threadInfo.userInfo)) {
				for (const user of threadInfo.userInfo) {
					try {
						const existingUserData = (await usersData.get(user.id)) || {};
						await usersData.set(String(user.id), {
                                                        ...existingUserData,

                                                        name:
                                                                user.name ||
                                                                existingUserData.name ||
                                                                "Unknown User",

                                                        gender:
                                                                getGenderNumber(user.gender),

                                                        vanity:
                                                                user.vanity ??
                                                                existingUserData.vanity
                                                });
					} catch (userErr) {
						console.error(`[ DB-REFRESH ] User update skipped for ${user.id}`);
					}
				}
			}

			if (global.gc) global.gc();

			return message.reply(
				`🧹 FAST REFRESH COMPLETE\n\n` +
				`🆔 Thread ID: ${targetThreadID}\n` +
				`📌 Group Name: ${threadInfo.threadName || "No Name"}\n` +
				`👥 Total Members Refreshed: ${(threadInfo.participantIDs || []).length}\n` +
				`🛡 Admin Count: ${(threadInfo.adminIDs || []).length}\n\n` +
				`✅ Refresh all user this group!`
			);

		} catch (err) {
			console.error(err);
			return message.reply("❌ | Refresh failed\n\n" + err.message);
		}
	}
};
