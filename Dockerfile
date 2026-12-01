FROM node:22.17.0-bookworm

WORKDIR /app

ENV NODE_ENV=production

# Fail the image build early if the runtime drifts outside package.json engines.
RUN node -e "const [major, minor] = process.versions.node.split('.').map(Number); if (major !== 22 || minor < 17) { throw new Error('This app requires Node.js >=22.17.0 <23; found ' + process.version); }"
ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    gcc \
    pkg-config \
    libcairo2-dev \
    libpango1.0-dev \
    libjpeg-dev \
    libgif-dev \
    librsvg2-dev \
    libpixman-1-dev \
    libpng-dev \
    libsqlite3-dev \
    # Runtime libraries required by @sparticuz/chromium in Debian containers. \
    libnss3 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdrm2 \
    libxkbcommon0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxrandr2 \
    libgbm1 \
    libasound2 \
    libxshmfence1 \
    libx11-xcb1 \
    libxcb-dri3-0 \
    libxss1 \
    libxtst6 \
    libglib2.0-0 \
    libgtk-3-0 \
    libpango-1.0-0 \
    libcairo2 \
    libatspi2.0-0 \
    libfontconfig1 \
    fonts-liberation \
    ffmpeg \
    git \
    curl \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./

RUN npm install --omit=dev --legacy-peer-deps

# Verify the bundled Chromium can actually launch in this image. This catches
# missing shared libraries at build time instead of failing during Instagram login.
RUN node -e 'const chromium = require("@sparticuz/chromium"); const puppeteer = require("puppeteer-core"); (async () => { const executablePath = await chromium.default.executablePath(); const browser = await puppeteer.launch({ executablePath, headless: chromium.default.headless, args: chromium.default.args }); const page = await browser.newPage(); await page.setContent("<title>chromium-smoke-test</title>"); console.log("Chromium launch OK:", await page.title()); await browser.close(); })().catch((error) => { console.error("Chromium smoke test failed:", error); process.exit(1); });'

COPY . .

EXPOSE 3000

CMD ["node", "index.js"]
