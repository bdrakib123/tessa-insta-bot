const mongoose = require("mongoose");
const { Schema } = mongoose;

const noteModel = new Schema({
    userID: {
        type: String,
        required: true
    },

    userName: {
        type: String,
        default: "Unknown User"
    },

    noteNumber: {
        type: Number,
        required: true
    },

    content: {
        type: String,
        required: true
    }
}, {
    timestamps: true,
    minimize: false
});

noteModel.index(
    { userID: 1, noteNumber: 1 },
    { unique: true }
);

noteModel.index({ userID: 1 });

module.exports = mongoose.model("notes", noteModel);
