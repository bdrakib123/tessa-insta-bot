module.exports = {
	config: {
		name: "limitcheck",
    aliases: ["lmtck"],
		version: "1.0",
		author: "Rakib",
		role: 0,
		countDown: 3,
		shortDescription: "গ্রুপের বর্তমান লিমিট এবং বটের স্ট্যাটাস চেক করুন",
		category: "Utility"
	},

	onStart: async function ({ api, event }) {
		const threadID = event.threadID;

		// যদি মেইন লিমিট সিস্টেম গ্লোবাল অবজেক্ট তৈরি না করে থাকে বা এই গ্রুপের ডেটা না থাকে
		if (!global.__LIMIT_DATA__ || !global.__LIMIT_DATA__[threadID]) {
			return api.sendMessage(
				"ℹ️ এই গ্রুপে এখনো কোনো লিমিট সিস্টেমের ডেটা তৈরি হয়নি। মেইন লিমিট সচল থাকলে বট মেসেজ পাঠালেই এটি অটো জেনারেট হবে।", 
				threadID, 
				event.messageID
			);
		}

		const data = global.__LIMIT_DATA__[threadID];
		const statusDisplay = data.status === "on" ? "🟢 ON (সচল)" : "🔴 OFF (বন্ধ)";
		
		const currentTime = Date.now();
		const twentyMinutes = 20 * 60 * 1000; // ২০ মিনিট মিলিসেকেন্ডে
		const elapsed = currentTime - data.startTime;

		let currentCount = data.count;
		let minutesLeft = 0;

		// যদি অলরেডি ২০ মিনিট পার হয়ে যায়, তাহলে ডিসপ্লেতে কাউন্ট ০ দেখাবে (কারণ পরবর্তী মেসেজেই এটি রিসেট হবে)
		if (elapsed >= twentyMinutes) {
			currentCount = 0;
		} else {
			// ২০ মিনিট পূরণ হতে আর কত মিনিট বাকি আছে
			minutesLeft = Math.ceil((twentyMinutes - elapsed) / 1000 / 60);
		}

		// প্রোগ্রেস বার বা লিমিট শেষ হওয়ার মেসেজ জেনারেট করা
		let limitMessage = `📊 [ Group Limit Check ]\n\n`;
		limitMessage += `Status: ${statusDisplay}\n`;
		limitMessage += `Limit: ${currentCount}/${data.maxLimit} (২০ মিনিটে)\n`;

		if (data.status === "on") {
			if (currentCount >= data.maxLimit) {
				limitMessage += `⚠️ লিমিট শেষ! বট চুপ থাকবে আরও: ${minutesLeft} মিনিট।\n`;
			} else {
				limitMessage += `⏳ রিসেট হতে বাকি: প্রায় ${minutesLeft} মিনিট।\n`;
			}
		} else {
			limitMessage += `✅ লিমিট বন্ধ থাকায় বট আনলিমিটেড রেসপন্স করবে।\n`;
		}

		return api.sendMessage(limitMessage, threadID, event.messageID);
	}
};
