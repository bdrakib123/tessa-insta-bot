let spamModel = null;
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
    getModel,
    increment,
    record,
    getTop,
    getCount,
    getStats,
    getData
};
