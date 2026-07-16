'use strict';

const utils = require('../utils.js');
// @NethWs3Dev

module.exports = function (http, api, ctx) {
  // ডাটা ফরম্যাট করার হেল্পার ফাংশন
  const formatData = (res) => ({
    id: res?.node?.id || null,
    image: res?.node?.image || {},
    package: res?.node?.pack ? {
      name: res.node.pack.name,
      id: res.node.pack.id
    } : {},
    label: res?.node?.label || ""
  });
  
  return function searchStickers(query = '', callback) {
    let resolveFunc = () => {};
    let rejectFunc = () => {};
    const returnPromise = new Promise((resolve, reject) => {
      resolveFunc = resolve;
      rejectFunc = reject;
    });

    if (!callback) {
      callback = (err, data) => {
        if (err) return rejectFunc(err);
        resolveFunc(data);
      };
    }

    const form = {
      fb_api_req_friendly_name: 'StickersFlyoutTagSelectorQuery',
      variables: JSON.stringify({
        stickerWidth: 64,
        stickerHeight: 64,
        stickerInterface: 'messages',
        query
      }),
      doc_id: '4642836929159953'
    };

    http
      .post('https://www.facebook.com/api/graphql/', ctx.jar, form)
      .then(utils.parseAndCheckLogin(ctx, http))
      .then(res => {
        // ডাটা স্ট্রাকচার সেফটি চেক
        const edges = res?.data?.sticker_search?.sticker_results?.edges || [];
        return callback(null, edges.map(formatData));
      })
      .catch(err => {
        utils.error('searchStickers', err);
        return callback(err);
      });

    return returnPromise;
  };
};
