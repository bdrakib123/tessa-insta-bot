# Instagram command compatibility audit

This is a staged source audit for the Instagram personal-account Direct Message runtime. It is not a claim that every remaining command has passed live testing.

## Removed commands

The following 95 command files were removed because their behavior depends on Facebook-only APIs, Messenger group administration / group join events, Facebook account/session state, or data stores that are not part of the fresh Instagram DM runtime.

### First removal batch (28)
`accept`, `adm`, `antichangeinfobox`, `antiout`, `ban`, `dbclean`, `dbrefresh`, `fbcover`, `fbname`, `fb-token`, `getfbstate`, `groupinfo`, `grouptag`, `kick`, `kickall`, `leave`, `leaveall`, `mention`, `multibot`, `pending`, `setleave`, `setwelcome`, `thdactive`, `thdclean`, `thdinactive`, `thdlist`, `tid`, `Approvedgc`.

### Second removal batch (22)
`setavt`, `block`, `coverpic`, `gban`, `gchat`, `gcn`, `inactive`, `join`, `supportgc`, `show-gc`, `spamgc`, `spamkick`, `pnduser`, `thread`, `setname`, `botnick`, `adduser`, `approvedib`, `clearname`, `warn`, `filteruser`, `joindate`.

### Third removal batch (3)
`autosetname`, `out`, `ownban`.

### Fourth removal batch (1)
`autolock` (MongoDB/Mongoose distributed lock; not compatible with the JSON-only fresh database configuration).

### Fifth removal batch (3)
`adboxonly`, `ignoreonlyadbox`, `sendnoti` (depend on Messenger-style group-admin roles/metadata; the Instagram event handler does not expose group-admin authorization, and `sendnoti` also contains a broken notification-group removal lookup).

### Sixth removal batch (2)
`limit` (its global `sendMessage` hook counted every DM thread as a group and could silently block normal outgoing messages after the threshold; it also used the wrong Instagram reply argument position), `notification` (unverified bulk broadcast to every stored group DM, with no explicit recipient allowlist or confirmation).

### Seventh removal batch (1)
`limitcheck` (orphaned companion command; it only reads the removed `__LIMIT_DATA__` state and therefore could never report a valid limit after `limit` was removed).

### Eighth removal batch (1)
`callad` (it passes configured `adminBot` user IDs to `sendMessage` as if they were conversation thread IDs. The Instagram client documents sending to a thread ID, but this command has no verified user-to-thread resolver; retaining it would give unreliable admin delivery).

### Ninth removal batch (4)
`tag`, `mymsg`, `topmsg` (depend on Messenger group-member lists, mention metadata, or per-member group message counters that the Instagram DM adapter does not provide); `adcall` (its two-way relay assumes Messenger group conversations and FCA reply/reaction argument ordering, and no Instagram DM-thread routing test has validated it).

### Tenth removal batch (1)
`shownick` (depends on the Messenger thread `nicknames` map; the Instagram client documents thread metadata but does not guarantee this field, so the command cannot reliably return a nickname).

### Eleventh removal batch (1 command + 2 data files)
`Main.js` plus `assist_json/approved_main.json` and `assist_json/pending_main.json` (the approval tracker stored IDs and claimed to unlock commands, but no command-loader or runtime gate read these files; the existing `wlt` command is the actual thread whitelist).

Reasons include unsupported Facebook group member removal/addition, Facebook account blocking, group nicknames and title changes, Messenger approval queues, Facebook group join/admin event types, Facebook cover/profile mutations, and Facebook-specific JoinDates/SQLite data.

## Adapted commands

- `uid`: resolves a DM reply, mention, Instagram username, or Instagram profile URL and reads the Instagram profile through the InstaClient profile methods.
- `userinfo`: displays available Instagram profile information; Facebook/Messenger-specific fields were removed.
- `pp`: retrieves the Instagram profile picture and sends it as a message attachment.
- `finduser`: searches only users stored in the fresh Instagram DM database.
- `cookie`: checks whether the Instagram cookie is configured through `INSTAGRAM_COOKIE` or `instagram-account.txt`; it never displays the cookie value and does not claim to validate the session.
- `info`: now reports Instagram bot runtime information and saved DM-user count; Facebook profile/contact details were removed.
- `owner`: now shows the configured bot owner ID and Instagram runtime, without legacy Facebook/contact details.
- `refresh`: now refreshes user profile data only; Facebook group refresh and legacy FCA SQLite JoinDates code were removed.
- `autoreact`: corrected the InstaClient reaction callback argument order to match the package's FCA-compatible API.
- `randomchat`: its send/reaction argument ordering was reviewed, but the command was subsequently deleted because cross-thread group relay is not supported by this DM-only runtime.
- `scripts/utils/spamTracker.js`: replaced the PostgreSQL-only statistics backend with a bounded JSON-backed store (`database/spam-stats.json`), so `spamuser`, `spamcmd`, `spamcount`, and `spamreport` can use the fresh JSON setup.

## Reviewed but retained

- `admin`, `roleset`, `setrole`, `role`, `whitelists`, and `user` manage bot-side permissions or fresh JSON database records rather than performing Facebook group mutations. They remain. Bot-global owner/admin permissions are local; thread-admin role checks cannot be assumed because the Instagram adapter's event handler currently sets `isGroup = false` and the thread store defaults `adminIDs` to an empty array.
- `role` now reads the live loaded command registry instead of clearing `require.cache` and re-requiring every command file, avoiding module side effects during a role listing.
- `fakechat` now uses the Instagram client's `getUserInfoV2` / `getProfilePictureV2` profile methods rather than the Facebook-specific avatar helper. Image rendering and attachment delivery still need runtime testing.
- `inbox` now replies to the current Instagram conversation's `threadID`; it no longer incorrectly passes the sender's user ID as a conversation ID.
- The inbound handler now uses the package-documented `markThreadSeen(threadID, itemID)` method for the existing autoseen toggle; the previous FCA-only `markAsRead` / `markAsDelivered` calls were not part of the documented Instagram client surface.
- The message facade now calls the Instagram client's documented `unsendMessage(messageID)` signature only; it no longer forwards FCA callback/thread arguments. The reaction watcher uses the native API's separate `unsendMessage(threadID, itemID)` signature.
- `ytb` now passes its event into the shared download handler; its completion callbacks previously referenced an out-of-scope `event` when trying to remove the loading message. The command's video/audio attachment delivery still needs a live DM test.
- Runtime permission dispatch now recognizes `config.ownerBot` as role 5 and includes configured owners in admin-only mode. Before this fix, role-5 commands were unreachable because the dispatcher only returned roles 0–4.
- The no-prefix command gate now treats configured `ownerBot` IDs as privileged alongside `adminBot`; previously owners had role 5 but could not use no-prefix commands because that gate checked admins only.
- The `role` command's help and result output now uses actual newline escapes, so the list renders as readable multi-line text rather than showing literal `\\n` sequences.
- The `onReply` handler's `Reply.delete()` now removes the map entry keyed by the original replied-to prompt message ID; it previously tried deleting the incoming reply's message ID, leaving stale reply handlers behind.
- The Instagram event loader now supports `config.disabledEvents`. The five Messenger-group-only event handlers `autoUpdateInfoThread`, `checkwarn`, `leave`, `logsbot`, and `welcome` are disabled in this Instagram config because they rely on Facebook group membership/join/leave metadata, thread admin lists, or Messenger-only delivery assumptions. They remain in the repository as source, but are not loaded by this runtime.
- `moment.js` is owner-authored/manual per project notes; its implementation is preserved.

## Current counts

- Original command directory: approximately 344 JavaScript files (includes templates/examples).
- Removed from this branch: 102 command files.
- Remaining command JavaScript files: 278.
- Adapted or rewritten in this pass: 12 commands (`uid`, `userinfo`, `pp`, `finduser`, `cookie`, `info`, `owner`, `refresh`, `autoreact`, `fakechat`, `inbox`).

## Testing status and limitations

The source audit has not been followed by a live Instagram login, real DM test, package installation, or runtime test from this branch. Source-level method names and signatures were checked against the published `@eryxenx/insta-chat` 2.2.7 package documentation, but runtime behavior depends on current Instagram session access and rate limits.

Do not restore a deleted Facebook-only command unchanged. A replacement must be implemented against documented Instagram DM methods and tested with a real account before enabling it.


## Follow-up compatibility findings


### Additional runtime audit — command and media handling
- `scripts/cmds/ytb.js`: fixed both format-selection predicates so a format is selected only when its declared `contentLength` is positive and no greater than the command's configured size cap. Previously `f.contentLength || 0 < MAX_SIZE` was parsed with the wrong operator precedence and could select an oversized format before the later download-size check.
- `scripts/cmds/randomchat.js`: deleted because cross-thread group relay depends on Messenger group-thread discovery, membership, reply routing, and consent behavior.
- `bot/utils/message.js` facade uses the documented Instagram `sendMessage(form, threadID, callback, replyToMessage)` argument order and `unsendMessage(messageID)` signature; `randomchat` was removed because its group relay is unsupported.
- Media commands inspected in this pass: `4k`, `autotiktok`, `autoyt`, `ytb`, `fakechat`. Attachment upload and remote API behavior still require live Instagram testing; no runtime test is claimed.


### Additional compatibility findings — direct sendMessage calls
- `scripts/cmds/dl.js`: replaced FCA-style `api.sendMessage(text, threadID, messageID)` calls with the Instagram-aware `message.reply(...)` facade. The previous third argument was interpreted by the Instagram client as a callback rather than a reply target; file upload now uses the same facade with `{ body, attachment }`.
- `scripts/cmds/autofb.js`: deleted because it is Facebook-only, executes third-party response code through `eval()`, and uses FCA sendMessage argument ordering.


### Follow-up command API corrections
- `scripts/cmds/reply.js`: changed the target-message reply call to `message.reply(text, undefined, targetMessageID)`; the previous FCA-style third positional argument was interpreted as an Instagram callback.
- `scripts/cmds/image.js`: migrated all 10 reaction calls to the message facade (`message.reaction(emoji, messageID)`), avoiding the FCA-only argument order and suppressing non-critical reaction failures.
- `scripts/cmds/pinterest.js`: changed usage/error/loading messages to the Instagram-aware message facade. Kept `api.editMessage(text, messageID)` and the attachment send callback because those match the Instagram client signatures; the final send remains a direct attachment call with the correct thread and callback positions.


### Further command adapter fixes
- `scripts/cmds/birthday.js`: switched replies to the Instagram message facade and corrected the wish templates so `${name}` is interpolated instead of being sent literally.
- `scripts/cmds/whitelists-wl.js`: fixed the permission-denied response to use `message.reply` rather than FCA-style `api.sendMessage` positional arguments.
- `scripts/cmds/uptime.js`: moved the initial status and error replies to the message facade while preserving the callback-based API timing measurement; the edit call still uses the documented `editMessage(text, messageID)` shape.
- `scripts/cmds/testdm.js`: deleted because it passes user IDs directly as conversation thread IDs without a verified Instagram resolver.


### Uptime card follow-up
- `scripts/cmds/up.js`: fixed its render-error response to use `message.reply(...)`; the successful path's direct `sendMessage(form, threadID, callback, replyToMessage)` and `unsendMessage(messageID)` calls already match the Instagram client method signatures. Confirmed `canvas` remains a declared dependency (`^2.11.2`), so this command was not disabled for a missing package.


### Latest strict compatibility pass
- Removed `notice` because it only targets Messenger group threads (`isGroup === true`), while this adapter is DM-only.
- `reject` was initially removed because it used a Facebook-avatar helper; it was later restored with `getProfilePictureV2` and the shared Instagram target resolver.
- Removed `jsontomongodb` and `jsontosqlite` because the selected JSON database backend exposes neither MongoDB models nor a Sequelize instance.
- Fixed `pingall` loading-message cleanup to avoid an undefined `event` reference; fixed `edit` authorization failure output to use the Instagram message facade.
- Inventory: 274 command files remain; 70 have been removed. `randomchat`, `autofb`, and `testdm` were subsequently deleted and are no longer present.
- No live Instagram account or end-to-end DM test has been run.

- Removed `all` (Messenger group participant list), `autofile` (owner-group-only file loader plus Facebook user-info API), and `pair` (Messenger group member/gender metadata plus Facebook avatars). `family` was initially removed for its Facebook-avatar helper, then restored with Instagram profile pictures and explicit target selection.
- Current inventory: 270 JavaScript command files remain; 74 have been removed in total.

- Removed `badwords` because its enforcement path tries to kick users through the Messenger-only `removeUserFromGroup` API and group-admin event callback.
- Removed `findpair`, an obsolete scanner for Facebook-avatar-dependent commands.
- Updated `rank` to fetch avatars with Instagram `getProfilePictureV2`, with a fallback image on lookup failure.
- Inventory: 268 command files remain; 76 have been removed. `count` remains because its own event handler tracks messages per DM thread in the JSON store.

- Removed `customrankcard` because its required `global.client.makeRankCard` renderer is initialized as `null` and never implemented by the Instagram runtime.
- `setrankup` now supports per-DM text/reset settings only; Google Drive attachment configuration is explicitly disabled because credentials are placeholders.
- Inventory: 267 command files remain; 77 removed in total.

- Removed `botsts` because its bot-added/removed logger requires Messenger `log:subscribe` and `log:unsubscribe` events.
- Updated `bestu` and `wish` to use Instagram profile-picture lookup; updated `pic` reaction calls and `botstats` reply calls to the Instagram facade.
- Inventory: 266 command files remain; 78 removed in total.

- Removed `botsts` because it only listens for Messenger group join/leave events.
- Migrated `bestu` and `wish` avatar retrieval to Instagram; fixed `pic` reactions, `botstats` replies, and `phone` command reply/attachment argument order.
- `own` now labels identifiers as Instagram user IDs.
- Inventory: 266 command files remain; 78 removed in total.

- Updated `myboy`, `mygirl`, `myking`, `myqueen`, and `married` to use Instagram profile-picture lookup.
- `crush` and `pairme` were initially removed because of group roster/gender dependencies, then restored with explicit target-only Instagram DM behavior. `findlove`, `findgay`, `findlesbu` remain removed (Messenger group participant-list dependent), as does `trypair` (random group target plus references to removed commands).
- Inventory: 260 command files remain; 84 removed in total.

- Updated `angry`, `dance`, `divorce`, `engaged`, `fight`, `gay`, and `bonk` to use Instagram profile-picture lookup instead of the Facebook-avatar helper.
- `bro` was initially removed because it selected a random group member; it was later restored with explicit Instagram DM target selection.
- Inventory: 259 command files remain; 85 removed in total.

- Updated `hero`, `heroine`, `hug`, `kill`, `jail`, `lesbu`, and `love` to use Instagram profile pictures.
- `kiss` was initially removed because it depended on group-member records; it was later restored without the group-member dependency.
- Fixed `miabby` reply argument ordering and cache-directory creation.
- Inventory: 258 command files remain; 86 removed in total.

- Updated `murgi`, `pregnant`, `propose`, `rip`, `salami`, `slap`, `takla`, `tus`, `usta`, `toilet`, `trash`, and `rajakar` to use Instagram profile pictures; corrected `trash`/`rajakar` reply handling.
- `sis`, `marry`, and `ps` were initially removed because they required group member lists/gender metadata, then restored with explicit Instagram DM targets and gender-independent layouts. `prs` remains removed because it chooses a random partner from the group roster.
- Inventory: 254 command files remain; 90 removed in total.

- Updated `us` avatar lookup to Instagram; updated `rct` reactions to the Instagram facade.
- Rewrote `memevid`: removed the undefined author-guard variable that caused an immediate ReferenceError, and corrected video streaming and reply handling.
- Inventory remains 254 command files; 90 removed.

- Historical snapshot before later restorations: 240 command files remained; 104 had been removed in total. `config.disabledCommands` is empty; the previously disabled `randomchat`, `autofb`, and `testdm` files have been deleted.


### Additional reviewed changes (2026-11-21)
- Removed `botname` (Messenger group nickname protection), `cardinfo` (Facebook Graph API profile card), and `jorip` (group-wide survey broadcast with no supported DM target roster).
- Fixed `adc` replies, migrated `battlestats` and `condom` to Instagram profile-picture lookup, and removed an undefined-variable guard in `anicdp` that caused a ReferenceError.
- Fixed `botoff` confirmation ordering; adapted `cmdstore`, `cockroach`, `load`, `order`, and `reteach` reply paths to the Instagram message facade; corrected `clear` unsend signature.
- `load` remains a privileged remote command installer; treat it as security-sensitive and restrict its access.
- Inventory: 241 JavaScript command files remain; 103 command files have been removed. Remaining commands still require individual source review and live DM testing.


### Latest reviewed files (2026-11-21)
- `upbot` and `user-stats`: replaced Facebook avatar/profile lookups with Instagram profile methods; `upbot` now uses the message facade for its loading and image replies.
- `wish`: moved the birthday-card attachment to `message.reply` and removed the unsupported Messenger mention metadata argument.
- Removed `update` because it invokes the old GoatBot V2 upstream update mechanism, not an updater for this fork.
- Removed `war` because its multiplayer challenge requires multiple participants in one Messenger group thread; the current runtime is DM-only.
- Historical snapshot: 240 JavaScript command files remained; 104 had been removed. Live login, DM delivery, and runtime tests are still outstanding.

- `write`: migrated image-reply validation, text validation, attachment delivery, and error handling from FCA positional `api.sendMessage` calls to the Instagram message facade; temporary-file cleanup now uses safe asynchronous removal.

- `up`: replaced the remaining raw FCA-style `api.sendMessage` calls with the Instagram message facade, corrected the card label from Facebook API to Instagram API, and renamed the database count label from group threads to DM threads.

- `aniedit`, `anisr`, `animeinfo`: migrated old FCA positional sends to `message.reply` and preserved Instagram DM reply context for media.
- `balance` and `balrank`: guarded optional mention metadata; `balrank` now labels its per-thread count as DM threads rather than groups.
- `avatar`: hardened error handling when the upstream image service returns a network error without a response body. `catbox`: replaced Facebook-specific media labels with chat/Instagram wording.
- `clearcache`: raised required role to Owner. `deploy`: removed the hard-coded Render deploy hook and now requires `RENDER_DEPLOY_HOOK` environment variable; rotate the previously exposed hook in Render.
- Removed `broken` (group-only GC scanner) and `count` (Messenger group-member message counter). `coinflip` now advertises solo-only mode and rejects cross-user PvP challenges in Instagram DMs.
- Historical snapshot before the later social-command restorations: 240 JavaScript command files remained; 104 had been removed. Live Instagram login and runtime tests remain outstanding.

- JSON DB migration: `note` no longer depends on the absent MongoDB `noteModel`; notes are stored under `usersData.data.notes`, and other users' notes cannot be modified. `loadfile` now validates relative `.js` paths and writes from the actual repository root.
- Instagram facade updates: `phone`, `simma-teach`, `simma-remove`, and `mongodb`; username-based plain-text tagging in `mens`; Instagram profile data in `rajakar`; optional mention guards in `intro` and `transfer`; URL-avatar loading in `toilet`.
- Permission/platform updates: `setrole` uses bot-admin permission, `off` uses bot-admin role, `clearcache` is Owner-only, `mongodb` is Owner-only, and `spamreport` reports DM threads. Removed `ngc` and `setcount` (group-only features). `removebg` and `deploy` now require environment variables for their API/deploy keys.
- Historical snapshot: 240 JavaScript command files remain; 104 have been removed. Live Instagram testing is still pending.

- Latest follow-up fixes: `admin`/`adminonly` use the current config object; `user` handles absent mentions; `weather` uses the queried location timezone and requires `ACCUWEATHER_API_KEY`; `phone` uses its passed message facade in the details helper. `removebg`, `deploy`, and `weather` credentials are no longer embedded in current source.

- Permission audit: `setalias` now uses configured bot-admin role (Role 2) for DM-thread and global alias changes instead of Messenger thread-admin Role 1, which Instagram DM thread metadata does not provide.

- Removed `Main.js` plus `assist_json/approved_main.json` and `pending_main.json`: source inspection found no loader/runtime integration, so its approval message falsely claimed to unlock commands. The existing `wlt` command is the actual thread whitelist mechanism.
- `backupdata` is Owner-only; `age`, `magic`, `mine`/`sell`, and `jail` received source-level fixes. Historical snapshot before the poll removal and social-command restorations: 241 JavaScript command files remain; 103 removed from a 344-file starting inventory.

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

### Twelfth removal batch (1 command)
`poll` was removed: it depends on several people voting in the same conversation, but this Instagram build handles one-to-one DM threads and has no multi-member group chat runtime.

- `guessnumber` is single-player only; the unsupported `multi` mode is explicitly rejected. Its `info` lookup accepts Instagram usernames through the shared target resolver.
- Social image commands now share an Instagram target resolver that supports reply, normalized mention IDs, numeric IDs, and @username/profile lookup. Updated: `propose`, `married`, `divorce`, `engaged`, `pregnant`, `myboy`, `mygirl`, `myking`, `myqueen`, `hug`, `slap`, `bonk`, `kill`, `angry`, `love`, `hero`, `heroine`, and `fight`.
- Current inventory: 240 JavaScript command files remain; 104 removed from the 344-file starting inventory.

- Further Instagram target coverage: `rank`, `user-stats`, `battlestats`, and `balrank` now accept a replied-to user, normalized mention ID, numeric ID, or Instagram @username/profile URL via the shared target resolver. The `dev` owner-only command now reads the current config object after reload and normalizes developer IDs as strings.

- Additional safety and target compatibility: `admin` (global bot-admin manager) is now Owner-only and accepts Instagram @username targets. `dev` also reads live configuration and accepts @username targets. `murgi`, `tus`, and `usta` now use the shared Instagram resolver for @username, numeric ID, mention metadata, and reply targets.

- Owner and whitelist fixes: `owner-bonus` no longer consults the legacy Facebook owner UID file; it now validates against the authenticated Instagram `ownerBot` list and is Role 5. `whitelists` now reads the current config after reload, allows the Instagram owner or configured bot admins, safely handles missing mention metadata and replies, resolves @handles, and normalizes IDs before changing the global user whitelist.

- `vip` now uses the shared Instagram target resolver for reply, mention, numeric ID, or @username, and normalizes the temporary VIP list as string IDs. VIP status remains intentionally temporary and resets on process restart.

- User-management and social target updates: `user` ban/unban now safely handles missing Instagram mention metadata and resolves @usernames; `us` now accepts Instagram @username targets as well as reply/numeric/mention IDs.

- Statistics labels now match their data: `spamrank`, `spamuser`, and `spamreport` display Instagram DM activity/message counts rather than claiming to identify spam. Their existing command names remain for backward compatibility.

- `bot`, `simma-listen`, `simma-teach`, and `simma-remove` now read the shared Simma API credential from `SIMMA_API_KEY`; no Simma key remains in the current source files. Rotate the previously committed key because it remains in Git history.

- Removed the stale AccuWeather credential value from `configCommands.json`; the `weather` command reads only `ACCUWEATHER_API_KEY` from the runtime environment. The old key still needs rotation because it was committed previously.

### Restored social image commands
The following nine commands were restored from the original source and adapted to the Instagram DM runtime: `family`, `kiss`, `crush`, `bro`, `sis`, `marry`, `pairme`, `reject`, and `ps`. Each now requires an explicit reply, mention ID, numeric ID, or Instagram @username and uses `getProfilePictureV2`; the Messenger group-member/random-partner logic was removed.

`customrankcard` remains unsupported because `global.client.makeRankCard` is only a `null` placeholder in the Instagram adapter. Group-random commands (`pair`, `prs`, `findlove`, `trypair`) remain removed because no group participant list is available.

- Latest inventory: 249 JavaScript command files remain; 95 have been removed from the 344-file starting inventory.

- `spam` remains available only to the authenticated Owner (Role 5), has a 10-message maximum, and waits one second between sends to reduce accidental Instagram rate-limit pressure.

- Whitelist gate safety: `checkWhitelist` now exempts the authenticated Instagram Owner, configured developers, and bot admins from both user and thread whitelist restrictions. This prevents the account owner from locking themselves out when either whitelist mode is enabled.


## Latest security and inventory pass (2026-11-21)

- The current branch contains 249 JavaScript command files. Comparing its `scripts/cmds` tree with `main` (344 files) confirms 95 removals and no newly added command filenames. This supersedes intermediate counts recorded earlier in this document.
- `adc` and `event` can install executable command/event code, so both are now restricted to Role 5 (Owner-only). `cmd`, `load`, `docs`, and `edc` remain Owner-only as well.
- A further syntax/API scan covered the remaining command batches. Commands using documented `sendMessage(form, threadID, callback, replyToMessage)` or `setMessageReaction(emoji, messageID, callback, threadID)` forms were retained where their semantics matched the Instagram client. Syntax checks are source parsing only, not runtime tests.
- No Instagram login, npm dependency installation, or live DM/media operation has been performed yet.


### Additional strict compatibility fix — wordgame
- `scripts/cmds/wordgame.js`: corrected both answer-cleanup calls from the FCA-style `message.unsend(messageID, threadID)` to the Instagram facade's documented `message.unsend(messageID)` signature, and awaited the operation. The old extra thread argument was unsupported and could break message cleanup on both correct and incorrect answers.
- This is a source/API-signature fix only; the external word API and live Instagram DM game flow still require runtime testing.

- `scripts/cmds/tiktok.js`: corrected all seven loading/search/download cleanup calls to use `message.unsend(messageID)` without the unsupported FCA thread-ID argument. The Instagram facade only accepts the message ID; the old calls silently failed inside their cleanup guards.
- `scripts/cmds/autotiktok.js`: corrected both wait-message cleanup calls to `message.unsend(messageID)`; removed the unsupported FCA thread-ID argument from the Instagram facade calls.
- `scripts/cmds/dua.js`: corrected the selected-list cleanup call to `message.unsend(messageID)`; removed the unsupported FCA thread-ID argument.
- `scripts/cmds/event.js`: fixed both reaction-result cleanup callbacks to pass only the message ID to `message.unsend`, matching the Instagram facade.
- `scripts/cmds/findfile.js`: corrected pagination's old-page cleanup call to `message.unsend(messageID)` without the unsupported thread-ID argument.
- `scripts/cmds/guessnumber.js`: corrected both reply-state cleanup calls to the Instagram facade's single-argument `message.unsend(messageID)`.
- `scripts/cmds/help.js`: corrected all three help-page cleanup calls to remove the unsupported FCA thread-ID argument.
- `scripts/cmds/math.js`: initial fallback to `usersData.getName` was reverted after confirming `api.getUserInfo` is part of the Instagram client's documented FCA-compatible surface; original profile-name behavior is preserved.
- `scripts/cmds/off.js`: routed the confirmation message through `message.reply` (preserving the callback and reply-to message ID) instead of bypassing the Instagram facade with raw `api.sendMessage`.
- `scripts/cmds/pinterest.js`: routed the final multi-image attachment send through `message.send` so thread routing and callback handling use the Instagram message facade. The command still contains `api.editMessage` calls; those remain flagged for client-method verification rather than being guessed or silently rewritten.

### Client-method verification
- The package's published API reference confirms the `InstaClient` (FCA-shaped) methods `sendMessage(form, threadID, callback, replyToMessage)`, `editMessage(text, messageID)`, `unsendMessage(messageID)`, `getThreadInfo(threadID)`, and `getUserInfo(userID)`. The direct `api.editMessage` calls in the commands below use the documented text-first/message-ID-second order; these calls do not need to be routed through the per-event `message` facade.
- `scripts/cmds/restart.js` retains a raw `api.sendMessage` in `onLoad` because this startup lifecycle callback has no per-event message facade. The underlying Instagram `InstaClient` supports `sendMessage(form, threadID, callback, replyToMessage)`, so the current direct call is consistent with the documented client surface; startup behavior still needs runtime verification.
- `scripts/cmds/rules.js`: corrected the old rules-page cleanup call to use the Instagram facade's single-argument `message.unsend(messageID)`.
- `scripts/cmds/roulette.js` (1 call) and `scripts/cmds/rps.js` (2 calls) use the documented `api.editMessage(text, messageID)` signature.
- `scripts/cmds/sing.js`: corrected both loading-message cleanup calls to use the Instagram facade's single-argument unsend method.
- `scripts/cmds/song.js`: corrected all three reply/loading-message cleanup calls to remove the unsupported thread-ID argument.
- `scripts/cmds/slot.js` has 2 `api.editMessage(text, messageID)` calls, matching the documented Instagram client signature.
- `scripts/cmds/spam.js`: routed repeated outgoing messages through `message.send` so each message uses the Instagram facade's thread routing.
- `scripts/cmds/sura.js`: corrected the selected-surah list cleanup call to use only the message ID.
- `scripts/cmds/trash.js`: initial fallback to `usersData.getName` was reverted after confirming `api.getUserInfo` is documented by the Instagram client; original profile-name behavior is preserved.
- `scripts/cmds/unsend.js`: corrected the command's target-message removal call to `message.unsend(messageID)`.
- `scripts/cmds/uptime.js` has one `api.editMessage(text, messageID)` call, matching the documented Instagram client signature. Its earlier `api.sendMessage` search hit was only a comment, not executable code.
- `scripts/cmds/video.js`: corrected all three reply/loading-message cleanup calls to pass only the message ID to the Instagram facade.
- `scripts/cmds/ytb.js`: corrected both reply-result cleanup paths to await `message.unsend(messageID)` with the Instagram facade's supported signature.
- `scripts/cmds/wlt.js`: `getThreadName` probes `api.getThreadInfo` only when the method exists and falls back to `Unknown Group`; `getThreadInfo(threadID)` is documented by the Instagram client. Actual group-thread metadata still requires a live group-DM test.


### Documentation cross-check (2026-11-21)
- Cross-checked the declared `@eryxenx/insta-chat` `^2.2.7` dependency against its published API reference. The `editMessage`, `getUserInfo`, and `getThreadInfo` methods are supported on the default `InstaClient` surface. Updated the earlier provisional queue accordingly; no command should be deleted solely for using these documented methods.
- `pinterest.js` uses five documented `api.editMessage(text, loading.messageID)` calls; the final attachment send was moved to `message.send` to keep callback/thread handling behind the message facade.
- Runtime behavior, Instagram login, rate limits, and media uploads remain unverified because no live account session has been used.
- `scripts/cmds/unsend.js`: replaced the unverified `api.getCurrentUserID()` call with the documented `api.userID` property (the client quick-start exposes `api.username || api.userID`) before validating ownership of the replied-to message.


### Event-script compatibility pass (2026-11-21)
- `scripts/events/autoUpdateInfoThread.js`: replaced both unverified `api.getCurrentUserID()` calls with the documented `api.userID` property. The event still contains Facebook-style `log:subscribe` / `log:unsubscribe` group lifecycle and Role-2 runtime authorization logic; retain only after confirming Instagram group events normalize to this shape in a live test.
- `scripts/events/logsbot.js`: replaced `api.getCurrentUserID()` with `api.userID`. Its owner notification currently passes `ownerID` directly as a `threadID`; Instagram uses distinct DM thread IDs, so owner-log delivery is not confirmed and needs a thread lookup before being considered compatible.
- `scripts/events/checkwarn.js`: added a capability guard around `api.removeUserFromGroup`; the documented Instagram client reference does not list this Facebook group-kick method. When unavailable, the event now logs and skips automatic removal instead of throwing. This moderation behavior is not available until a supported Instagram group-removal method exists.
- `scripts/events/welcome.js` uses documented `getThreadInfo` and `getUserInfo` methods; message rendering and Instagram group-event delivery still need live testing.


### Static validation and startup risk review (2026-11-21)
- JavaScript syntax parsing passed for all 23 command/event files changed during this follow-up pass. This confirms parseability only; it is not a module-load, dependency-install, or live Instagram test.
- `package.json` declares `@eryxenx/insta-chat` `^2.2.7`, and the package reference confirms the FCA-shaped `InstaClient` methods used by the retained commands. However, `bot/login/login.js` directly constructs `new InstaAPI(...)` and calls `.init()` before wrapping it with `new InstaClient(...)`; the public package reference documents `login(cookie, options)` / `createClient(...)` and access to the native API via `login(cookie, { native: true })` or `client.api`, but does not document direct `InstaAPI` construction or `.init()`. Treat this as a high-priority startup verification item before claiming login is ready; no speculative rewrite was made.
- `.gitignore` explicitly ignores `instagram-account.txt`, `.env`, `device.json`, and `appstate.json`. The current branch tree contains no `account.txt` or `instagram-account.txt`; secrets must remain in runtime environment/secrets, never Git.
- This branch has no `.github/workflows` files, no `package-lock.json`, and no configured test script. Automated install/test verification is therefore not available from the current branch state.


### Login bootstrap cross-reference (2026-11-21)
- Compared `bot/login/login.js` against the public `EryXenX/Instabot-Pro` reference repository. Its `package.json` also declares `@eryxenx/insta-chat: ^2.2.7`, and its login bootstrap uses the same `new InstaAPI(cookie, options)`, `await native.init()`, and `new InstaClient(native, options)` sequence.
- The current migration branch's login file matches that upstream integration pattern (with project-specific cookie filename/config differences). This is strong corroborating implementation evidence; it is not a live package-export test or successful Instagram login. Keep live startup/login in the pending runtime test list.
- `logsbot`, `welcome`, `autoUpdateInfoThread`, and `checkwarn` are listed in `config.disabledEvents`; their Facebook-style join/leave event behavior and owner-notification routing are not part of the active Instagram runtime. Do not treat those source files as supported active features.

### Deleted-file re-audit (2026-11-23)
- Re-compared `main` against `migration/instagram-adapter-port`. The compare endpoint currently reports 85 removed paths (including the intentionally excluded `account.txt` secret/session file and two unused `assist_json` data files). This is the current branch diff snapshot, not the older historical removal counts above.
- Restored `scripts/cmds/spamgc.js` as an Instagram DM statistics command. It reads the existing JSON-backed `spamTracker.getTop("thread")` data and labels the results as tracked Instagram DM conversations; it does not claim Messenger group spam or lifetime totals.
- Restored `scripts/cmds/thdlist.js` as an owner/admin-only saved Instagram conversation list. It reads the existing `threadsData.getAll()` store and uses the normal onReply registry to show a selected conversation ID. It no longer filters for Messenger groups or calls group-only APIs.
- Both restored command files passed JavaScript syntax parsing. No live Instagram API/DM test is claimed.
- The remaining deleted commands were reviewed against the DM-only runtime: group membership mutation, group join/leave lifecycle, group nicknames/title changes, Messenger approval queues, Facebook profile/token/cover operations, broadcast-to-group features, cross-thread group relay, MongoDB/SQLite migration helpers, and unverified mass messaging are not safe to restore unchanged. `spamkick` cannot honestly retain its kick behavior because the documented Instagram adapter does not expose the Messenger `removeUserFromGroup` capability.
- `findgay` and `findlesbu` remain excluded; they infer sensitive sexual-orientation attributes. `account.txt` remains excluded from Git because it may contain login/session material.
- Also cleaned a duplicated `global.InstaBot?.config` fallback expression in `scripts/utils/rolePermissions.js`; permission resolution still falls back to `global.GoatBot?.config`.
- Restored `scripts/cmds/show-gc.js` as a read-only current Instagram conversation info command. It uses `api.getThreadInfo(event.threadID)` and no longer requires `event.isGroup`; it reports the available conversation title and participant count without claiming Messenger group semantics.
