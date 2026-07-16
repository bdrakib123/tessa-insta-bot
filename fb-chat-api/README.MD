🚀 @cexy/rakibfca

«A modern, fast, and actively maintained Facebook Chat API for Node.js.»

"@cexy/rakibfca" is a powerful Facebook Chat API designed for building Messenger bots with improved performance, stability, and compatibility.

---

📦 Installation

Install the package using npm:

npm install @cexy/rakibfca

---

🚀 Quick Start

const login = require("@cexy/rakibfca");

login(
  {
    appState: require("./appstate.json")
  },
  (err, api) => {
    if (err) return console.error(err);

    console.log("Successfully logged in!");

    api.listenMqtt((err, event) => {
      if (err) return console.error(err);

      console.log(event);
    });
  }
);

---

✨ Features

- ⚡ Fast and optimized performance
- 🔒 Secure AppState login
- 💬 Facebook Messenger API support
- 📩 MQTT event listener
- 🛠️ Regular bug fixes
- 🚀 Better stability
- 📦 Easy to integrate
- ❤️ Actively maintained

---

📋 Requirements

- Node.js 20+
- npm 10+

---

📚 Documentation

Coming soon...

---

🤝 Contributing

Contributions, suggestions, and bug reports are always welcome.

If you find any issues, feel free to open an issue or submit a pull request.

---

📄 License

This project is licensed under the MIT License.

---

👨‍💻 Author

Rakib Hasan

---

⭐ Support

If you like this project, don't forget to ⭐ Star the repository and share it with others.

Happy Coding! 🚀
