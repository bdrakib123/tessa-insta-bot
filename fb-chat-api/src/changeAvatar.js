"use strict";

const utils = require("../utils");
const axios = require("axios"); // রিকোয়ার ওপরে নিয়ে আসা হলো পারফরম্যান্সের জন্য

/**
 * It posts an image to a Facebook profile
 */
async function postImage(Api, BotID, form) {
    const Data = await Api.httpPostFormData(
        `https://www.facebook.com/profile/picture/upload/?profile_id=${BotID}&photo_source=57&av=${BotID}`, 
        form
    );
    return JSON.parse(Data.split("for (;;);")[1]);
}

module.exports = function(defaultFuncs, api, ctx) {
    /* Changing the profile picture of the bot. */
    return function changeAvt(link, caption, callback) {
        let resolveFunc = () => {};
        let rejectFunc = () => {};
        const returnPromise = new Promise((resolve, reject) => {
            resolveFunc = resolve;
            rejectFunc = reject;
        });

        if (!callback) {
            callback = function(err, data) {
                if (err) return rejectFunc(err);
                resolveFunc(data);
            };
        }

        // পুরো অ্যাসিনক্রোনাস ফ্লো-কে হ্যান্ডেল করার জন্য একটি IIFE async ফাংশন
        (async () => {
            try {
                // ১. ইমেজ স্ট্রিম ফিচ করা
                const response = await axios.get(link, { responseType: "stream" });
                
                // ২. ফেসবুকে ইমেজ আপলোড করা
                const uploadRes = await postImage(api, ctx.userID, { file: response.data });
                if (uploadRes.error) {
                    throw new utils.CustomError({ 
                        error: uploadRes.error, 
                        des: uploadRes.error.errorDescription 
                    });
                }

                // ৩. গ্রাফকিউএল ফর্ম ডেটা রেডি করা
                const form = {
                    av: ctx.userID,
                    fb_api_req_friendly_name: "ProfileCometProfilePictureSetMutation",
                    fb_api_caller_class: "RelayModern",
                    doc_id: "5066134240065849",
                    variables: JSON.stringify({
                        input: {
                            caption: caption || "",
                            existing_photo_id: uploadRes.payload.fbid,
                            expiration_time: null,
                            profile_id: ctx.userID,
                            profile_pic_method: "EXISTING",
                            profile_pic_source: "TIMELINE",
                            scaled_crop_rect: { height: 1, width: 1, x: 0, y: 0 },
                            skip_cropping: true,
                            actor_id: ctx.userID,
                            client_mutation_id: Math.round(Math.random() * 19).toString()
                        },
                        isPage: false,
                        isProfile: true,
                        scale: 3,
                    })
                };

                // ৪. ফেসবুক মিউটেশন রিকোয়েস্ট পাঠানো
                const resData = await defaultFuncs.post("https://www.facebook.com/api/graphql/", ctx.jar, form);
                const checkedData = utils.parseAndCheckLogin(ctx, defaultFuncs)(resData);

                if (checkedData.error) throw checkedData;

                return callback(null, true);
            } catch (err) {
                utils.error("changeAvt", err);
                return callback(err);
            }
        })();

        return returnPromise;
    };
};
