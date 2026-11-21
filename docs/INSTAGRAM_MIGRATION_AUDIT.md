# Instagram Migration Audit

Status: Initial Phase 0 baseline snapshot. The isolated branch has since received the Instagram runtime/database port and staged command audit; main, production credentials, deployment settings, and old database data remain untouched.

## Target

- Repository: bdrakib123/hoon-tessa-bot
- Base: main at 3f0b0d5603900d8e924fa5fadc402a9450e84597
- Working branch: migration/instagram-adapter-port
- Instagram adapter reference: bdrakib123/Tessa-insta-bot (main)

## Confirmed source differences

- Hoon command directory contains 343 JavaScript command files.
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
- Phase 4: Audit all 343 Hoon commands and migrate compatible commands without changing their original behavior unnecessarily. Current staged report: 66 removed, 12 adapted, 278 remaining; see `docs/INSTAGRAM_COMMAND_COMPATIBILITY.md`.
- Phase 5: Run static/load tests and document unsupported Instagram capabilities before deployment.
