let spamModel = null;
let spamEventModel = null;
let initPromise = null;
let writeQueue = Promise.resolve();

async function init() {
    if (spamModel)
        return spamModel;

    if (initPromise)
        return await initPromise;

    initPromise = (async () => {
        if (global.db?.spamModel) {
            spamModel = global.db.spamModel;

            if (typeof spamModel.sync === "function")
                await spamModel.sync({ force: false });

            return spamModel;
        }

        // Spam statistics require PostgreSQL.
        // Do NOT fallback to SQLite.
        return null;
    })();

    try {
        return await initPromise;
    } finally {
        initPromise = null;
    }
}

function setModel(model) {
    if (model)
        spamModel = model;

    return spamModel;
}

function setEventModel(model) {
    if (model)
        spamEventModel = model;

    return spamEventModel;
}

function getEventModel() {
    return spamEventModel;
}

async function getModel() {
    if (spamModel)
        return spamModel;

    if (global.db?.spamModel) {
        spamModel = global.db.spamModel;
        return spamModel;
    }

    return await init();
}

async function increment(type, key) {
    if (!key)
        return null;

    const model = await getModel();

    // PostgreSQL unavailable → don't write spam data anywhere else.
    if (!model)
        return null;

    const job = async () => {
        const [row, created] = await model.findOrCreate({
            where: {
                type,
                key: String(key)
            },
            defaults: {
                count: 1
            }
        });

        if (!created) {
            await row.increment("count");
            await row.reload();
        }

        return row;
    };

    const result = writeQueue.then(job, job);

    writeQueue = result.catch(() => {});

    return await result;
}

async function record({ threadID, senderID, commandName }) {
    const jobs = [];

    if (senderID)
        jobs.push(increment("user", senderID));

    if (threadID)
        jobs.push(increment("thread", threadID));

    if (commandName)
        jobs.push(increment("command", commandName));

    await Promise.all(jobs);

    // Exact response timestamp for historical time-range statistics.
    if (spamEventModel && commandName) {
        await spamEventModel.create({
            type: String(commandName).split(":")[0],
            key: String(commandName),
            threadID: threadID ? String(threadID) : null,
            senderID: senderID ? String(senderID) : null
        });
    }
}

async function getPeriodCounts() {
    if (!spamEventModel)
        return {
            hour1: 0,
            hours24: 0,
            days7: 0,
            days15: 0,
            days30: 0,
            months6: 0,
            year1: 0
        };

    const now = Date.now();

    const periods = {
        hour1: 60 * 60 * 1000,
        hours24: 24 * 60 * 60 * 1000,
        days7: 7 * 24 * 60 * 60 * 1000,
        days15: 15 * 24 * 60 * 60 * 1000,
        days30: 30 * 24 * 60 * 60 * 1000,
        months6: 180 * 24 * 60 * 60 * 1000,
        year1: 365 * 24 * 60 * 60 * 1000
    };

    const result = {};

    for (const [name, duration] of Object.entries(periods)) {
        result[name] = await spamEventModel.count({
            where: {
                createdAt: {
                    [require("sequelize").Op.gte]: new Date(now - duration)
                }
            }
        });
    }

    return result;
}

async function getTop(type, limit = 10) {
    const model = await getModel();

    if (!model)
        return [];

    return model.findAll({
        where: { type },
        order: [["count", "DESC"]],
        limit,
        raw: true
    });
}

async function getCount(type, key) {
    const model = await getModel();

    if (!model)
        return 0;

    const row = await model.findOne({
        where: {
            type,
            key: String(key)
        },
        raw: true
    });

    return row ? Number(row.count) : 0;
}

async function getStats() {
    const model = await getModel();

    if (!model) {
        return {
            total: 0,
            users: {},
            threads: {},
            commands: {}
        };
    }

    const rows = await model.findAll({
        raw: true
    });

    const result = {
        total: 0,
        users: {},
        threads: {},
        commands: {}
    };

    for (const row of rows) {
        const count = Number(row.count) || 0;

        if (row.type === "user")
            result.users[row.key] = count;
        else if (row.type === "thread")
            result.threads[row.key] = count;
        else if (row.type === "command")
            result.commands[row.key] = count;

        result.total += count;
    }

    return result;
}

async function getData() {
    return getStats();
}

module.exports = {
    init,
    setModel,
    setEventModel,
    getEventModel,
    getModel,
    increment,
    record,
    getTop,
    getCount,
    getPeriodCounts,
    getStats,
    getData
};
