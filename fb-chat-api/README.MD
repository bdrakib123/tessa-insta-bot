@cexy/hoonfca

A modern, fast, and actively maintained Facebook Chat API for Node.js.
Built for Messenger bots with improved stability, performance, and compatibility.

---

📦 Installation

Install the package using npm:

npm install @cexy/rakibfca

---

🚀 Usage

const login = require("@cexy/hoonfca");

login(
  {
    appState: require("./appstate.json")
  },
  (err, api) => {
    if (err) return console.error(err);

    console.log("Logged in as:", api.getCurrentUserID());

    api.listenMqtt((err, event) => {
      if (err) return console.error(err);

      console.log(event);
    });
  }
);

---

✨ Features

- ⚡ Fast and lightweight
- 🔒 AppState login support
- 💬 Messenger API support
- 📩 MQTT listener
- 🛠️ Regular bug fixes
- 🚀 Performance improvements
- 📦 Easy integration with Node.js projects

---

📋 Requirements

- Node.js 20+
- npm 10+

---

📖 Installation Example

mkdir goat-bot-v2
cd goat-bot-v2
npm init -y
npm install @cexy/rakibfca

---

🤝 Contributing

Contributions, bug reports, and feature requests are always welcome.

---

📄 License

MIT License

---

👨‍💻 Author

Rakib Hasan

NPM: @cexy/hoonfca
