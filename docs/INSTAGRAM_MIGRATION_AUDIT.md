# Instagram Migration Audit

Status: Initial Phase 0 baseline snapshot. The isolated branch has since received the Instagram runtime/database port and staged command audit; main, production credentials, deployment settings, and old database data remain untouched.

## Target

- Repository: bdrakib123/hoon-tessa-bot
- Base: main at 3f0b0d5603900d8e924fa5fadc402a9450e84597
- Working branch: migration/instagram-adapter-port
- Instagram adapter reference: bdrakib123/Tessa-insta-bot (main)

## Confirmed source differences

- Hoon command directory contains 344 JavaScript command files.
- Instagram reference command directory contains 182 JavaScript command files.
- 102 command filenames overlap; only 22 overlapping command files have identical Git blobs.
- Across the two repositories, 157 paths overlap; only 29 overlapping paths have identical Git blobs. This is not a drop-in repository replacement.

## Runtime findings

- Hoon currently starts through index.js -> tessa.js -> bot/login/login.js and imports @cexy/wonfca.
- Hoon's tessa.js explicitly initializes the Facebook login system.
- The Instagram reference starts through InstaBot.js and uses @eryxenx/insta-chat in bot/login/login.js.
- The Instagram reference has an adapter/compatibility layer in bot/compat.js, bot/loader.js, bot/handler/*, bot/utils/*, and bot/graphBridge.js. It exposes global.GoatBot as an alias of global.InstaBot to support GoatBot-Pro-style command files.
- The Instagram reference database/controller is JSON-store based. Hoon's database/controller supports MongoDB, SQLite, and PostgreSQL paths, and Hoon also has a dashboard. Replacing the database layer blindly would risk breaking the dashboard and data model contracts.

## Migration constraints

- The Instagram loader now skips five Facebook/Messenger-only event handlers via `config.disabledEvents`; their source files are preserved but are not registered at runtime.

1. Keep main untouched; perform work only on this branch.
2. Remove Facebook FCA runtime/login and Facebook-only boot paths from the final Instagram runtime.
3. Use the Instagram session adapter and preserve Hoon's command/config/global interfaces where compatible.
4. Keep Hoon's original command implementations as the source of truth; do not replace them wholesale with the Instagram repo's command set.
5. Start with a fresh database as requested, but choose and test a backend that remains compatible with Hoon's dashboard and command data contracts.
6. Classify Facebook-only group/thread operations as unsupported or provide safe Instagram equivalents; do not pretend they work.
7. Never copy account.txt, cookies, session IDs, API keys, or other secrets from either repository.
8. Do not change production hosting or deploy until login, inbound/outbound DM, replies, attachments, command loading, and database tests pass.

## Next phases

- Phase 1: Map startup, login, listener, event normalization, message API, and database contracts.
- Phase 2: Port the Instagram adapter/runtime into this repository behind the isolated branch.
- Phase 3: Adapt the bootstrap, dependency manifest, config, and fresh database initialization.
- Phase 4: Audit all 344 Hoon commands and migrate compatible commands without changing their original behavior unnecessarily. Current verified inventory: 95 removed, multiple adapted, 249 remaining; see `docs/INSTAGRAM_COMMAND_COMPATIBILITY.md`.
- Phase 5: Run static/load tests and document unsupported Instagram capabilities before deployment.

## Follow-up audit notes (2026-11-21)


### Additional runtime audit — command and media handling
- `scripts/cmds/ytb.js`: fixed both format-selection predicates so a format is selected only when its declared `contentLength` is positive and no greater than the command's configured size cap. Previously `f.contentLength || 0 < MAX_SIZE` was parsed with the wrong operator precedence and could select an oversized format before the later download-size check.
- `scripts/cmds/randomchat.js`: deleted after review because cross-thread group relay depends on Messenger group-thread discovery, membership, routing, and consent behavior that this DM-only adapter does not provide.
- `bot/utils/message.js` facade uses the documented Instagram `sendMessage(form, threadID, callback, replyToMessage)` argument order and `unsendMessage(messageID)` signature. `randomchat` was subsequently deleted because it requires unsupported group-thread relay.
- Media commands inspected in this pass: `4k`, `autotiktok`, `autoyt`, `ytb`, `fakechat`. Attachment upload and remote API behavior still require live Instagram testing; no runtime test is claimed.


### Additional compatibility findings — direct sendMessage calls
- `scripts/cmds/dl.js`: replaced FCA-style `api.sendMessage(text, threadID, messageID)` calls with the Instagram-aware `message.reply(...)` facade. The previous third argument was interpreted by the Instagram client as a callback rather than a reply target; file upload now uses the same facade with `{ body, attachment }`.
- `scripts/cmds/autofb.js`: deleted because it is Facebook-only, executes JavaScript returned by a third-party SnapSave endpoint via `eval()`, and uses FCA sendMessage argument ordering.


### Follow-up command API corrections
- `scripts/cmds/reply.js`: changed the target-message reply call to `message.reply(text, undefined, targetMessageID)`; the previous FCA-style third positional argument was interpreted as an Instagram callback.
- `scripts/cmds/image.js`: migrated all 10 reaction calls to the message facade (`message.reaction(emoji, messageID)`), avoiding the FCA-only argument order and suppressing non-critical reaction failures.
- `scripts/cmds/pinterest.js`: changed usage/error/loading messages to the Instagram-aware message facade. Kept `api.editMessage(text, messageID)` and the attachment send callback because those match the Instagram client signatures; the final send remains a direct attachment call with the correct thread and callback positions.


### Further command adapter fixes
- `scripts/cmds/birthday.js`: switched replies to the Instagram message facade and corrected the wish templates so `${name}` is interpolated instead of being sent literally.
- `scripts/cmds/whitelists-wl.js`: fixed the permission-denied response to use `message.reply` rather than FCA-style `api.sendMessage` positional arguments.
- `scripts/cmds/uptime.js`: moved the initial status and error replies to the message facade while preserving the callback-based API timing measurement; the edit call still uses the documented `editMessage(text, messageID)` shape.
- `scripts/cmds/testdm.js`: deleted because it passes configured admin user IDs directly as conversation thread IDs without a verified Instagram user-to-DM-thread resolver.


### Uptime card follow-up
- `scripts/cmds/up.js`: fixed its render-error response to use `message.reply(...)`; the successful path's direct `sendMessage(form, threadID, callback, replyToMessage)` and `unsendMessage(messageID)` calls already match the Instagram client method signatures. Confirmed `canvas` remains a declared dependency (`^2.11.2`), so this command was not disabled for a missing package.


### Latest strict compatibility pass
- Removed `scripts/cmds/notice.js`: it only broadcasts to threads explicitly marked as Messenger-style groups (`isGroup === true`). This Instagram runtime is DM-only and the adapter does not provide group membership/thread discovery, so it would always find no supported targets.
- `reject` was initially removed for its Facebook-avatar dependency, then restored with Instagram `getProfilePictureV2` and explicit target resolution.
- Removed `scripts/cmds/jsontomongodb.js` and `scripts/cmds/jsontosqlite.js`: the active database controller is JSON-only and exposes null MongoDB/SQLite models and no Sequelize instance. Those migration commands would fail if their backend checks were bypassed and cannot perform the advertised migrations in this runtime.
- `scripts/cmds/pingall.js`: removed the undefined `event.threadID` reference from loading-message cleanup; cleanup now uses the Instagram message facade.
- `scripts/cmds/edit.js`: corrected the author-guard failure response to use `message.reply` instead of FCA positional `api.sendMessage`.
- Current command inventory after this pass: 274 JavaScript command files remain; 70 command files have been removed in total. The three previously disabled commands (`randomchat`, `autofb`, `testdm`) were subsequently deleted; the current config has no disabled commands.
- This is source/API compatibility review only. Instagram login, live DM delivery, and package/runtime tests have not been performed.

- Additional removals in the same strict pass: `all` (requires Messenger `event.participantIDs` to mention every group member), `autofile` (only loads files in configured owner group chats and uses the Facebook user-info API), `family` (uses the Facebook-avatar endpoint), and `pair` (depends on Messenger group participant/gender metadata and Facebook avatars).
- Updated inventory: 270 JavaScript command files remain; 74 command files have been removed in total. These removals are based on explicit source dependencies, not assumptions about future Instagram support.

- Removed `badwords`: its second-violation path calls `api.removeUserFromGroup` and registers a Messenger group-admin event callback. The Instagram client/DM adapter has no supported group-kick operation.
- Removed `findpair`: this was only a source scanner for commands importing the Facebook-avatar helper; after those dependencies were removed/migrated, it had no remaining purpose.
- Migrated `rank` avatar retrieval from the Facebook-avatar helper to the Instagram client's documented `getProfilePictureV2` method, retaining a fallback image when profile-picture lookup fails.
- Inventory after this pass: 268 command files remain; 76 command files removed in total. `count` was retained because its own `onChat` handler maintains per-DM message counts in the JSON thread store; it does not require Messenger's group member list for the normal DM use case.

- Removed `customrankcard`: the command calls `global.client.makeRankCard(...)`, but the Instagram compatibility runtime explicitly initializes `global.client.makeRankCard` to `null` and no runtime implementation assigns it. Its render action would fail.
- Updated `setrankup` to retain working per-DM text/reset configuration while explicitly disabling the Google Drive attachment mode; this build uses placeholder/disabled Google credentials and cannot upload or retrieve those Drive attachments.
- Inventory: 267 command files remain; 77 command files removed in total. The `rank` command now uses Instagram profile-picture lookup rather than the Facebook avatar endpoint.

- Removed `botsts`: it listens for Messenger `log:subscribe` / `log:unsubscribe` events and reads Facebook participant fields, none of which are emitted by the DM-only Instagram adapter.
- Migrated `bestu` and `wish` from the Facebook-avatar helper to Instagram `getProfilePictureV2`.
- Migrated `pic` reactions to the message facade and corrected `botstats` replies to use `message.reply` instead of the FCA third-argument reply convention.
- Inventory: 266 command files remain; 78 command files removed in total. These source edits are not live-account tests.

- Removed `botsts`, the Messenger bot join/leave event logger; it depends on `log:subscribe`, `log:unsubscribe`, and Facebook participant fields.
- Updated `bestu` and `wish` to use Instagram `getProfilePictureV2` instead of the Facebook-avatar helper.
- Updated `pic` to call reactions through the Instagram message facade; corrected `botstats` reply argument ordering.
- Audited `phone` send paths: corrected FCA-style third-argument reply calls and attachment sends to use the Instagram message facade; kept the two-argument loading send and documented `unsendMessage(messageID)` calls.
- Updated `own` user-facing wording from Facebook UID to Instagram user ID.
- Inventory: 266 JavaScript command files remain; 78 command files have been removed in total.

- Migrated `myboy`, `mygirl`, `myking`, `myqueen`, and `married` avatar retrieval to Instagram `getProfilePictureV2`; the married-card loader now accepts the returned remote image URL.
- `crush` and `pairme` were initially removed for group roster/gender dependencies, then restored with explicit target-only Instagram DM behavior.
- Removed `findlove`, `findgay`, and `findlesbu`: they select from Messenger group `getThreadInfo().userInfo` participant lists; a DM thread has no supported group roster.
- Removed `trypair`: it randomly chooses a group member and dynamically invokes a command list that also referenced already-removed group/avatar commands.
- Inventory: 260 command files remain; 84 command files removed in total.

- Migrated `angry`, `dance`, `divorce`, `engaged`, `fight`, and `gay` from the Facebook-avatar helper to Instagram `getProfilePictureV2`.
- Migrated `bonk` to Instagram profile-picture URLs and the message facade for its reply/error paths; retained local fallback avatars.
- `bro` was initially removed because it chose random group members, then restored with explicit Instagram DM target selection.
- Inventory: 259 command files remain; 85 command files removed in total.

- Migrated `hero`, `heroine`, `hug`, `kill`, `jail`, `lesbu`, and `love` to Instagram `getProfilePictureV2`; removed the remaining Facebook-avatar helper imports from these commands.
- `kiss` was initially removed because it required group-member records, then restored without the group-member dependency.
- Fixed `miabby` FCA-style reply argument ordering and ensured its cache directory exists before writing the generated image.
- Inventory: 258 command files remain; 86 command files removed in total.

- Migrated `murgi`, `pregnant`, `propose`, `rip`, `salami`, `slap`, `takla`, `tus`, `usta`, `toilet`, `trash`, and `rajakar` away from the Facebook-avatar helper to Instagram `getProfilePictureV2`; `trash` and `rajakar` reply paths now use the message facade.
- `sis`, `marry`, and `ps` were initially removed for group-roster/gender dependencies, then restored with explicit Instagram DM targets and gender-independent layouts. `prs` remains removed because it selects a random partner from a group roster.
- Inventory: 254 command files remain; 90 command files removed in total.

- Migrated `us` to Instagram profile-picture retrieval; its Jimp avatar loader now accepts remote Instagram image URLs.
- Migrated `rct` automatic reactions to the message facade rather than FCA reaction argument ordering.
- Rewrote `memevid` to remove its undefined `obfuscatedAuthor` guard (which previously threw before the command could run), stream the downloaded video safely, and send success/error replies through the Instagram facade.
- Current inventory remains 254 command files; 90 removed. No live API or DM delivery test has been run for these external-media commands.

- Historical snapshot before the later social-command restorations: 240 command files remain; 104 command files have been removed in total. `config.disabledCommands` is now empty. Five Messenger-only event handlers remain source-preserved but are skipped through `config.disabledEvents`.


### Latest command compatibility pass (2026-11-21)
- Removed `botname` (Messenger group nickname protection), `cardinfo` (Facebook Graph API profile card), and `jorip` (group-wide survey broadcast without DM target support).
- Fixed `adc` reply paths to use the Instagram message facade; removed an undefined-variable author guard from `anicdp`; migrated `battlestats` and `condom` profile-picture lookups to Instagram's `getProfilePictureV2` method.
- Fixed `botoff` so its confirmation is sent before the temporary outbound mute hook is activated.
- Adapted `cmdstore`, `cockroach`, `load`, `order`, and `reteach` to use the Instagram message facade for reply/error paths. `load` remains a privileged remote command installer and is security-sensitive.
- Corrected `clear` to call `unsendMessage(messageID)` without FCA-only thread arguments.
- Historical snapshot: 240 JavaScript command files remain; 104 have been removed. This count is a source-tree inventory, not a runtime-compatibility certification.


### Latest Instagram DM compatibility pass (2026-11-21)
- Updated `upbot` and `user-stats` to use Instagram `getProfilePictureV2` and Instagram profile lookup instead of the Facebook-avatar helper / legacy `getUserInfo` path. `upbot` now sends its status image and cleanup replies through the message facade.
- Updated `wish` to send its birthday-card attachment through `message.reply`, removing the Messenger-only mention payload and incorrect thread argument from its error reply.
- Removed `update`: it fetched GoatBot V2 release metadata and invoked the old upstream `node update` process, which is not a safe updater for this Instagram fork.
- Removed `war`: its two-player challenge flow requires multiple participants in one Messenger group thread, which the current DM-only runtime does not support.
- Historical snapshot: 240 JavaScript command files remain; 104 have been removed. This is not a claim that all remaining commands pass live Instagram tests.

- `write`: migrated image-reply validation, text validation, attachment delivery, and error handling from FCA positional `api.sendMessage` calls to the Instagram message facade; temporary-file cleanup now uses safe asynchronous removal.

- `up`: replaced the remaining raw FCA-style `api.sendMessage` calls with the Instagram message facade, corrected the card label from Facebook API to Instagram API, and renamed the database count label from group threads to DM threads.

- Latest review: adapted `aniedit`, `anisr`, and `animeinfo` to the Instagram message facade; guarded missing mention metadata in `balance`/`balrank`; hardened `avatar` error handling; corrected `catbox` media labels; restricted `clearcache` to Owner; moved the Render deploy hook to `RENDER_DEPLOY_HOOK`.
- Removed `broken` (group-only GC scanner) and `count` (Messenger group-member message-count command). `coinflip` is retained in solo mode; cross-user PvP challenge is explicitly rejected in Instagram DMs.
- Historical snapshot: 240 JavaScript command files remain; 104 have been removed. This is not a claim that remaining commands pass live tests.

- Latest audit additions: `note` now stores personal notes in the JSON user database; `loadfile` uses the repository root and validates paths; `mens` uses Instagram profile usernames instead of FCA mention metadata; `phone`, `simma-teach`, `simma-remove`, and `mongodb` use the Instagram message facade. `setrole` now requires bot-admin permission, `off` uses the bot-admin role, and `spamreport` labels thread statistics as DM threads.
- Further fixes: `transfer` handles absent mention metadata; `toilet` reads Instagram avatar URLs and no longer depends on Messenger thread members; `removebg` and `deploy` secrets were moved to environment variables. `ngc` and `setcount` were removed as Messenger group-only commands.

- Additional hardening: `admin` and `adminonly` now read the latest runtime config instead of retaining a stale config reference. `user` handles missing Instagram mention metadata; `weather` uses the location's timezone and requires `ACCUWEATHER_API_KEY`. `phone`'s detail helper now uses the message facade consistently.

- Permission audit: `setalias` now uses configured bot-admin role (Role 2) for DM-thread and global alias changes instead of Messenger thread-admin Role 1, which Instagram DM thread metadata does not provide.

- Earlier inventory snapshot before restoring compatible social commands: 240 JavaScript command files remained; 104 had been removed from the 344-file starting inventory. `Main.js` and its two JSON files were removed because they only maintained an approval list and claimed to unlock commands without any integration into the command loader or runtime gate.
- Further command fixes: `backupdata` is Owner-only and creates its temp directory; `age` rejects invalid/future dates; `magic` now calls the correctly named Instagram-compatible stream helper; `mine` exports its resource table for `sell`; `jail` creates its temp directory recursively.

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

- Latest command review: `poll` was removed because its multi-voter/group polling behavior cannot operate in this one-to-one Instagram DM runtime. `guessnumber` now rejects unsupported `multi` mode and its `info` subcommand resolves Instagram @handles. Shared Instagram target resolution was added for `propose`, `married`, `divorce`, `engaged`, `pregnant`, `myboy`, `mygirl`, `myking`, `myqueen`, `hug`, `slap`, `bonk`, `kill`, `angry`, `love`, `hero`, `heroine`, and `fight`. Current source inventory: 249 JavaScript commands remain; 95 have been removed from the 344-file starting inventory.

- Further Instagram target coverage: `rank`, `user-stats`, `battlestats`, and `balrank` now accept a replied-to user, normalized mention ID, numeric ID, or Instagram @username/profile URL via the shared target resolver. The `dev` owner-only command now reads the current config object after reload and normalizes developer IDs as strings.

- Additional safety and target compatibility: `admin` (global bot-admin manager) is now Owner-only and accepts Instagram @username targets. `dev` also reads live configuration and accepts @username targets. `murgi`, `tus`, and `usta` now use the shared Instagram resolver for @username, numeric ID, mention metadata, and reply targets.

- Owner and whitelist fixes: `owner-bonus` no longer consults the legacy Facebook owner UID file; it now validates against the authenticated Instagram `ownerBot` list and is Role 5. `whitelists` now reads the current config after reload, allows the Instagram owner or configured bot admins, safely handles missing mention metadata and replies, resolves @handles, and normalizes IDs before changing the global user whitelist.

- `vip` now uses the shared Instagram target resolver for reply, mention, numeric ID, or @username, and normalizes the temporary VIP list as string IDs. VIP status remains intentionally temporary and resets on process restart.

- User-management and social target updates: `user` ban/unban now safely handles missing Instagram mention metadata and resolves @usernames; `us` now accepts Instagram @username targets as well as reply/numeric/mention IDs.

- Statistics labels now match their data: `spamrank`, `spamuser`, and `spamreport` display Instagram DM activity/message counts rather than claiming to identify spam. Their existing command names remain for backward compatibility.

- `bot`, `simma-listen`, `simma-teach`, and `simma-remove` now read the shared Simma API credential from `SIMMA_API_KEY`; no Simma key remains in the current source files. Rotate the previously committed key because it remains in Git history.

- Removed the stale AccuWeather credential value from `configCommands.json`; the `weather` command reads only `ACCUWEATHER_API_KEY` from the runtime environment. The old key still needs rotation because it was committed previously.

- Restored and adapted nine removed social-image commands that can work with an explicit Instagram DM target: `family`, `kiss`, `crush`, `bro`, `sis`, `marry`, `pairme`, `reject`, and `ps`. They no longer read Messenger group-member lists or use the Facebook avatar helper; target selection uses reply/mention/Instagram @username resolution and profile pictures from the Instagram client.
- `customrankcard` remains removed because the Instagram runtime exposes `global.client.makeRankCard` only as `null`; the old command requires that renderer to generate its preview. Group-random commands such as `pair`, `prs`, `findlove`, and `trypair` remain removed because the DM runtime has no group participant roster.
- Latest source inventory: 249 JavaScript command files remain; 95 have been removed from the 344-file starting inventory.

- `spam` remains available only to the authenticated Owner (Role 5), has a 10-message maximum, and waits one second between sends to reduce accidental Instagram rate-limit pressure.

- Whitelist gate safety: `checkWhitelist` now exempts the authenticated Instagram Owner, configured developers, and bot admins from both user and thread whitelist restrictions. This prevents the account owner from locking themselves out when either whitelist mode is enabled.


## Latest verified branch inventory (2026-11-21)

- Compared the current `migration/instagram-adapter-port` tree with `main`: the starting command directory contains 344 JavaScript files; the migration branch contains 249. Exactly 95 original command files are absent and no new command filenames have been added. This supersedes older interim counts in the phase notes.
- The 249-file inventory is a source-tree count, not a claim that every command has passed Instagram runtime testing. Syntax checks and API compatibility review are being performed in batches.
- Tightened `adc` (remote command installer) and `event` (event-code installer) from Role 4 to Role 5 because both can install or execute arbitrary code and their descriptions identify them as owner-level tools.


### Credential hygiene follow-up (2026-11-21)
- Removed the tracked root `account.txt` cookie jar from `migration/instagram-adapter-port`. Inspection of cookie names/domains (without exposing values) confirmed it contained 14 non-empty Facebook-domain cookies, including session/authentication cookie names. It was identical to the legacy file on `main`; `main` was not modified.
- This deletion removes the file from the current Instagram branch tree but does not erase prior Git history or revoke any cookie. Treat those historical Facebook cookies as exposed: log out/revoke the Facebook sessions and rotate/revoke any still-valid credentials. Do not re-add the legacy file; use only the dedicated Instagram session secret mechanism outside Git.


## Current continuation status (2026-11-21)

- Working branch remains `migration/instagram-adapter-port`; `main` has not been modified.
- The command compatibility inventory is 249 JavaScript files retained and 95 removed from the 344-file starting command inventory. Detailed removals, fixes, and caveats are in `docs/INSTAGRAM_COMMAND_COMPATIBILITY.md`.
- Additional follow-up fixes in this continuation cover message-unsend argument order, facade-routed sends, profile lookup behavior, and event self-ID lookups. Syntax parsing passed for the 23 command/event files changed in this pass.
- The documented `@eryxenx/insta-chat` 2.2.7 FCA-shaped API confirms `editMessage`, `getUserInfo`, `getThreadInfo`, and standard `sendMessage` signatures. Some Messenger-only event behavior remains disabled in config.
- Startup constructor cross-reference: the same `new InstaAPI(cookie, options) → await native.init() → new InstaClient(native, options)` sequence is used in the public `EryXenX/Instabot-Pro` reference repository, whose `package.json` also declares `@eryxenx/insta-chat: ^2.2.7`. This corroborates the integration pattern and lowers the source-level concern, but it does not replace checking the installed package exports or performing a live Instagram login. Keep runtime login verification pending.
- No Instagram cookie is committed. The legacy Facebook `account.txt` was removed from this branch, but Git history still contains it; revoke the old Facebook session/cookies. `instagram-account.txt`, `.env`, `device.json`, and `appstate.json` are ignored.
- No live Instagram login, DM, media upload, or package install was run. This branch has no test script, package lock, or GitHub Actions workflow; runtime verification remains pending.


### Login bootstrap cross-reference (2026-11-21)

- The migration branch login flow was compared with the public `EryXenX/Instabot-Pro` implementation. Both use the same `InstaAPI` constructor, `.init()` call, and `InstaClient` wrapper while declaring the same `^2.2.7` package dependency.
- The upstream reference is evidence that the constructor-based integration is an established pattern for this package version; it is not proof that the current deployment can authenticate. No package install or account login was attempted.
- `logsbot`, `welcome`, `autoUpdateInfoThread`, and `checkwarn` remain disabled in the Instagram event configuration. Their Messenger-specific event behavior is not claimed as supported.
