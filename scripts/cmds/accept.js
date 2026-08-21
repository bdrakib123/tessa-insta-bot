const moment = require("moment-timezone");

module.exports = {
  config: {
    name: "accept",
    aliases: ["acp"],
    version: "1.0",
    author: "Rakib",
    countDown: 8,
    role: 2,
    shortDescription: "Accept/Delete friend requests",
    longDescription: "Accept or delete Facebook friend requests",
    category: "Utility",
  },

  // =========================================================
  // GRAPHQL ACTION
  // =========================================================
  async action({ api, requesterID, type }) {
    const form = {
      av: api.getCurrentUserID(),
      fb_api_caller_class: "RelayModern",

      variables: {
        input: {
          source: "friends_tab",
          actor_id: api.getCurrentUserID(),
          client_mutation_id: Math.round(Math.random() * 19).toString(),
          friend_requester_id: String(requesterID)
        },
        scale: 3,
        refresh_num: 0
      }
    };

    if (type === "add") {
      form.fb_api_req_friendly_name =
        "FriendingCometFriendRequestConfirmMutation";

      form.doc_id = "3147613905362928";
    } else {
      form.fb_api_req_friendly_name =
        "FriendingCometFriendRequestDeleteMutation";

      form.doc_id = "4108254489275063";
    }

    form.variables = JSON.stringify(form.variables);

    try {
      const response = await api.httpPost(
        "https://www.facebook.com/api/graphql/",
        form
      );

      const data = JSON.parse(response);

      if (data.errors) {
        return {
          success: false,
          error: data.errors
        };
      }

      return {
        success: true,
        data
      };
    } catch (error) {
      return {
        success: false,
        error
      };
    }
  },

  // =========================================================
  // REPLY HANDLER
  // =========================================================
  onReply: async function ({ Reply, event, api, message }) {
    if (Reply.author !== event.senderID) return;

    clearTimeout(Reply.unsendTimeout);

    const body = (event.body || "")
      .replace(/\s+/g, " ")
      .trim();

    const args = body.split(" ");

    /*
     * =======================================================
     * REPLY MODE
     *
     * User:
     *   accept
     *
     * Replying to someone's message
     *
     * -> That message sender's UID will be used.
     * =======================================================
     */

    if (
      event.messageReply &&
      args.length === 1 &&
      (
        args[0].toLowerCase() === "accept" ||
        args[0].toLowerCase() === "acp"
      )
    ) {
      const targetUID = event.messageReply.senderID;

      if (!targetUID) {
        return api.sendMessage(
          "❌ এই message-এর sender ID পাওয়া যায়নি।",
          event.threadID,
          event.messageID
        );
      }

      const result = await module.exports.action({
        api,
        requesterID: targetUID,
        type: "add"
      });

      if (result.success) {
        return api.sendMessage(
          `✅ Friend request accepted.\n\n👤 UID: ${targetUID}`,
          event.threadID,
          event.messageID
        );
      }

      return api.sendMessage(
        `❌ Friend request accept করা যায়নি।\n\n👤 UID: ${targetUID}`,
        event.threadID,
        event.messageID
      );
    }

    /*
     * =======================================================
     * NORMAL LIST MODE
     *
     * add 1
     * del 1
     * add all
     * del all
     * =======================================================
     */

    const action = args[0]?.toLowerCase();

    if (action !== "add" && action !== "del") {
      return api.sendMessage(
        "❌ Invalid command.\n\n" +
        "Examples:\n" +
        "• accept <UID>\n" +
        "• accept (reply to user)\n" +
        "• accept add 1\n" +
        "• accept add all\n" +
        "• accept del 1\n" +
        "• accept del all",
        event.threadID,
        event.messageID
      );
    }

    const success = [];
    const failed = [];

    let targetIndexes = args.slice(1);

    if (!targetIndexes.length) {
      return api.sendMessage(
        `❌ Use:\n${action} <number | all>`,
        event.threadID,
        event.messageID
      );
    }

    if (targetIndexes[0].toLowerCase() === "all") {
      targetIndexes = [];

      for (let i = 1; i <= Reply.listRequest.length; i++) {
        targetIndexes.push(String(i));
      }
    }

    for (const stt of targetIndexes) {
      const index = parseInt(stt) - 1;
      const user = Reply.listRequest[index];

      if (!user) {
        failed.push(`Number ${stt}`);
        continue;
      }

      const targetUID = user.node.id;

      const result = await module.exports.action({
        api,
        requesterID: targetUID,
        type: action
      });

      if (result.success) {
        success.push(user.node.name);
      } else {
        failed.push(user.node.name);
      }
    }

    let msg = "";

    if (success.length) {
      msg +=
        `✅ ${action === "add" ? "Accepted" : "Deleted"}: ${success.length}\n\n` +
        success.join("\n");
    }

    if (failed.length) {
      msg +=
        `\n\n❌ Failed (${failed.length}):\n` +
        failed.join("\n");
    }

    if (!msg) {
      msg = "❌ No valid action processed.";
    }

    api.sendMessage(
      msg,
      event.threadID,
      event.messageID
    );

    await message.unsend(Reply.messageID, event.threadID);
  },

  // =========================================================
  // MAIN COMMAND
  // =========================================================
  onStart: async function ({ event, api, commandName, args }) {

    /*
     * =======================================================
     * 1. REPLY MODE
     *
     * "accept" লিখে কারো message-এ reply করলে
     * সরাসরি সেই user's UID নেওয়া হবে।
     * =======================================================
     */

    if (
      event.messageReply &&
      (!args || args.length === 0)
    ) {
      const targetUID = event.messageReply.senderID;

      if (!targetUID) {
        return api.sendMessage(
          "❌ এই message-এর sender ID পাওয়া যায়নি।",
          event.threadID,
          event.messageID
        );
      }

      const result = await module.exports.action({
        api,
        requesterID: targetUID,
        type: "add"
      });

      if (result.success) {
        return api.sendMessage(
          `✅ Friend request accepted.\n\n👤 UID: ${targetUID}`,
          event.threadID,
          event.messageID
        );
      }

      return api.sendMessage(
        `❌ Friend request accept করা যায়নি।\n\n👤 UID: ${targetUID}`,
        event.threadID,
        event.messageID
      );
    }

    /*
     * =======================================================
     * 2. DIRECT UID MODE
     *
     * accept 10001234567890
     * =======================================================
     */

    if (args && args.length === 1 && /^\d+$/.test(args[0])) {
      const targetUID = args[0];

      const result = await module.exports.action({
        api,
        requesterID: targetUID,
        type: "add"
      });

      if (result.success) {
        return api.sendMessage(
          `✅ Friend request accepted.\n\n👤 UID: ${targetUID}`,
          event.threadID,
          event.messageID
        );
      }

      return api.sendMessage(
        `❌ Friend request accept করা যায়নি।\n\n👤 UID: ${targetUID}`,
        event.threadID,
        event.messageID
      );
    }

    /*
     * =======================================================
     * 3. ADD/DEL + UID MODE
     *
     * accept add UID
     * accept del UID
     * =======================================================
     */

    if (
      args &&
      args.length >= 2 &&
      (args[0].toLowerCase() === "add" ||
        args[0].toLowerCase() === "del") &&
      /^\d+$/.test(args[1])
    ) {
      const type = args[0].toLowerCase();
      const targetUID = args[1];

      const result = await module.exports.action({
        api,
        requesterID: targetUID,
        type
      });

      if (result.success) {
        return api.sendMessage(
          `✅ ${type === "add" ? "Friend request accepted" : "Friend request deleted"}.\n\n👤 UID: ${targetUID}`,
          event.threadID,
          event.messageID
        );
      }

      return api.sendMessage(
        `❌ Action failed.\n\n👤 UID: ${targetUID}`,
        event.threadID,
        event.messageID
      );
    }

    /*
     * =======================================================
     * 4. LIST MODE
     * =======================================================
     */

    const form = {
      av: api.getCurrentUserID(),
      fb_api_req_friendly_name:
        "FriendingCometFriendRequestsRootQueryRelayPreloader",

      fb_api_caller_class: "RelayModern",

      doc_id: "4499164963466303",

      variables: JSON.stringify({
        input: {
          scale: 3
        }
      })
    };

    try {
      const response = await api.httpPost(
        "https://www.facebook.com/api/graphql/",
        form
      );

      const json = JSON.parse(response);

      const listRequest =
        json?.data?.viewer?.friending_possibilities?.edges || [];

      if (!listRequest.length) {
        return api.sendMessage(
          "ℹ️ No pending friend requests.",
          event.threadID,
          event.messageID
        );
      }

      let msg = "📩 Friend Request List:\n";

      let i = 0;

      for (const user of listRequest) {
        i++;

        const node = user.node;

        const name = node?.name || "Unknown";
        const id = node?.id || "Unknown";

        const url = node?.url
          ? node.url.replace("www.facebook", "fb")
          : "N/A";

        let time = "Unknown";

        if (user.time) {
          time = moment(user.time * 1000)
            .tz("Asia/Dhaka")
            .format("DD/MM/YYYY HH:mm:ss");
        }

        msg +=
          `\n${i}. Name: ${name}` +
          `\nID: ${id}` +
          `\nURL: ${url}` +
          `\nTime: ${time}\n`;
      }

      msg +=
        `\nReply with:\n` +
        `• add <number | all>\n` +
        `• del <number | all>`;

      api.sendMessage(
        msg,
        event.threadID,
        (err, info) => {

          if (err || !info) return;

          global.GoatBot.onReply.set(
            info.messageID,
            {
              commandName,

              messageID: info.messageID,

              listRequest,

              author: event.senderID,

              unsendTimeout: setTimeout(() => {
                api.unsendMessage(info.messageID);
              }, module.exports.config.countDown * 20000)
            }
          );
        },
        event.messageID
      );

    } catch (error) {

      console.error("ACCEPT ERROR:", error);

      return api.sendMessage(
        "❌ Friend request list load করা যায়নি।",
        event.threadID,
        event.messageID
      );
    }
  }
};