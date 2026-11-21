# Instagram command compatibility audit

This audit covers the first migration pass for the Instagram personal-account DM runtime.

## Deleted Facebook/group-only commands

The following 28 command files were removed from `scripts/cmds` because their original behavior depends on Facebook groups, Facebook account/session data, or Facebook thread metadata that has no equivalent in this Instagram DM bot:

`accept`, `adm`, `antichangeinfobox`, `antiout`, `ban`, `dbclean`, `dbrefresh`, `fbcover`, `fbname`, `fb-token`, `getfbstate`, `groupinfo`, `grouptag`, `kick`, `kickall`, `leave`, `leaveall`, `mention`, `multibot`, `pending`, `setleave`, `setwelcome`, `thdactive`, `thdclean`, `thdinactive`, `thdlist`, `tid`, `Approvedgc`.

A separate additional file, `setavt.js`, was also removed because its `changeAvatar` operation changes the Facebook bot profile and is not supported by the Instagram client API.

## Adapted for Instagram

- `uid`: now resolves a DM reply, mention, Instagram username, or Instagram profile URL using the Instagram target resolver and reads the profile with `getUserProfile` / `getUserInfoV2`.
- `userinfo`: now displays Instagram profile fields only; Facebook gender, Messenger, friend-status and group fields were removed.
- `pp`: now gets the Instagram profile picture through `getProfilePictureV2` (with a supported fallback) and sends it as an attachment.
- `finduser`: now searches only users stored in the fresh Instagram DM database. It no longer queries Facebook groups or thread participants.

## Still requires a separate implementation

- Instagram profile-picture mutation is not implemented; `setavt` was removed.
- Facebook group management, group-wide welcome/leave, participant listing, group role promotion, and Facebook token/appstate tools were removed rather than pretending they work in DMs.
- Other commands are not certified merely because they load. Commands using Facebook-specific endpoints, thread assumptions, profile URLs, or unsupported methods still need review and real-DM tests.

## Audit coverage and testing status

- The command folder originally contained approximately 344 JavaScript files, including examples/templates.
- The 28 files above were removed from the migration branch; `setavt.js` was additionally removed.
- Four profile/user commands were adapted.
- `moment.js` is owner-authored/manual per the project notes; preserve its implementation.
- No real Instagram account login or live DM test has been performed in this branch yet. Static checks do not prove Instagram session compatibility.

## Re-enable policy

Do not restore a deleted Facebook-only command unchanged. If a replacement is written later, implement it against the Instagram DM API and test it with a real account before enabling it.
