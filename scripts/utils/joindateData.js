"use strict";

const { Sequelize } = require("sequelize");

let sequelize;
let ownConnection = false;

function getDB() {
    if (global.db?.sequelize) {
        return global.db.sequelize;
    }

    if (!sequelize) {
        sequelize = new Sequelize({
            dialect: "sqlite",
            storage: "Fca_Database/database.sqlite",
            logging: false
        });

        ownConnection = true;
    }

    return sequelize;
}

async function init() {
    const db = getDB();

    await db.query(`
        CREATE TABLE IF NOT EXISTS JoinDates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            threadID VARCHAR(100) NOT NULL,
            userID VARCHAR(100) NOT NULL,
            name TEXT DEFAULT 'Unknown',
            joinTime BIGINT NOT NULL,
            source VARCHAR(20) DEFAULT 'event',
            UNIQUE(threadID, userID)
        )
    `);

    // Old database হলে source column add করবে
    try {
        await db.query(`
            ALTER TABLE JoinDates
            ADD COLUMN source VARCHAR(20) DEFAULT 'event'
        `);
    } catch (error) {
        // Column already exists হলে ignore
        if (!String(error.message).includes("duplicate column")) {
            console.error("[JOINDATE] source column:", error.message);
        }
    }

    return db;
}

/**
 * Save actual new join event
 */
async function saveJoinTime(threadID, userID, name = "Unknown") {
    const db = await init();

    await db.query(`
        INSERT INTO JoinDates
            (threadID, userID, name, joinTime, source)
        VALUES
            (:threadID, :userID, :name, :joinTime, 'event')
        ON CONFLICT(threadID, userID)
        DO UPDATE SET
            name = excluded.name,
            joinTime = excluded.joinTime,
            source = 'event'
    `, {
        replacements: {
            threadID: String(threadID),
            userID: String(userID),
            name: name || "Unknown",
            joinTime: Date.now()
        }
    });

    return true;
}

/**
 * Save old member as migration record
 */
async function saveMigrationJoinTime(
    threadID,
    userID,
    name = "Unknown",
    migrationTime = Date.now()
) {
    const db = await init();

    const [result] = await db.query(`
        INSERT OR IGNORE INTO JoinDates
            (threadID, userID, name, joinTime, source)
        VALUES
            (:threadID, :userID, :name, :joinTime, 'migration')
    `, {
        replacements: {
            threadID: String(threadID),
            userID: String(userID),
            name: name || "Unknown",
            joinTime: migrationTime
        }
    });

    return result;
}

async function getJoinData(threadID, userID) {
    const db = await init();

    const [rows] = await db.query(`
        SELECT
            threadID,
            userID,
            name,
            joinTime,
            source
        FROM JoinDates
        WHERE threadID = :threadID
          AND userID = :userID
        LIMIT 1
    `, {
        replacements: {
            threadID: String(threadID),
            userID: String(userID)
        }
    });

    return rows[0] || null;
}

async function updateName(threadID, userID, name) {
    const db = await init();

    await db.query(`
        UPDATE JoinDates
        SET name = :name
        WHERE threadID = :threadID
          AND userID = :userID
    `, {
        replacements: {
            threadID: String(threadID),
            userID: String(userID),
            name: name || "Unknown"
        }
    });
}

async function close() {
    if (ownConnection && sequelize) {
        await sequelize.close();
        sequelize = null;
        ownConnection = false;
    }
}

module.exports = {
    init,
    saveJoinTime,
    saveMigrationJoinTime,
    getJoinData,
    updateName,
    close
};
