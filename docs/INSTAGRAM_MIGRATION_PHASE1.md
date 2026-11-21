# Instagram migration — Phase 1

## What changed

- The active bootstrap is now `index.js -> tessa.js -> InstaBot.js`.
- Instagram login uses `@eryxenx/insta-chat`; the Facebook FCA package was removed from `package.json`.
- Instagram listener, event normalizer, reply/reaction handlers, and GoatBot-compatible command loader were added.
- The database is a fresh JSON store. Old Facebook MongoDB/PostgreSQL data is not imported.
- Facebook inbox auto-sync was removed. Instagram DMs create/update data as messages arrive.
- The login reads only `INSTAGRAM_COOKIE` or the ignored `instagram-account.txt`; it never reads the old Facebook `account.txt`.
- Optional Google credentials use disabled placeholders so missing OAuth secrets do not stop Instagram startup.
- Dashboard is disabled for the first Instagram boot until its data contract is checked.

## First setup

1. Install dependencies with `npm install` (the old lockfile was removed so npm can create a clean lockfile for the Instagram dependency tree).
2. Add the Instagram session cookie as the Render environment variable `INSTAGRAM_COOKIE`. Do not commit cookies or session files.
3. Add the Instagram user IDs that should have bot-admin privileges to `adminBot` in `config.json`.
4. Start with `npm start`.

The session device/app-state files and `instagram-account.txt` are ignored by Git.

## Not yet production-ready

- No Instagram login has been performed from this branch.
- GitHub Actions is not available for automated tests in this account, so runtime syntax/startup tests still need to be run in Termux or Render before deployment.
- Hoon's command files are retained and loaded through the compatibility layer, but commands that call Facebook-only methods (group administration, Facebook thread metadata, Facebook-specific user/profile methods, etc.) cannot work on Instagram without a separate implementation. Those commands must be audited and disabled or adapted before enabling the bot for normal use.
- The Hoon dashboard remains disabled until its assumptions about Facebook groups and database models are removed.

## Safety

Never copy Facebook appstate, Instagram cookies, database URIs, OAuth secrets, or API keys into the repository. Use environment variables for secrets.
