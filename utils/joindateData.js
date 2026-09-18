"use strict";

/**
 * Join Date Database
 *
 * Uses the existing Fca_Database/database.sqlite file.
 * If GoatBot's Sequelize instance is available, it is reused.
 * Otherwise a local Sequelize connection is created.
 */

const path = require("path");
const { Sequelize } = require("sequelize");

let tableReady = false;
let tablePromise = null;
let localSequelize = null;

async function getDB() {
    // Prefer GoatBot's existing Sequelize connection.
    if (global.db?.sequelize) {
        return global.db.sequelize;
    }

    // Fallback: directly use the existing SQLite database.
    if (!localSequelize) {
        localSequelize = new Sequelize({
            dialect: "sqlite",
            storage: path.join(
                process.cwd(),
                "Fca_Database",
                "database.sqlite"
            ),
            logging: false
        });
    }

    return localSequelize;
}

async function ensureTable() {
    if (tableReady) {
        return;
    }

    if (tablePromise) {
        return tablePromise;
    }

    tablePromise = (async () => {
        const sequelize = await getDB();

        await sequelize.query(`
            CREATE TABLE IF NOT EXISTS JoinDates (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                threadID VARCHAR(100) NOT NULL,
                userID VARCHAR(100) NOT NULL,
                name TEXT DEFAULT 'Unknown',
                joinTime BIGINT NOT NULL,
                UNIQUE(threadID, userID)
            )
        `);

        tableReady = true;
    })();

    try {
        await tablePromise;
    }
    finally {
        tablePromise = null;
    }
}

async function saveJoinTime(threadID, userID, name = "Unknown") {
    threadID = String(threadID);
    userID = String(userID);
    name = name || "Unknown";

    if (!threadID || !userID) {
        return false;
    }

    await ensureTable();

    const sequelize = await getDB();

    await sequelize.query(
        `
        INSERT OR IGNORE INTO JoinDates
        (threadID, userID, name, joinTime)
        VALUES (:threadID, :userID, :name, :joinTime)
        `,
        {
            replacements: {
                threadID,
                userID,
                name,
                joinTime: Date.now()
            }
        }
    );

    return true;
}

async function getJoinData(threadID, userID) {
    threadID = String(threadID);
    userID = String(userID);

    await ensureTable();

    const sequelize = await getDB();

    const [rows] = await sequelize.query(
        `
        SELECT
            threadID,
            userID,
            name,
            joinTime
        FROM JoinDates
        WHERE threadID = :threadID
          AND userID = :userID
        LIMIT 1
        `,
        {
            replacements: {
                threadID,
                userID
            }
        }
    );

    return rows.length ? rows[0] : null;
}

async function updateName(threadID, userID, name) {
    if (!name) {
        return false;
    }

    await ensureTable();

    const sequelize = await getDB();

    await sequelize.query(
        `
        UPDATE JoinDates
        SET name = :name
        WHERE threadID = :threadID
          AND userID = :userID
        `,
        {
            replacements: {
                threadID: String(threadID),
                userID: String(userID),
                name
            }
        }
    );

    return true;
}

async function init() {
    try {
        await ensureTable();
        return true;
    }
    catch (error) {
        console.error(
            "[JOINDATE] Database initialization failed:",
            error.message
        );
        return false;
    }
}

module.exports = {
    saveJoinTime,
    getJoinData,
    updateName,
    init
};
