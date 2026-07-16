"use strict";

const utils = require("../utils.js");

module.exports = function (defaultFuncs, api, ctx) {
  
  // অ্যাটাচমেন্ট আপলোড করার ফাংশন
  function handleUpload(msg, form) {
    if (!msg.attachments || msg.attachments.length === 0) return Promise.resolve();

    const uploads = msg.attachments.map(item => {
      if (!utils.isReadableStream(item)) {
        return Promise.reject({ error: "image should be a readable stream and not " + utils.getType(item) });
      }

      return defaultFuncs
        .postFormData("https://www.facebook.com/ajax/ufi/upload/", ctx.jar, {
          profile_id: ctx.userID,
          source: 19,
          target_id: ctx.userID,
          file: item
        })
        .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
        .then(res => {
          if (res.errors || res.error || !res.payload) throw res;
          return { media: { id: res.payload.fbid } };
        });
    });

    return Promise.all(uploads).then(results => {
      results.forEach(item => form.input.attachments.push(item));
    });
  }

  function handleURL(msg, form) {
    if (typeof msg.url === "string") {
      form.input.attachments = [{ link: { external: { url: msg.url } } }];
    }
  }

  function handleMentions(msg, form) {
    if (!msg.mentions) return;
    for (const item of msg.mentions) {
      const { tag, id, fromIndex } = item;

      if (typeof tag !== "string") throw new Error("Mention tag must be string");
      if (!id) throw new Error("id must be string");
      
      const offset = msg.body.indexOf(tag, fromIndex || 0);
      if (offset < 0) throw new Error(`Mention for "${tag}" not found in message string.`);
      
      form.input.message.ranges.push({
        entity: { id },
        length: tag.length,
        offset
      });
    }
  }

  function handleSticker(msg, form) {
    if (msg.sticker) {
      form.input.attachments = [{ media: { id: msg.sticker } }];
    }
  }

  // গ্রাফকিউএল রিকোয়েস্ট সাবমিট করার ফাংশন
  function createContent(form) {
    return defaultFuncs
      .post("https://www.facebook.com/api/graphql/", ctx.jar, {
        fb_api_caller_class: "RelayModern",
        fb_api_req_friendly_name: "useCometUFICreateCommentMutation",
        variables: JSON.stringify(form),
        server_timestamps: true,
        doc_id: 6993516810709754
      })
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(res => {
        if (res.errors) throw res;
        const node = res.data.comment_create;
        return {
          id: node.feedback_comment_edge.node.id,
          url: node.feedback_comment_edge.node.feedback.url,
          count: node.feedback.total_comment_count
        };
      });
  }

  return function createCommentPost(msg, postID, callback, replyCommentID) {
    let cb;
    const returnPromise = new Promise((resolve, reject) => {
      cb = (error, info) => (info ? resolve(info) : reject(error));
    });

    // ইনপুট ভ্যালিডেশন
    if (typeof msg === "function") {
      const error = "Message must be a string or object!!";
      utils.error("createCommentPost", error);
      msg(error);
      return returnPromise;
    }
    if (typeof postID === "function") {
      const error = "postID must be a string!!";
      utils.error("createCommentPost", error);
      postID(error);
      return returnPromise;
    }
    if (typeof callback === "string") {
      replyCommentID = callback;
      callback = null;
    }
    if (typeof callback === "function") {
      cb = callback;
    }

    const messageType = utils.getType(msg);

    if (messageType === "String") {
      msg = {
        body: msg,
        attachments: [],
        mentions: [],
        sticker: null,
        url: null
      };
    } else if (messageType === "Object") {
      msg.mentions = msg.mentions ? (Array.isArray(msg.mentions) ? msg.mentions : [msg.mentions]) : [];
      msg.attachments = msg.attachments ? (Array.isArray(msg.attachments) ? msg.attachments : [msg.attachments]) : [];
      if (isNaN(msg.sticker)) msg.sticker = null;
      if (msg.body && typeof msg.body === "object") msg.body = JSON.stringify(msg.body);
      if (!msg.body) msg.body = "";
    } else {
      const error = "Message must be a string or object!!";
      utils.error("createCommentPost", error);
      cb(error);
      return returnPromise;
    }

    if (typeof postID !== "string") {
      const error = "postID must be a string!!";
      utils.error("createCommentPost", error);
      cb(error);
      return returnPromise;
    }

    if (typeof replyCommentID !== "string") replyCommentID = null;

    // ফর্ম অবজেক্ট ডিক্লেয়ারেশন
    const form = {
      feedLocation: "NEWSFEED",
      feedbackSource: 1,
      groupID: null,
      input: {
        client_mutation_id: Math.round(Math.random() * 19).toString(),
        actor_id: ctx.userID,
        attachments: [],
        feedback_id: Buffer.from("feedback:" + postID).toString("base64"),
        formatting_style: null,
        message: {
          ranges: [],
          text: msg.body
        },
        reply_comment_parent_fbid: replyCommentID 
          ? (isNaN(replyCommentID) ? replyCommentID : Buffer.from("comment:" + postID + "_" + replyCommentID).toString("base64")) 
          : null,
        reply_target_clicked: !!replyCommentID,
        attribution_id_v2: "CometHomeRoot.react,comet.home,via_cold_start," + Date.now() + ",156248,4748854339,,",
        vod_video_timestamp: null,
        feedback_referrer: "/",
        is_tracking_encrypted: true,
        tracking: [],
        feedback_source: "NEWS_FEED",
        idempotence_token: "client:" + utils.getGUID(),
        session_id: utils.getGUID()
      },
      inviteShortLinkKey: null,
      renderLocation: null,
      scale: 1,
      useDefaultActor: false,
      focusCommentID: null
    };

    // প্রমিজ চেইন এক্সিকিউশন
    handleUpload(msg, form)
      .then(() => handleURL(msg, form))
      .then(() => handleMentions(msg, form))
      .then(() => handleSticker(msg, form))
      .then(() => createContent(form))
      .then(info => cb(null, info))
      .catch(err => {
        utils.error("createCommentPost", err);
        return cb(err); // বাগ ফিক্স করা হয়েছে
      });

    return returnPromise;
  };
};
