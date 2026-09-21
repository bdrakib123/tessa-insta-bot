# 🤖 TESSA PRIME BOT

<p align="center">
  <img src="https://i.imgur.com/zf6PcY7.jpeg" alt="Tessa Prime Bot" width="500">
</p>

<h1 align="center">💗 TESSA PRIME</h1>

<p align="center">
  <b>A powerful, customizable and feature-rich Facebook Messenger Bot.</b>
</p>

<p align="center">
  Made with ❤️ by <b>HOON</b>
</p>

---

## ✨ About

**Tessa Prime Bot** is a feature-rich Facebook Messenger bot built with **Node.js**.

It provides entertainment, games, group management, moderation, utility, media and automation features through a modular command system.

---

## 🚀 Features

### 🎮 Games & Entertainment

- 🎰 Slot Game
- 🎡 Spin Game
- 💑 Pair / Crush
- 💋 Kiss
- 👶 Baby
- 🎲 Random Games
- 🏆 Ranking System
- 💰 Economy Features
- 🖼️ Image-based Entertainment

### 🛡️ Group Management

- 👮 Admin-only Commands
- 🚫 Ban / Moderation
- 🔇 Spam Protection
- 🔞 Adult Word Filter
- 👥 User Approval System
- 📋 Pending Group Management
- 🤖 Multi-Bot Detection
- 🧹 Cache Management
- 🔐 Role-based Permissions

### 📥 Media & Downloader

- 🎵 YouTube
- 🎬 TikTok
- 📸 Instagram
- 📌 Pinterest
- 🖼️ Image Search
- 🔎 Search Utilities
- 📺 Video Downloaders

### 🖼️ Image Tools

- Pair Image Generation
- Profile Image Processing
- Image Composition
- Image Upscaling
- 4K Enhancement
- Custom Image APIs
- Jimp / Canvas Processing

### 🌦️ Utilities

- 🌤️ Weather
- 🕌 Prayer / Azan
- ⏰ Auto Time
- 📅 Date & Time
- 🔍 Search
- 👤 User Information
- 👥 Group Information

---

## 📁 Project Structure

Tessa Prime uses a modular architecture where commands, handlers, languages and configuration are separated for easier development and maintenance.

---

## ⚙️ Requirements

- Node.js 20+
- npm 10+
- Git
- Required API Keys
- Proper Bot Configuration

Check installed versions:

    node -v
    npm -v
    git --version

---

## 📥 Installation

Clone the repository:

    git clone https://github.com/bdrakib123/tessa-prime-bot.git

Enter the project:

    cd tessa-prime-bot

Install dependencies:

    npm install

If dependency conflicts occur:

    npm install --legacy-peer-deps

---

## 🔐 Configuration

Configure the required files before starting the bot.

Common configuration files:

- config.json
- account.txt
- .env

### ⚠️ Keep Sensitive Information Private

Never publicly upload:

- Passwords
- Cookies
- AppState
- Access Tokens
- API Keys
- 2FA Secrets
- Private Credentials

Recommended `.gitignore` entries:

    node_modules/
    .env
    account.txt
    appState.json
    cookies.json
    *.log
    config.private.json

---

## ▶️ Start

Start the bot:

    npm start

Or:

    node index.js

For development:

    npm run dev

---

## 🧩 Command System

Tessa Prime uses a modular command architecture.

Commands can contain configuration, execution logic, events, replies and startup handlers.

This makes it easy to add new features without changing the entire bot.

---

## 🎰 Game System

Current game examples:

- Slot
- Spin
- Pair
- Kiss

Possible future games:

- Blackjack
- Dice
- Coin Flip
- Rock Paper Scissors
- Guess
- Quiz
- Trivia
- Mines
- Fishing
- Lottery

---

## 🛡️ Security & Moderation

### Spam Protection

Detects excessive command usage and suspicious activity.

### Adult Filter

Detects configured adult/NSFW words and can apply moderation actions.

### Multi-Bot Detection

Detects suspicious bot-like behavior using multiple event patterns.

### Approval System

Groups can use approval systems to control access to selected bot features.

---

## 🌐 API Integration

Tessa Prime can integrate with external APIs.

Examples:

- YouTube API
- TikTok API
- Instagram API
- Pinterest API
- Weather API
- Image APIs
- Custom APIs

API configuration should preferably use environment variables.

Example:

    API_URL=https://example-api.com
    API_KEY=your_api_key

---

## ☁️ Deployment

Tessa Prime can be deployed on:

- Render
- Replit
- VPS
- Linux Server
- Debian / Ubuntu
- Termux
- UserLAnd

### Render

Build command:

    npm install

Start command:

    npm start

If the project uses an HTTP server, use the platform-provided port:

    const PORT = process.env.PORT || 3000;

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });

---

## 📱 Termux / Android

Install required packages:

    pkg update
    pkg install git nodejs -y

Clone the project:

    git clone https://github.com/bdrakib123/tessa-prime-bot.git
    cd tessa-prime-bot

Install dependencies:

    npm install

Start:

    npm start

---

## 📝 Language System

Tessa Prime uses language files for localized responses.

Example:

    languages/en.lang

Additional languages can be added by creating new language files and adding the required translations.

---

## 🔄 Update

Update the project:

    git pull

Install new dependencies:

    npm install

Restart:

    npm start

---

## 🐛 Troubleshooting

### Dependency Error

Try:

    rm -rf node_modules package-lock.json
    npm cache clean --force
    npm install

If dependency conflicts remain:

    npm install --legacy-peer-deps

### JSON Error

If you see:

    Invalid JSON file

Check for:

- Missing `{` or `}`
- Missing commas
- Extra commas
- Invalid quotes
- Comments inside JSON

Validate JSON:

    node -e "JSON.parse(require('fs').readFileSync('config.json')); console.log('Valid JSON')"

### Port Already in Use

    pkill -f node

Then:

    npm start

---

## 👑 Owner & Developer

<p align="center">
  <b>HOON</b>
</p>

<p align="center">
  TESSA BOT OWNER : HOON
</p>

---

## 🛠️ Built With

- Node.js
- JavaScript
- Express
- Axios
- Jimp
- Canvas
- Custom APIs
- Open-source Libraries

---

## ⚠️ Disclaimer

Tessa Prime is an independent community project.

Use the bot responsibly and follow the terms and policies of the platforms and services you connect it to.

Do not use this project to abuse, spam, harass, impersonate or compromise other users or accounts.

The developer is not responsible for misuse of the software or third-party services.

---

## ⭐ Support

If you find Tessa Prime useful:

 Star the repository  

---

## 📌 Roadmap

- [ ] More Mini Games
- [ ] Improved Economy System
- [ ] Better Moderation
- [ ] More Downloader APIs
- [ ] Better Image Processing
- [ ] Advanced Group Management
- [ ] More Language Support
- [ ] Performance Optimization
- [ ] Better Error Recovery
- [ ] More Developer Tools

---

<p align="center">

# 💗 TESSA PRIME

### Powerful • Modular • Customizable

**Made with ❤️ by HOON**

</p>
