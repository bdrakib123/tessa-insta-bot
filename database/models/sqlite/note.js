module.exports = function (sequelize) {
    const { Model, DataTypes } = require("sequelize");

    class Note extends Model {}

    Note.init(
        {
            id: {
                type: DataTypes.INTEGER,
                autoIncrement: true,
                primaryKey: true
            },

            userID: {
                type: DataTypes.STRING,
                allowNull: false
            },

            userName: {
                type: DataTypes.STRING,
                allowNull: false
            },

            noteNumber: {
                type: DataTypes.INTEGER,
                allowNull: false
            },

            content: {
                type: DataTypes.TEXT,
                allowNull: false
            }
        },
        {
            sequelize,
            modelName: "Note",
            tableName: "notes",
            timestamps: true,
            indexes: [
                {
                    unique: true,
                    fields: ["userID", "noteNumber"]
                },
                {
                    fields: ["userID"]
                }
            ]
        }
    );

    return Note;
};
