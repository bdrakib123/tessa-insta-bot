module.exports = function (sequelize) {
    const { Model, DataTypes } = require("sequelize");

    class SpamStat extends Model {}

    SpamStat.init(
        {
            id: {
                type: DataTypes.INTEGER,
                autoIncrement: true,
                primaryKey: true
            },

            type: {
                type: DataTypes.STRING,
                allowNull: false
            },

            key: {
                type: DataTypes.STRING,
                allowNull: false
            },

            count: {
                type: DataTypes.BIGINT,
                allowNull: false,
                defaultValue: 0
            }
        },
        {
            sequelize,
            modelName: "SpamStat",
            tableName: "spam_stats",
            timestamps: true,

            indexes: [
                {
                    unique: true,
                    fields: ["type", "key"]
                },
                {
                    fields: ["type", "count"]
                }
            ]
        }
    );

    return SpamStat;
};
