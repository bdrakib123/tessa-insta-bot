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

## Command audit progress

- Removed 102 commands that depend on unsupported Facebook/Messenger account, group-admin, group-event, or legacy database behavior.
- Adapted or rewritten 12 commands for Instagram profile/DM behavior or corrected API argument signatures.
- 241 command JavaScript files remain; they are not all certified by runtime tests.
- The detailed staged compatibility list and known caveats are in `docs/INSTAGRAM_COMMAND_COMPATIBILITY.md`.
- Group-admin-only controls and the old notification-group workflow are not part of the supported Instagram feature set.

## First setup

1. Install dependencies with `npm install` (the old lockfile was removed so npm can create a clean lockfile for the Instagram dependency tree).
2. Add the Instagram session cookie as the Render environment variable `INSTAGRAM_COOKIE`. Do not commit cookies or session files.
3. Add the Instagram user IDs that should have bot-admin privileges to `adminBot` in `config.json`.
4. Start with `npm start`.

The session device/app-state files and `instagram-account.txt` are ignored by Git.

## Not yet production-ready

- No Instagram login has been performed from this branch.
- GitHub Actions is not available for automated tests in this account, so runtime syntax/startup tests still need to be run in Termux or Render before deployment.
- The command audit is staged: 102 unsupported or unsafe commands have been removed and multiple commands adapted, but the 242 remaining files have not all been individually verified or runtime-tested. See the compatibility report before enabling commands for normal use.
- The Hoon dashboard remains disabled until its assumptions about Facebook groups and database models are removed.

## Safety

Never copy Facebook appstate, Instagram cookies, database URIs, OAuth secrets, or API keys into the repository. Use environment variables for secrets.


### Latest staged audit update (2026-11-21)
- Removed 102 command files that are incompatible, unsupported, or unsafe in the DM-only Instagram runtime.
- 241 command JavaScript files remain; they are not all certified by runtime tests.
- Recent compatibility fixes include Instagram profile-picture lookup and message-facade reply handling in `adc`, `battlestats`, `condom`, `cmdstore`, `cockroach`, `load`, `order`, and `reteach`; `anicdp`'s undefined-variable guard and `clear`'s unsend signature were also corrected.


### Latest command audit update (2026-11-21)
- Removed 102 command files in total; 241 JavaScript command files remain.
- Updated `upbot`, `user-stats`, and `wish` for Instagram profile and message APIs. Removed the incompatible old-upstream `update` command and the group-only multiplayer `war` command.

- `up`: replaced the remaining raw FCA-style `api.sendMessage` calls with the Instagram message facade, corrected the card label from Facebook API to Instagram API, and renamed the database count label from group threads to DM threads.

- Removed `broken` (group-only GC scanner) and `count` (Messenger group message-count command); 244 command files remained after 100 removals at that stage.
- `coinflip` now keeps solo play but explicitly disables cross-user PvP in DM-only runtime. `clearcache` is Owner-only. `deploy` reads `RENDER_DEPLOY_HOOK` from environment rather than embedding a secret.
- Adapted `aniedit`, `anisr`, and `animeinfo` message delivery to the Instagram facade; added mention guards in `balance` and `balrank`, hardened `avatar` errors, and removed Facebook-specific wording from `catbox`.

- Removed `ngc` (Messenger group title change) and `setcount` (Messenger group member count editor); 242 command files remained after 102 removals at that stage.
- Migrated `note` from unavailable MongoDB model to JSON user storage, fixed `loadfile` path validation/root, and updated `phone`, `simma-teach`, `simma-remove`, `mens`, `rajakar`, `transfer`, and `toilet` for Instagram DM behavior.
- Updated permission boundaries for `setrole`, `off`, and `mongodb`; moved `removebg` and Render deploy credentials to environment variables.

## Environment variables needed by optional commands

- `INSTAGRAM_COOKIE` (or `instagram-account.txt`) for the Instagram login session.
- `RENDER_DEPLOY_HOOK` for the owner-only Render deploy command.
- `REMOVE_BG_API_KEY` for `removebg`.
- `ACCUWEATHER_API_KEY` for `weather`.
- `GOOGLE_API_KEY` and `GOOGLE_CX` for Google image search.
- `SIMMA_API_KEY` for the Simma chat listener/teach/remove endpoints.
- `ESRGAN_API_KEY` for the `4k` Real-ESRGAN command.

The Render, Remove.bg, AccuWeather, and Google Custom Search credentials were previously present in tracked source/config. Revoke or rotate those credentials in their provider dashboards; deleting them from the latest file does not erase old Git history.

- Latest follow-up: admin controls use the current config object, `user` handles absent mention metadata, weather output uses the queried location timezone, and the weather API key is now supplied through `ACCUWEATHER_API_KEY`. The phone detail helper now consistently uses the Instagram message facade.

- Permission audit: `setalias` now uses configured bot-admin role (Role 2) for DM-thread and global alias changes instead of Messenger thread-admin Role 1, which Instagram DM thread metadata does not provide.

- `Main.js` and its two `assist_json` files were removed because the approval tracker had no command-loader integration and could not actually unlock commands. `backupdata` is Owner-only; fixed age validation, magic stream helper, mine resource export, and jail temp directory creation.
- Historical snapshot: 240 command files remain; 104 removed from the 344-file starting inventory.

- Safety permissions: `backupdata` (full user/thread database export) and `restart` are now Owner-only; `restart` also creates its marker directory before writing. At that earlier checkpoint, 241 JavaScript commands remained and 103 had been removed.

- `image` now reads Google Custom Search credentials from `GOOGLE_API_KEY` and `GOOGLE_CX`; the previous Google API key was removed from the current tracked source. Rotate the old key because Git history still contains it.

- Instagram owner identity: startup now adds the authenticated Instagram account ID to `config.ownerBot` (while preserving any configured extra owners). This makes Role 5 commands work with the logged-in Instagram account rather than relying on the legacy Facebook UID source. Remote-code installers (`load`, `docs`, `edc`, `loadfile`) and sensitive maintenance commands are Owner-only; `owner-game`, `total-bonus`, and `deploy` now validate against Instagram `ownerBot` IDs.

- JSON statistics are now populated by the Instagram handler: inbound DM events update per-user/per-thread counts and period history, while accepted commands update the command leaderboard. `user-stats` uses the per-user DM count instead of Messenger `threadData.members[].count`; `spamcount` is labeled as DM message counts.

- `balrank` now displays tracked DM message counts rather than iterating Messenger-style thread member lists; both `balrank` and `user-stats` read the JSON statistics populated by the Instagram handler.

- `control` now manages roles against the authenticated Instagram owner ID instead of the legacy Facebook owner UID source. The bulk economy mutation command `eco` is Owner-only (Role 5).

- `loadconfig` now re-adds the authenticated Instagram account to `ownerBot` after reloading `config.json`, so a config reload cannot accidentally remove the active account's Owner role.

- Syntax validation: source parsing passed for 80+ changed JavaScript files (including the Instagram handler, login bootstrap, database/statistics adapter, and migrated commands). This is a syntax-only check; no live Instagram login, package installation, or end-to-end DM test has been run.

- `4k` now sends the required multipart `apikey` field from `ESRGAN_API_KEY`; the command loader `cmd` is Owner-only and reads the current `configCommands` object after config reloads.

- Security hardening: `eval`, `dev`, `fileshow`, and `loadconfig` are now Owner-only (Role 5); previously Role 2/4 allowed admins or developers to execute arbitrary JavaScript, modify developer access, inspect source files, or reload configuration. The `bot` Simma chat command now reads `SIMMA_API_KEY` from the environment instead of embedding its credential in source.

- Additional command fixes: `ignoreonlyad` now reads the current `adminOnly.ignoreCommand` list after config reload instead of holding a stale module-level reference. `setlang` now invokes its syntax-error handler correctly and `setlang default -g` resets the global language to the configured English default rather than looking for `null.lang`.

- Instagram identity fallback fixes: `refresh` now resolves a supplied @username through `getUserProfile` before updating the JSON user record; `intro` supports @handle lookup when the event has no mention-ID metadata. `busy` now supports visible @handles and correctly notifies for DND mode with no custom reason (previously the empty string was treated as inactive).

- Latest review removed `poll` because multi-voter polling is not supported by the one-to-one Instagram DM runtime. `guessnumber` now rejects multi-player mode; its `info` target and social image commands support Instagram @username lookup via the shared target resolver.
- Historical snapshot: 240 command files remain; 104 removed from the 344-file starting inventory.

- Further Instagram target coverage: `rank`, `user-stats`, `battlestats`, and `balrank` now accept a replied-to user, normalized mention ID, numeric ID, or Instagram @username/profile URL via the shared target resolver. The `dev` owner-only command now reads the current config object after reload and normalizes developer IDs as strings.

- Additional safety and target compatibility: `admin` (global bot-admin manager) is now Owner-only and accepts Instagram @username targets. `dev` also reads live configuration and accepts @username targets. `murgi`, `tus`, and `usta` now use the shared Instagram resolver for @username, numeric ID, mention metadata, and reply targets.

- Owner and whitelist fixes: `owner-bonus` no longer consults the legacy Facebook owner UID file; it now validates against the authenticated Instagram `ownerBot` list and is Role 5. `whitelists` now reads the current config after reload, allows the Instagram owner or configured bot admins, safely handles missing mention metadata and replies, resolves @handles, and normalizes IDs before changing the global user whitelist.

- `vip` now uses the shared Instagram target resolver for reply, mention, numeric ID, or @username, and normalizes the temporary VIP list as string IDs. VIP status remains intentionally temporary and resets on process restart.

- User-management and social target updates: `user` ban/unban now safely handles missing Instagram mention metadata and resolves @usernames; `us` now accepts Instagram @username targets as well as reply/numeric/mention IDs.

- Statistics labels now match their data: `spamrank`, `spamuser`, and `spamreport` display Instagram DM activity/message counts rather than claiming to identify spam. Their existing command names remain for backward compatibility.

- `bot`, `simma-listen`, `simma-teach`, and `simma-remove` now read the shared Simma API credential from `SIMMA_API_KEY`; no Simma key remains in the current source files. Rotate the previously committed key because it remains in Git history.

- Removed the stale AccuWeather credential value from `configCommands.json`; the `weather` command reads only `ACCUWEATHER_API_KEY` from the runtime environment. The old key still needs rotation because it was committed previously.

- Restored and adapted `family`, `kiss`, `crush`, `bro`, `sis`, `marry`, `pairme`, `reject`, and `ps` to use explicit Instagram DM targets and Instagram profile pictures. Group-random features remain removed; `customrankcard` remains unsupported until a rank-card renderer is implemented.
- Latest inventory: 249 command files remain; 95 removed from the 344-file starting inventory.

- `spam` remains available only to the authenticated Owner (Role 5), has a 10-message maximum, and waits one second between sends to reduce accidental Instagram rate-limit pressure.

- Whitelist gate safety: `checkWhitelist` now exempts the authenticated Instagram Owner, configured developers, and bot admins from both user and thread whitelist restrictions. This prevents the account owner from locking themselves out when either whitelist mode is enabled.


## Latest verified command inventory (2026-11-21)

- Compared the migration branch command tree against `main`: 344 original JavaScript command files versus 249 current files, exactly 95 removed and zero new command filenames. This is the current count; older 241/242/240 counts in the historical notes refer to earlier snapshots and should not be treated as current.
- `adc` and `event` installers are now Role 5 (Owner-only), because they install remote or supplied executable code.
- The inventory does not certify all 249 commands as runtime-compatible. Instagram login, package installation, live DM delivery, media upload, and real account testing have not yet been performed.
