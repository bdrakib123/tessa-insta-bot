const mongoose = require("mongoose");
const os = require("os");

const HEARTBEAT_INTERVAL = 30000; // 30 sec
const TIMEOUT_LIMIT = 45000; // 45 sec

const myInstanceId = `${os.hostname()}-${process.pid}`;
const STATE_KEY = Symbol.for("hoon-tessa.autolock");
const state = global[STATE_KEY] || (global[STATE_KEY] = {
  heartbeat: null,
  startPromise: null,
  cleanupPromise: null,
  signalHandlers: null,
  started: false
});

const instanceSchema = new mongoose.Schema({
  _id: {
    type: String,
    default: "main"
  },
  activeInstanceId: String,
  updatedAt: Date
});

const Instance =
  mongoose.models.instancelock ||
  mongoose.model("instancelock", instanceSchema);

module.exports = {
  config: {
    name: "autolock",
    version: "1.0",
    author: "Hoon",
    countDown: 5,
    role: 2,

    shortDescription: {
      en: "Prevent duplicate bot instances"
    },

    description: {
      en: "Keeps only one bot instance active"
    },

    category: "system",

    guide: {
      en: "Auto runs on load"
    }
  },

  onStart: async function () {
    if (state.started)
      return;

    if (state.startPromise)
      return state.startPromise;

    state.startPromise = (async () => {
    try {
      const now = new Date();

      // Atomic lock system
      const lock = await Instance.findOneAndUpdate(
        {
          _id: "main",
          $or: [
            {
              updatedAt: {
                $lt: new Date(Date.now() - TIMEOUT_LIMIT)
              }
            },
            {
              activeInstanceId: myInstanceId
            },
            {
              activeInstanceId: {
                $exists: false
              }
            }
          ]
        },
        {
          activeInstanceId: myInstanceId,
          updatedAt: now
        },
        {
          upsert: true,
          new: true
        }
      );

      // If another instance is active
      if (lock.activeInstanceId !== myInstanceId) {
        console.log(
          `🛑 Another active instance detected (${lock.activeInstanceId})`
        );

        return process.exit(0);
      }

      console.log(`✅ Active instance: ${myInstanceId}`);

      state.started = true;

      if (state.heartbeat)
        clearTimeout(state.heartbeat);

      const heartbeat = async () => {
        state.heartbeat = null;
        if (!state.started)
          return;

        try {
          await Instance.updateOne(
            {
              _id: "main",
              activeInstanceId: myInstanceId
            },
            {
              updatedAt: new Date()
            }
          );
        } catch (err) {
          console.error("❌ Heartbeat failed:", err.message);
        } finally {
          if (state.started) {
            state.heartbeat = setTimeout(heartbeat, HEARTBEAT_INTERVAL);
            state.heartbeat.unref?.();
          }
        }
      };
      state.heartbeat = setTimeout(heartbeat, HEARTBEAT_INTERVAL);
      state.heartbeat.unref?.();

      const cleanup = () => {
        if (state.cleanupPromise)
          return state.cleanupPromise;

        state.cleanupPromise = (async () => {
          state.started = false;
          if (state.heartbeat) {
            clearTimeout(state.heartbeat);
            state.heartbeat = null;
          }

          if (state.signalHandlers) {
            process.off("SIGINT", state.signalHandlers.sigint);
            process.off("SIGTERM", state.signalHandlers.sigterm);
            state.signalHandlers = null;
          }

        try {
          await Instance.deleteOne({
            _id: "main",
            activeInstanceId: myInstanceId
          });

          console.log("🗑️ Instance lock removed");
          } catch (err) {
            console.error("❌ Instance lock cleanup failed:", err.message);
          }

          process.exit(0);
        })();

        return state.cleanupPromise;
      };

      if (!state.signalHandlers) {
        state.signalHandlers = {
          sigint: cleanup,
          sigterm: cleanup
        };
        process.on("SIGINT", state.signalHandlers.sigint);
        process.on("SIGTERM", state.signalHandlers.sigterm);
      }

    } catch (err) {
      console.error("❌ AutoLock Error:", err);
      process.exit(1);
    }
    })();

    try {
      return await state.startPromise;
    } finally {
      state.startPromise = null;
    }
  }
};
