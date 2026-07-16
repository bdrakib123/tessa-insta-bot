'use strict';

const utils = require('../utils.js');

module.exports = function(defaultFuncs, api, ctx) {
  return function setStoryReaction(storyID, react, callback) {
    var cb;
    var returnPromise = new Promise(function(resolve, reject) {
      cb = error => error ? reject(error) : resolve();
    });

    if (typeof react == 'function') {
      callback = react;
      react = 1;
    }
    if (typeof callback == 'function') {
      cb = callback;
    }

    if (!storyID) {
      return cb({ error: 'setStoryReaction: storyID is required.' });
    }

    // সাপোর্ট করা রিঅ্যাকশন ও তাদের টেক্সট ফরম্যাট ম্যাপিং
    var map = {
      1: '👍',
      2: '❤️',
      3: '🤗',
      4: '😆',
      5: '😮',
      6: '😢',
      7: '😡'
    };

    var aliasMap = {
      'like': 1, 'thumbsup': 1, '👍': 1,
      'heart': 2, 'love': 2, '❤️': 2,
      'care': 3, 'hug': 3, '🤗': 3,
      'haha': 4, 'laugh': 4, '😆': 4,
      'wow': 5, 'shock': 5, '😮': 5,
      'sad': 6, 'cry': 6, '😢': 6,
      'angry': 7, 'rage': 7, '😡': 7
    };

    // রিঅ্যাকশন ইনপুট পার্স করা
    var targetReact = 1;
    if (react !== undefined && react !== null) {
      var reactStr = String(react).toLowerCase().trim();
      if (aliasMap[reactStr] !== undefined) {
        targetReact = aliasMap[reactStr];
      } else {
        var reactNum = Number(react);
        if (!isNaN(reactNum) && map[reactNum] !== undefined) {
          targetReact = reactNum;
        }
      }
    }

    var form = {
      fb_api_req_friendly_name: 'useStoriesSendReplyMutation',
      variables: JSON.stringify({
        input: {
          attribution_id_v2: `StoriesCometSuspenseRoot.react,comet.stories.viewer,unexpected,${Date.now()},538296,,;CometHomeRoot.react,comet.home,via_cold_start,${Date.now()},850302,4748854339,`,
          lightweight_reaction_actions: {
            offsets: [0],
            reaction: map[targetReact]
          },
          message: map[targetReact],
          story_id: storyID.toString(),
          story_reply_type: "LIGHT_WEIGHT",
          actor_id: ctx.userID,
          client_mutation_id: String(parseInt(Math.random() * 16))
        }
      }),
      doc_id: '4826141330837571'
    };

    defaultFuncs
      .post('https://www.facebook.com/api/graphql/', ctx.jar, form)
      .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
      .then(function(res) {
        if (!res) {
          throw { error: "setStoryReaction returned empty response." };
        }
        if (res.errors) {
          throw res;
        }
        return cb();
      })
      .catch(function(err) {
        utils.error('setStoryReaction', err);
        return cb(err);
      });

    return returnPromise;
  }
}
