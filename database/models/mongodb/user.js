const mongoose = require("mongoose");
const { Schema } = mongoose;

const userModel = new Schema({
        userID: {
                type: String,
                unique: true
        },
        name: String,

        // Gender:
        // 0 = Unknown
        // 1 = Female
        // 2 = Male
        gender: {
                type: Number,
                default: 0
        },

        vanity: String,

        exp: {
                type: Number,
                default: 0
        },

        money: {
                type: Number,
                default: 0
        },

        banned: {
                type: Object,
                default: {}
        },

        settings: {
                type: Object,
                default: {}
        },

        data: {
                type: Object,
                default: {}
        }
}, {
        timestamps: true,
        minimize: false
});

module.exports = mongoose.model("users", userModel);