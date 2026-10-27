module.exports = async function (uriConnect, options = {}) {
    const { Sequelize, Model, DataTypes } = require("sequelize");

    if (!uriConnect)
        throw new Error("PostgreSQL connection URI is missing.");

    // Remove legacy sslmode from the URI to prevent pg-connection-string warning.
    // SSL is configured explicitly below.
    const cleanUri = uriConnect.replace(
        /([?&])sslmode=(?:prefer|require|verify-ca|verify-full)(?:&|$)/i,
        "$1"
    ).replace(/[?&]$/, "");

    const sequelize = new Sequelize(cleanUri, {
        dialect: "postgres",
        logging: false,
        dialectOptions: {
            ssl: {
                require: true,
                rejectUnauthorized: false
            }
        },
        pool: {
            max: 5,
            min: 0,
            idle: 10000,
            acquire: 30000
        },
        retry: {
            max: 3
        }
    });

    class Thread extends Model {}
    Thread.init({
        threadID: {
            type: DataTypes.STRING,
            primaryKey: true
        },
        threadName: DataTypes.STRING,
        threadThemeID: DataTypes.STRING,
        emoji: DataTypes.STRING,
        adminIDs: {
            type: DataTypes.JSONB,
            defaultValue: []
        },
        imageSrc: DataTypes.STRING,
        approvalMode: DataTypes.BOOLEAN,
        members: {
            type: DataTypes.JSONB,
            defaultValue: []
        },
        banned: {
            type: DataTypes.JSONB,
            defaultValue: {}
        },
        settings: {
            type: DataTypes.JSONB,
            defaultValue: {}
        },
        data: {
            type: DataTypes.JSONB,
            defaultValue: {}
        },
        isGroup: DataTypes.BOOLEAN
    }, {
        sequelize,
        modelName: "PostgreSQLThread",
        tableName: "threads",
        timestamps: true
    });

    class User extends Model {}
    User.init({
        userID: {
            type: DataTypes.STRING,
            primaryKey: true
        },
        name: DataTypes.STRING,
        gender: {
            type: DataTypes.INTEGER,
            defaultValue: 0
        },
        vanity: DataTypes.STRING,
        exp: {
            type: DataTypes.BIGINT,
            defaultValue: 0
        },
        money: {
            type: DataTypes.BIGINT,
            defaultValue: 0
        },
        banned: {
            type: DataTypes.JSONB,
            defaultValue: {}
        },
        settings: {
            type: DataTypes.JSONB,
            defaultValue: {}
        },
        data: {
            type: DataTypes.JSONB,
            defaultValue: {}
        }
    }, {
        sequelize,
        modelName: "PostgreSQLUser",
        tableName: "users",
        timestamps: true
    });

    class UserDashboard extends Model {}
    UserDashboard.init({
        email: {
            type: DataTypes.STRING,
            unique: true
        },
        name: DataTypes.STRING,
        password: DataTypes.STRING,
        facebookUserID: {
            type: DataTypes.STRING,
            defaultValue: ""
        },
        isAdmin: {
            type: DataTypes.BOOLEAN,
            defaultValue: false
        }
    }, {
        sequelize,
        modelName: "PostgreSQLUserDashboard",
        tableName: "usersDashboard",
        timestamps: true
    });

    class Global extends Model {}
    Global.init({
        key: {
            type: DataTypes.STRING,
            primaryKey: true
        },
        data: {
            type: DataTypes.JSONB,
            defaultValue: {}
        }
    }, {
        sequelize,
        modelName: "PostgreSQLGlobal",
        tableName: "globals",
        timestamps: true
    });

    class Note extends Model {}
    Note.init({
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
    }, {
        sequelize,
        modelName: "PostgreSQLNote",
        tableName: "notes",
        timestamps: true
    });

    class SpamStat extends Model {}
    SpamStat.init({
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
    }, {
        sequelize,
        modelName: "PostgreSQLSpamStat",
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
    });

    class SpamEvent extends Model {}
    SpamEvent.init({
        id: {
            type: DataTypes.BIGINT,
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
        threadID: {
            type: DataTypes.STRING,
            allowNull: true
        },
        senderID: {
            type: DataTypes.STRING,
            allowNull: true
        }
    }, {
        sequelize,
        modelName: "PostgreSQLSpamEvent",
        tableName: "spam_events",
        timestamps: true,
        indexes: [
            {
                fields: ["createdAt"]
            },
            {
                fields: ["type", "createdAt"]
            },
            {
                fields: ["key", "createdAt"]
            }
        ]
    });

    function wrap(ModelClass) {
        function document(instance) {
            if (!instance)
                return null;

            const plain = instance.get({ plain: true });

            return {
                ...plain,
                _doc: plain,

                get(options = {}) {
                    if (options && options.plain === true)
                        return { ...plain };

                    return { ...plain };
                },

                toObject() {
                    return { ...plain };
                }
            };
        }

        return {
            find(filter = {}) {
                return {
                    async lean() {
                        const rows = await ModelClass.findAll({
                            where: filter
                        });

                        return rows.map(document);
                    }
                };
            },

            async findOne(filter = {}) {
                const row = await ModelClass.findOne({
                    where: filter
                });

                return document(row);
            },

            async create(data) {
                const row = await ModelClass.create(data);
                return document(row);
            },

            async findOneAndUpdate(filter = {}, update = {}) {
                const row = await ModelClass.findOne({
                    where: filter
                });

                if (!row)
                    return null;

                // Support MongoDB-style $set updates.
                const dataToUpdate =
                    update && update.$set
                        ? update.$set
                        : update;

                await row.update(dataToUpdate);
                return document(row);
            },

            async deleteOne(filter = {}) {
                const deleted = await ModelClass.destroy({
                    where: filter
                });

                return {
                    deletedCount: deleted
                };
            },

            async findAll(options = {}) {
                return ModelClass.findAll(options);
            },

            async sync(options = {}) {
                return ModelClass.sync(options);
            },

            _sequelizeModel: ModelClass
        };
    }

    await sequelize.authenticate();

    // PostgreSQL is used only for spam statistics when requested.
    // MongoDB remains the main/legacy database.
    if (options.spamOnly === true) {
        await SpamStat.sync({
            alter: false,
            force: false
        });

        await SpamEvent.sync({
            alter: false,
            force: false
        });

        return {
            spamModel: SpamStat,
            spamEventModel: SpamEvent,
            sequelize
        };
    }

    await sequelize.sync({
        alter: false,
        force: false
    });

    return {
        threadModel: wrap(Thread),
        userModel: wrap(User),
        dashBoardModel: wrap(UserDashboard),
        globalModel: wrap(Global),
        noteModel: Note,
        spamModel: SpamStat,
        spamEventModel: SpamEvent,
        sequelize
    };
};
