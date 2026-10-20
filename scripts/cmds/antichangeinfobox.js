const {
  hasCurrentUserPermission,
  hasUserRolePermission
} = require("../utils/rolePermissions");
const { getStreamFromURL, uploadImgbb } = global.utils;

module.exports = {
  config: {
    name: "antichangeinfobox",
    aliases: ["aci"],
    version: "2.0",
    author: "Hoon",
    countDown: 5,
    role: 0,

    description: {
      vi: "Bật tắt chức năng chống thành viên đổi thông tin box chat của bạn",
      en: "Turn on/off anti change info box"
    },

    category: "box chat",

    guide: {
      en:
        "{pn} avt [on|off]\n" +
        "{pn} name [on|off]\n" +
        "{pn} nickname [on|off]\n" +
        "{pn} theme [on|off]\n" +
        "{pn} emoji [on|off]"
    }
  },

  langs: {
    en: {
      antiChangeAvatarOn: "✅ Anti-change avatar enabled.",
      antiChangeAvatarOff: "❌ Anti-change avatar disabled.",
      missingAvt: "❌ This group does not have a saved avatar.",

      antiChangeNameOn: "✅ Anti-change group name enabled.",
      antiChangeNameOff: "❌ Anti-change group name disabled.",

      antiChangeNicknameOn: "✅ Anti-change nickname enabled.",
      antiChangeNicknameOff: "❌ Anti-change nickname disabled.",

      antiChangeThemeOn: "✅ Anti-change theme enabled.",
      antiChangeThemeOff: "❌ Anti-change theme disabled.",

      antiChangeEmojiOn: "✅ Anti-change emoji enabled.",
      antiChangeEmojiOff: "❌ Anti-change emoji disabled.",

      antiChangeAvatarAlreadyOn:
        "🚫 Group avatar is protected. Restoring saved avatar...",

      antiChangeAvatarAlreadyOnButMissingAvt:
        "🚫 Group avatar is protected, but no saved avatar was found.",

      antiChangeNameAlreadyOn:
        "🚫 Group name is protected. Restoring saved name...",

      antiChangeNicknameAlreadyOn:
        "🚫 Nickname is protected. Restoring saved nickname...",

      antiChangeThemeAlreadyOn:
        "🚫 Group theme is protected. Restoring saved theme...",

      antiChangeEmojiAlreadyOn:
        "🚫 Group emoji is protected. Restoring saved emoji...",

      databaseError:
        "❌ Failed to save anti-change settings for this group."
    },

    vi: {
      antiChangeAvatarOn: "Đã bật chức năng chống đổi avatar box chat",
      antiChangeAvatarOff: "Đã tắt chức năng chống đổi avatar box chat",
      missingAvt: "Bạn chưa đặt avatar cho box chat",

      antiChangeNameOn: "Đã bật chức năng chống đổi tên box chat",
      antiChangeNameOff: "Đã tắt chức năng chống đổi tên box chat",

      antiChangeNicknameOn:
        "Đã bật chức năng chống đổi nickname box chat",
      antiChangeNicknameOff:
        "Đã tắt chức năng chống đổi nickname box chat",

      antiChangeThemeOn:
        "Đã bật chức năng chống đổi theme box chat",
      antiChangeThemeOff:
        "Đã tắt chức năng chống đổi theme box chat",

      antiChangeEmojiOn:
        "Đã bật chức năng chống đổi emoji box chat",
      antiChangeEmojiOff:
        "Đã tắt chức năng chống đổi emoji box chat",

      antiChangeAvatarAlreadyOn:
        "Hiện tại box chat của bạn đang bật chức năng cấm thành viên đổi avatar",

      antiChangeAvatarAlreadyOnButMissingAvt:
        "Hiện tại box chat đang bật chống đổi avatar nhưng chưa có avatar lưu",

      antiChangeNameAlreadyOn:
        "Hiện tại box chat đang bật chức năng cấm thành viên đổi tên",

      antiChangeNicknameAlreadyOn:
        "Hiện tại box chat đang bật chức năng cấm thành viên đổi nickname",

      antiChangeThemeAlreadyOn:
        "Hiện tại box chat đang bật chức năng cấm thành viên đổi theme",

      antiChangeEmojiAlreadyOn:
        "Hiện tại box chat đang bật chức năng cấm thành viên đổi emoji",

      databaseError:
        "Không thể lưu cài đặt anti-change cho box chat này."
    }
  },

  onStart: async function ({
    message,
    event,
    args,
    threadsData,
    getLang
  }) {
    const type = String(args[0] || "").toLowerCase();
    const action = String(args[1] || "").toLowerCase();

    if (!["on", "off"].includes(action)) {
      return message.SyntaxError();
    }

    const threadID = String(event.threadID);

    /*
     * IMPORTANT:
     * Every setting is stored under this threadID only.
     */
    async function saveSetting(key, value, enabled) {
      try {
        if (enabled) {
          await threadsData.set(
            threadID,
            value,
            `data.antiChangeInfoBox.${key}`
          );
        } else {
          /*
           * Don't save false.
           * Remove the setting from this group's object.
           */
          try {
            await threadsData.remove(
              threadID,
              `data.antiChangeInfoBox.${key}`
            );
          } catch {
            /*
             * Some versions of GoatBot may not expose
             * nested remove(). Fallback to setting undefined
             * is intentionally avoided.
             */
          }
        }

        return true;
      } catch (err) {
        console.error(
          `[ACI] Failed to save ${key} for thread ${threadID}:`,
          err
        );

        return false;
      }
    }

    try {
      /*
       * Make sure this thread exists in the bot database/cache.
       */
      let threadData = await threadsData.get(threadID);

      if (!threadData) {
        console.error(
          `[ACI] Thread data not found: ${threadID}`
        );

        return message.reply(getLang("databaseError"));
      }

      switch (type) {
        case "avt":
        case "avatar":
        case "image": {
          if (action === "off") {
            const ok = await saveSetting(
              "avatar",
              null,
              false
            );

            return message.reply(
              ok
                ? getLang("antiChangeAvatarOff")
                : getLang("databaseError")
            );
          }

          const imageSrc = threadData.imageSrc;

          if (!imageSrc) {
            return message.reply(getLang("missingAvt"));
          }

          const newImageSrc = await uploadImgbb(imageSrc);

          if (!newImageSrc?.image?.url) {
            return message.reply(getLang("databaseError"));
          }

          const ok = await saveSetting(
            "avatar",
            newImageSrc.image.url,
            true
          );

          return message.reply(
            ok
              ? getLang("antiChangeAvatarOn")
              : getLang("databaseError")
          );
        }

        case "name": {
          if (action === "off") {
            const ok = await saveSetting(
              "name",
              null,
              false
            );

            return message.reply(
              ok
                ? getLang("antiChangeNameOff")
                : getLang("databaseError")
            );
          }

          const ok = await saveSetting(
            "name",
            threadData.threadName,
            true
          );

          return message.reply(
            ok
              ? getLang("antiChangeNameOn")
              : getLang("databaseError")
          );
        }

        case "nickname": {
          if (action === "off") {
            const ok = await saveSetting(
              "nickname",
              null,
              false
            );

            return message.reply(
              ok
                ? getLang("antiChangeNicknameOff")
                : getLang("databaseError")
            );
          }

          const members = Array.isArray(threadData.members)
            ? threadData.members
            : [];

          const nicknameData = {};

          for (const user of members) {
            if (!user?.userID) continue;

            nicknameData[String(user.userID)] =
              user.nickname ?? null;
          }

          const ok = await saveSetting(
            "nickname",
            nicknameData,
            true
          );

          return message.reply(
            ok
              ? getLang("antiChangeNicknameOn")
              : getLang("databaseError")
          );
        }

        case "theme": {
          if (action === "off") {
            const ok = await saveSetting(
              "theme",
              null,
              false
            );

            return message.reply(
              ok
                ? getLang("antiChangeThemeOff")
                : getLang("databaseError")
            );
          }

          const ok = await saveSetting(
            "theme",
            threadData.threadThemeID,
            true
          );

          return message.reply(
            ok
              ? getLang("antiChangeThemeOn")
              : getLang("databaseError")
          );
        }

        case "emoji": {
          if (action === "off") {
            const ok = await saveSetting(
              "emoji",
              null,
              false
            );

            return message.reply(
              ok
                ? getLang("antiChangeEmojiOff")
                : getLang("databaseError")
            );
          }

          const ok = await saveSetting(
            "emoji",
            threadData.emoji,
            true
          );

          return message.reply(
            ok
              ? getLang("antiChangeEmojiOn")
              : getLang("databaseError")
          );
        }

        default:
          return message.SyntaxError();
      }
    } catch (err) {
      console.error(
        `[ACI] Command error | threadID: ${threadID}`,
        err
      );

      return message.reply(getLang("databaseError"));
    }
  },

  onEvent: async function ({
    message,
    event,
    threadsData,
    role,
    api,
    getLang
  }) {
    const {
      threadID,
      logMessageType,
      logMessageData,
      author
    } = event;

    const tid = String(threadID);

    const threadData =
      await threadsData.get(tid);

    try {
      const dataAntiChange =
        await threadsData.get(
          tid,
          "data.antiChangeInfoBox",
          {}
        ) || {};

      switch (logMessageType) {
        /*
         * =========================
         * GROUP AVATAR
         * =========================
         */
        case "log:thread-image": {
          if (!Object.prototype.hasOwnProperty.call(
            dataAntiChange,
            "avatar"
          )) {
            return;
          }

          return async function () {
            try {
              if (
                !hasUserRolePermission(author, 1, threadData) &&
                api.getCurrentUserID() !== author
              ) {
                message.reply(
                  dataAntiChange.avatar !== "REMOVE"
                    ? getLang(
                        "antiChangeAvatarAlreadyOn"
                      )
                    : getLang(
                        "antiChangeAvatarAlreadyOnButMissingAvt"
                      )
                );

                if (
                  dataAntiChange.avatar !== "REMOVE"
                ) {
                  await api.changeGroupImage(
                    await getStreamFromURL(
                      dataAntiChange.avatar
                    ),
                    tid
                  );
                }
              } else {
                const imageSrc = logMessageData?.url;

                if (!imageSrc) {
                  await threadsData.set(
                    tid,
                    "REMOVE",
                    "data.antiChangeInfoBox.avatar"
                  );
                  return;
                }

                const newImageSrc =
                  await uploadImgbb(imageSrc);

                if (newImageSrc?.image?.url) {
                  await threadsData.set(
                    tid,
                    newImageSrc.image.url,
                    "data.antiChangeInfoBox.avatar"
                  );
                }
              }
            } catch (err) {
              console.error(
                `[ACI] Avatar event error | ${tid}:`,
                err
              );
            }
          };
        }

        /*
         * =========================
         * GROUP NAME
         * =========================
         */
        case "log:thread-name": {
          if (!Object.prototype.hasOwnProperty.call(
            dataAntiChange,
            "name"
          )) {
            return;
          }

          return async function () {
            try {
              if (
                !hasUserRolePermission(author, 1, threadData) &&
                api.getCurrentUserID() !== author
              ) {
                message.reply(
                  getLang("antiChangeNameAlreadyOn")
                );

                await api.setTitle(
                  dataAntiChange.name,
                  tid
                );
              } else {
                const name =
                  logMessageData?.name;

                if (name != null) {
                  await threadsData.set(
                    tid,
                    name,
                    "data.antiChangeInfoBox.name"
                  );
                }
              }
            } catch (err) {
              console.error(
                `[ACI] Name event error | ${tid}:`,
                err
              );
            }
          };
        }

        /*
         * =========================
         * NICKNAME
         * =========================
         */
        case "log:user-nickname": {
          if (!Object.prototype.hasOwnProperty.call(
            dataAntiChange,
            "nickname"
          )) {
            return;
          }

          return async function () {
            try {
              const {
                nickname,
                participant_id
              } = logMessageData || {};

              if (!participant_id) return;

              const uid = String(participant_id);

              if (
                !hasUserRolePermission(author, 1, threadData) &&
                api.getCurrentUserID() !== author
              ) {
                message.reply(
                  getLang(
                    "antiChangeNicknameAlreadyOn"
                  )
                );

                const oldNickname =
                  dataAntiChange.nickname?.[uid];

                if (
                  oldNickname !== undefined
                ) {
                  await api.changeNickname(
                    oldNickname,
                    tid,
                    uid
                  );
                }
              } else {
                await threadsData.set(
                  tid,
                  nickname,
                  `data.antiChangeInfoBox.nickname.${uid}`
                );
              }
            } catch (err) {
              console.error(
                `[ACI] Nickname event error | ${tid}:`,
                err
              );
            }
          };
        }

        /*
         * =========================
         * THEME
         * =========================
         */
        case "log:thread-color": {
          if (!Object.prototype.hasOwnProperty.call(
            dataAntiChange,
            "theme"
          )) {
            return;
          }

          return async function () {
            try {
              if (
                !hasUserRolePermission(author, 1, threadData) &&
                api.getCurrentUserID() !== author
              ) {
                message.reply(
                  getLang(
                    "antiChangeThemeAlreadyOn"
                  )
                );

                await api.changeThreadColor(
                  dataAntiChange.theme ||
                    "196241301102133",
                  tid
                );
              } else {
                const themeID =
                  logMessageData?.theme_id;

                if (themeID != null) {
                  await threadsData.set(
                    tid,
                    themeID,
                    "data.antiChangeInfoBox.theme"
                  );
                }
              }
            } catch (err) {
              console.error(
                `[ACI] Theme event error | ${tid}:`,
                err
              );
            }
          };
        }

        /*
         * =========================
         * EMOJI
         * =========================
         */
        case "log:thread-icon": {
          if (!Object.prototype.hasOwnProperty.call(
            dataAntiChange,
            "emoji"
          )) {
            return;
          }

          return async function () {
            try {
              if (
                !hasUserRolePermission(author, 1, threadData) &&
                api.getCurrentUserID() !== author
              ) {
                message.reply(
                  getLang(
                    "antiChangeEmojiAlreadyOn"
                  )
                );

                await api.changeThreadEmoji(
                  dataAntiChange.emoji,
                  tid
                );
              } else {
                const emoji =
                  logMessageData?.thread_icon;

                if (emoji != null) {
                  await threadsData.set(
                    tid,
                    emoji,
                    "data.antiChangeInfoBox.emoji"
                  );
                }
              }
            } catch (err) {
              console.error(
                `[ACI] Emoji event error | ${tid}:`,
                err
              );
            }
          };
        }
      }
    } catch (err) {
      console.error(
        `[ACI] Event error | threadID: ${tid}`,
        err
      );
    }
  }
};
