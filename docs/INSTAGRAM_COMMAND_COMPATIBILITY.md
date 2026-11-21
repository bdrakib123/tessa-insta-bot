# Instagram command compatibility audit

This is a conservative first-pass audit of the Hoon command set for an Instagram personal-account DM bot. The runtime must not expose Facebook group administration or Facebook account/session controls as if they worked on Instagram.

## Disabled in the Instagram loader

These names are listed in `config.json -> disabledCommands`. They remain in `scripts/cmds`; the loader skips them and reports them as disabled.

| Command | Reason |
|---|---|
| `accept` | Facebook friend-request management; the implementation calls Facebook-only request APIs |
| `ban` | Uses `removeUserFromGroup`; Instagram DMs have no equivalent group membership ban |
| `kick` | Uses Facebook group removal |
| `kickall` | Enumerates and removes Facebook group participants |
| `leave` | Enumerates Facebook thread list and leaves a group |
| `leaveall` | Facebook group/thread bulk operation |
| `groupinfo` | Uses Facebook thread metadata and participant/user lookup |
| `grouptag` | Group member tagging and stored group-tag membership |
| `Approvedgc` | Facebook group approval workflow |
| `pending` | Pending Facebook groups/message-request handling plus group operations |
| `antiout` | Re-adds users to Facebook groups |
| `antichangeinfobox` | Changes Facebook group title/image/color/emoji/nicknames |
| `setwelcome` | Depends on Facebook member-join events and group welcome messages |
| `setleave` | Depends on Facebook member-leave events and group leave messages |
| `mention` | Reads Facebook group participant lists and sends group-wide mentions |
| `adm` | Promotes/demotes Facebook group administrators via `getThreadInfo` and `changeAdminStatus` |
| `tid` | Exposes a Facebook thread/group ID; no matching Instagram DM thread ID contract |
| `multibot` | Uses Facebook group membership, group nickname and participant metadata to detect other bots |
| `token` (file: `fb-token.js`) | Facebook token retrieval |
| `getfbstate` | Reads/exports Facebook appstate |
| `fbcover` | Facebook cover-photo generation/update workflow |
| `fbname` | Facebook profile lookup |
| `dbclean` | Synchronizes Facebook group participants into the database |
| `dbrefresh` | Refreshes Facebook thread/group metadata; unnecessary for a fresh Instagram DB |
| `thdlist` | Lists Facebook threads/groups |
| `thdactive` | Facebook thread activity listing |
| `thdinactive` | Facebook thread inactivity listing |
| `thdclean` | Facebook thread database cleanup |

## Requires an Instagram-specific edit before enabling

These are not included in `disabledCommands` yet. They need targeted adaptation and runtime tests, because the current implementation assumes Facebook user IDs, thread IDs, profile metadata, or profile-changing APIs.

- `uid`: the existing URL/UID resolver is Facebook-oriented; Instagram usernames/profile URLs need a different resolver.
- `userinfo`: calls Facebook `getUserInfo` and `getThreadInfo`; should use Instagram profile metadata and omit group-only fields.
- `finduser`: currently searches members from Facebook thread metadata; adapt to the current DM contact/profile.
- `setavt`: uses `changeAvatar`, which is not a safe assumption for Instagram account profile editing.
- `pp` and `fbname`-style profile commands: verify that the profile/avatar source is Instagram rather than Facebook.
- `antiout`, welcome/leave, group moderation, and group-tag features are intentionally not being approximated as DM features.

## Likely reusable, but not yet certified

Commands that only calculate, format, generate media, call external APIs, or read/write their own data are candidates to work through the GoatBot compatibility layer. They still require a smoke test because message sending, reply IDs, attachment handling, reaction handling, and database field assumptions differ by platform.

Examples from the inspected set: `avatar`, `poll`, `inbox`, `testdm`, `joindate`, and many utility/game/media commands. This is not a certification list.

## Audit coverage and next step

- The command directory currently contains 344 JavaScript files (including example/template files).
- The commands listed in the disabled table were inspected directly for Facebook-only calls and are now guarded by the loader.
- The edit-required and reusable candidates need further file-by-file review and runtime tests. Do not treat an unlisted command as certified merely because it loads.
- Commands are retained in the repository. The loader skips only the explicit `disabledCommands` list, so a command can be re-enabled after it is properly ported and tested.
- `moment.js` is owner-authored/manual per the project notes; do not replace its implementation as part of generic API migration.

## Adding a newly discovered incompatible command

Add its primary `config.name` to `disabledCommands` in `config.json`. Do not delete the source file. When an Instagram-compatible implementation is ready, remove the name from that array and test it with a real DM.
