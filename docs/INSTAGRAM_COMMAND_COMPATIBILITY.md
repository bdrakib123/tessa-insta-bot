# Instagram command compatibility audit

This is a staged source audit for the Instagram personal-account Direct Message runtime. It is not a claim that every remaining command has passed live testing.

## Removed commands

The following 53 command files were removed because their behavior depends on Facebook-only APIs, Messenger group administration / group join events, Facebook account/session state, or data stores that are not part of the fresh Instagram DM runtime.

### First removal batch (28)
`accept`, `adm`, `antichangeinfobox`, `antiout`, `ban`, `dbclean`, `dbrefresh`, `fbcover`, `fbname`, `fb-token`, `getfbstate`, `groupinfo`, `grouptag`, `kick`, `kickall`, `leave`, `leaveall`, `mention`, `multibot`, `pending`, `setleave`, `setwelcome`, `thdactive`, `thdclean`, `thdinactive`, `thdlist`, `tid`, `Approvedgc`.

### Second removal batch (22)
`setavt`, `block`, `coverpic`, `gban`, `gchat`, `gcn`, `inactive`, `join`, `supportgc`, `show-gc`, `spamgc`, `spamkick`, `pnduser`, `thread`, `setname`, `botnick`, `adduser`, `approvedib`, `clearname`, `warn`, `filteruser`, `joindate`.

### Third removal batch (3)
`autosetname`, `out`, `ownban`.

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
- `scripts/utils/spamTracker.js`: replaced the PostgreSQL-only statistics backend with a bounded JSON-backed store (`database/spam-stats.json`), so `spamuser`, `spamcmd`, `spamcount`, and `spamreport` can use the fresh JSON setup.

## Reviewed but retained

- `admin`, `roleset`, `setrole`, `role`, `whitelists`, and `user` manage bot-side permissions or fresh JSON database records rather than performing Facebook group mutations. They remain, but role behavior in Instagram group DMs still needs live verification.
- `poll`, `mymsg`, and `topmsg` use generic thread/member data and local command state. Their usefulness depends on which group-thread/member fields Instagram returns; not certified by source review alone.
- `notification`, `sendnoti`, and other bulk-message commands can send to multiple stored threads. They require cautious manual testing and must not be treated as safe merely because they load.
- `moment.js` is owner-authored/manual per project notes; its implementation is preserved.
- `autolock` still uses a MongoDB/Mongoose distributed lock. It is not adapted to the JSON store; do not enable/use it unless MongoDB is intentionally configured.
- `shownick` depends on `getThreadInfo().nicknames`; the method exists in the Instagram client, but the nickname field is not confirmed for all Instagram group threads.

## Current counts

- Original command directory: approximately 344 JavaScript files (includes templates/examples).
- Removed from this branch: 53 command files.
- Remaining command JavaScript files: 291.
- Adapted or rewritten in this pass: 9 commands (`uid`, `userinfo`, `pp`, `finduser`, `cookie`, `info`, `owner`, `refresh`, `autoreact`).

## Testing status and limitations

No live Instagram login, real DM test, package installation, or runtime test has been performed from this branch yet. Source-level method names and signatures were checked against the published `@eryxenx/insta-chat` 2.2.7 package documentation, but runtime behavior depends on current Instagram session access and rate limits.

Do not restore a deleted Facebook-only command unchanged. A replacement must be implemented against documented Instagram DM methods and tested with a real account before enabling it.
