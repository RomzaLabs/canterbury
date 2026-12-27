# canterbury

Version 0.20.0

Pur N' Kleen: a worker-owned Star Citizen hauling co-op.

This repo is the rebuild of purnkleen.com. One TypeScript app holds the website, the Discord bot endpoint and the logic they share.

## Stack

- Next.js (App Router) with TypeScript in strict mode and Tailwind
- [EVA-UI](https://www.ff.bio/r/eva-ui.json) for the look, installed with the shadcn CLI into `src/components/evangelion`
- Drizzle ORM on SQLite in WAL mode
- Litestream backing the database up to a Tigris bucket
- Fly.io for hosting, one machine that is suspended when idle

## Local setup

You need Node 26.15 (`nvm use` reads `.nvmrc`) and pnpm 12.

```sh
pnpm install
cp .env.example .env
pnpm db:migrate
pnpm dev
```

Open http://localhost:3000. Health check: http://localhost:3000/healthz.

The database is a file at `DATABASE_PATH` (`./data/canterbury.db` by default). Database files are git-ignored; never commit `*.db`, `*.db-shm` or `*.db-wal`.

## Scripts

| Script              | What it does                                              |
| ------------------- | --------------------------------------------------------- |
| `pnpm dev`          | Starts the dev server                                     |
| `pnpm build`        | Builds for production into `.next/standalone`             |
| `pnpm start`        | Serves the production build                               |
| `pnpm lint`         | Runs ESLint                                               |
| `pnpm format`       | Formats every file with Prettier                          |
| `pnpm format:check` | Fails if a file is not formatted                          |
| `pnpm typecheck`    | Generates route types, then runs `tsc`                    |
| `pnpm test`         | Runs the Vitest suite once                                |
| `pnpm db:generate`  | Writes a migration from changes to the schema             |
| `pnpm db:migrate`   | Applies pending migrations to the local database          |
| `pnpm db:studio`    | Opens Drizzle Studio on the local database                |
| `pnpm db:seed`      | Adds fake accounts and a crew night to the local database |

CI runs `lint`, `format:check`, `typecheck`, `test` and `build` on every pull request.

## Layout

| Path             | Holds                                                                              |
| ---------------- | ---------------------------------------------------------------------------------- |
| `src/app`        | Pages and route handlers                                                           |
| `src/core`       | Logic shared by the website and the Discord bot                                    |
| `src/auth`       | Discord login                                                                      |
| `src/discord`    | The bot: its posts to Discord and its answers to button presses                    |
| `src/db`         | Schema, connection, the migration runner and the seed                              |
| `src/components` | EVA-UI as the shadcn CLI installed it, the component kit and each page's own parts |
| `drizzle`        | Generated SQL migrations                                                           |
| `scripts`        | The container entrypoint and the seed command                                      |

## Changing the schema

1. Edit `src/db/schema.ts`.
2. Run `pnpm db:generate --name what_changed` and commit the new files in `drizzle/`.
3. Run `pnpm db:migrate` to apply it locally.

In production the server applies pending migrations as it starts, so a deploy is all it takes.

## Environment variables

`.env.example` lists every variable. Locally only `DATABASE_PATH` is needed to start the site. Discord login also needs `APP_URL` and the four variables below it, and the bot posts with the two after those. Production also needs `DISCORD_PUBLIC_KEY`, to take a press of a button in Discord. [Discord application](#discord-application) says where each value comes from.

| Variable                | Where it is set    | Purpose                                                                                              |
| ----------------------- | ------------------ | ---------------------------------------------------------------------------------------------------- |
| `DATABASE_PATH`         | `.env`, `fly.toml` | Path to the SQLite file                                                                              |
| `APP_URL`               | `.env`, `fly.toml` | The site's one public origin: `http://localhost:3000` locally, `https://purnkleen.com` in production |
| `DISCORD_CLIENT_ID`     | `.env`, Fly secret | The Discord application's client ID                                                                  |
| `DISCORD_CLIENT_SECRET` | `.env`, Fly secret | The Discord application's client secret                                                              |
| `SESSION_SECRET`        | `.env`, Fly secret | Seals the session cookie. At least 32 characters                                                     |
| `ADMIN_DISCORD_IDS`     | `.env`, Fly secret | Comma-separated Discord IDs of the admins                                                            |
| `DISCORD_BOT_TOKEN`     | `.env`, Fly secret | The bot's token, used to post messages                                                               |
| `DISCORD_CHANNEL_ID`    | `.env`, Fly secret | The org channel the bot posts to, #lobby                                                             |
| `DISCORD_PUBLIC_KEY`    | `.env`, Fly secret | The application's public key, which proves that a button press came from Discord                     |
| `BUCKET_NAME`           | Fly secret         | Tigris bucket that holds the backups                                                                 |
| `AWS_ACCESS_KEY_ID`     | Fly secret         | Tigris access key                                                                                    |
| `AWS_SECRET_ACCESS_KEY` | Fly secret         | Tigris secret key                                                                                    |
| `AWS_ENDPOINT_URL_S3`   | Fly secret         | Tigris endpoint                                                                                      |
| `AWS_REGION`            | Fly secret         | Always `auto` for Tigris                                                                             |
| `LITESTREAM_DISABLED`   | Local Docker only  | `true` runs the image without backups                                                                |

Secrets live in Fly, never in this repo or in `fly.toml`.

## Discord application

Discord login runs on one Discord application, named "Pur N' Kleen". It serves local development and production, and the bot posts as it. These steps create it from an empty Discord account and end with a working local `.env`.

The client secret, the bot token and the session secret go from Discord and the terminal straight into `.env` and Fly. They never go into the repo, an issue or a chat.

### Create the application

1. Sign in at https://discord.com/developers/applications and choose "New Application". Name it `Pur N' Kleen`. People see the name and the icon on the consent screen when they log in.
2. On the **OAuth2** tab, add two redirects, exactly as written here:
   - `http://localhost:3000/auth/callback`
   - `https://purnkleen.com/auth/callback`
3. On the same tab, leave "Public Client" off and copy the client ID.
4. Choose "Reset Secret" and copy the client secret. Discord shows it once. Resetting it later replaces it, so `.env` and Fly then need the new one.
5. On the **Installation** tab, set the install link to "None". Then, on the **Bot** tab, turn "Public Bot" off. Nobody outside the org can then add the application to a server.

The site asks for the `identify` scope when it sends someone to Discord, so there are no scopes to choose in the portal.

### Fill in the local `.env`

1. Find the Discord ID of each admin. In Discord, turn on Developer Mode under Settings, Advanced. Then right-click the person and choose "Copy User ID".
2. Generate a session secret:

   ```sh
   openssl rand -base64 32
   ```

3. Add the values to `.env`:

   ```sh
   APP_URL=http://localhost:3000
   DISCORD_CLIENT_ID=<client ID>
   DISCORD_CLIENT_SECRET=<client secret>
   SESSION_SECRET=<output of openssl>
   ADMIN_DISCORD_IDS=<admin ID>,<another admin ID>
   ```

   Put the admin who links people first. The bot names that one when someone who is not linked presses a button in Discord.

### Add the bot

The bot posts a crew night to the org channel, #lobby, when an admin announces it.

1. On the **Bot** tab, add the bot user if the application has none. Leave every privileged intent off.
2. Choose "Reset Token" and copy the token. Discord shows it once. Resetting it later replaces it, so `.env` and Fly then need the new one.
3. Invite the bot to the server. Open this address with the client ID in it, signed in as the application's owner:

   ```
   https://discord.com/oauth2/authorize?client_id=<client ID>&scope=bot&permissions=3072
   ```

   Choose the Pur N' Kleen server. You need Manage Server there. `3072` is View Channel and Send Messages, and the bot gets nothing else. "Public Bot" is off, so nobody else can invite it.

4. Check that the bot can see #lobby and send messages there. If the channel is closed to `@everyone`, give the bot's role View Channel and Send Messages in it.
5. Find the channel's ID. With Developer Mode on, right-click #lobby and choose "Copy Channel ID".
6. Add the values to `.env`:

   ```sh
   DISCORD_BOT_TOKEN=<bot token>
   DISCORD_CHANNEL_ID=<channel ID>
   ```

With both set, announcing a night locally posts to the real channel, and so does "Ping the crew". With the token left empty, the night is saved and nothing is posted, which is all that everyday work on the site needs. A ping then posts nothing either, and the panel says "Pinged".

Do not press the buttons on a post made from a local machine. Discord sends every press to production, which reads the night's ID against its own nights.

### Add the public key

The announcement has two buttons, "I’m in" and "Can’t make it". Discord sends each press to the site and signs it. The site checks the signature with the application's public key and turns away anything else.

1. On the **General Information** tab, copy the public key.
2. Add it to `.env`:

   ```sh
   DISCORD_PUBLIC_KEY=<public key>
   ```

Discord cannot reach a local machine, so nothing local uses the key. It is in `.env` so that the next command copies it to Fly with the rest.

### Set the production secrets

Production reads `APP_URL` from `fly.toml`. The other seven are Fly secrets.

```sh
# Copies the six Discord values from .env, so none is typed into the shell.
grep -E '^(DISCORD_CLIENT_ID|DISCORD_CLIENT_SECRET|ADMIN_DISCORD_IDS|DISCORD_BOT_TOKEN|DISCORD_CHANNEL_ID|DISCORD_PUBLIC_KEY)=' .env | fly secrets import --app purnkleen

# Production gets a session secret of its own.
fly secrets set SESSION_SECRET="$(openssl rand -base64 32)" --app purnkleen
```

Each command restarts the machine. `fly secrets list` then shows the seven names.

In production a night is not announced without the bot's token and channel: the form says "Discord not reached" until both are set.

Changing `SESSION_SECRET` logs everyone out, because the cookies sealed with the old one no longer open.

### Point Discord at the site

Do this once, after `DISCORD_PUBLIC_KEY` is a Fly secret and the site is deployed.

1. On the **General Information** tab, set "Interactions Endpoint URL" to:

   ```
   https://purnkleen.com/api/discord/interactions
   ```

2. Save. Discord sends a test request as it saves, and refuses the address if the answer is wrong.

If Discord refuses it, check that `fly secrets list` shows `DISCORD_PUBLIC_KEY`, that the key in `.env` is the one on that tab, and that the deploy is live. A request with no signature gets status 401:

```sh
curl -i -X POST https://purnkleen.com/api/discord/interactions
```

### Logging in on a phone

On a phone with the Discord app installed, Discord may hand the approval to the app and then return to the phone's default browser. A login that started in another browser then does not go through. Starting the login in the default browser works.

## The admin page

`/admin` lists the Discord accounts waiting to be linked and the current members. It is where a Discord account becomes a member: nobody can do that for themselves.

Only an admin can open it: someone whose Discord ID is in `ADMIN_DISCORD_IDS`. Being an admin is separate from being a member. Everyone else gets a 404.

Check the [RSI roster](https://robertsspaceindustries.com/en/orgs/PNK/members) before linking anyone. The RSI org page decides who is a member, and the site holds a hand-checked copy.

### Announcing a crew night

`/admin/crew-night` announces the next crew night. An admin picks a date, types a time on their own clock and becomes the host. The front page then shows the night to everyone in their own time zone, and the bot posts it to #lobby on Discord.

- The form needs JavaScript: the browser turns the date and the time into a UTC instant, because the server does not know the admin's time zone.
- A night cannot be edited once it is announced. To change it, cancel it and announce it again.
- The post in Discord mentions the host and nobody else. Its date and time read in each reader's own time zone.
- The post has two buttons, "I’m in" and "Can’t make it". A member's press goes into the same list the site shows, and pressing again changes the answer. Only the person who pressed sees the reply. The post itself does not change.
- Only a member can answer. Anyone else who presses is sent to the first admin in `ADMIN_DISCORD_IDS`, and nothing is recorded. A press on the post of a night that is over records nothing either.
- Announcing is all or nothing. If Discord refuses the post, or has not answered within 5 seconds, the night is not kept and the form says "Discord not reached". Press Announce again. `fly logs` has one line that starts `discord post:` and says why.
- There is one night at a time. While one is current, which lasts until 4 hours after its start, the page has no form. It has "Cancel crew night" in its place.

### Cancelling a crew night

While a night is current, any admin can cancel it on `/admin/crew-night`, host or not. One press cancels: there is no confirm step, and it cannot be undone.

- A cancelled night is gone as if it was never announced. The night and every answer to it are removed, and the bot deletes its post from #lobby. Nothing says that a night was cancelled.
- A night that has started can still be cancelled.
- The next night can be announced at once.
- Cancelling is all or nothing. The bot deletes its post first. If Discord refuses, or has not answered within 5 seconds, nothing is removed and the page says "Discord not reached". Press the button again. `fly logs` has one line that starts `discord delete:` and says why.
- A post that someone already deleted in Discord counts as deleted, and the night is removed.
- A night with no post is removed without a request to Discord: the seed's night, or one announced locally with no bot token.
- Outside production with no bot token, a night that has a post is removed and its post is left in Discord.
- A "Ping the crew" post is not deleted. It stays in #lobby.

### Pinging the crew

The night's host has one more button on the front page's panel, "Ping the crew". Pressing it has the bot post to #lobby how far off the start is, then a mention of every member who is in.

- Only the host sees the button, and only the host's press is taken. The host need not be a member.
- The post mentions exactly the members who are in. Someone who was unlinked after answering is not mentioned.
- The button is disabled when nobody is in, and from the night's start on.
- After a ping the button stays disabled until the page is reloaded, so a double click pings once. There is no limit per night: to ping again, reload the page.
- If Discord refuses the post, or has not answered within 5 seconds, the panel says "Discord not reached" and nobody was pinged. Press the button again. `fly logs` has one line that starts `discord post:` and says why.

### Trying it locally

1. Put your own Discord ID in `ADMIN_DISCORD_IDS` in `.env` and restart `pnpm dev`.
2. Log in with Discord and open http://localhost:3000/admin.
3. To see the lists with people in them, run:

   ```sh
   pnpm db:seed
   ```

   It adds a dozen fake accounts and one crew night, 6 days ahead. Running it again adds nothing until that night is over. Until then `/admin/crew-night` has no form either.

The fake accounts are the way to test with people other than yourself; there is no dev-only login.

## Deploying to Fly.io

Install [flyctl](https://fly.io/docs/flyctl/install/) and run `fly auth login`.

### First deploy

```sh
# 1. Create the app. The name must match `app` in fly.toml.
fly apps create purnkleen

# 2. Create the Tigris bucket. This sets the five backup secrets on the app.
#    It also prints the credentials once; you do not need to save them.
fly storage create --app purnkleen

# 3. Build and deploy. This also creates the 1 GB volume for the database.
fly deploy --ha=false
```

`--ha=false` keeps it to one machine. SQLite lives on that machine's volume, so there must only ever be one.

### Every deploy after that

```sh
fly deploy
```

Useful checks:

```sh
fly status                               # machine state and health check
fly logs                                 # server and Litestream output
curl -i https://purnkleen.fly.dev/healthz
fly secrets list                         # names only, never values
```

Fly suspends the machine after about five minutes without traffic and resumes it on the next request. It is suspended and not stopped because of the buttons in Discord: Discord waits 3 seconds for an answer, and a stopped machine took about 8 seconds to boot when measured.

A deploy or maintenance at Fly drops the suspended machine's snapshot, so the next request after one waits for a full boot. A button pressed in Discord at that moment fails once, with "didn't respond in time", and works on the second press.

## Backups and restore

Litestream runs alongside the server in the same container and streams every change to the Tigris bucket, about once a second. Snapshots are kept for 24 hours.

### Automatic restore

When the container starts and finds no database on the volume, it restores the latest backup before the server comes up. A new or replaced volume needs nothing from you.

If the restore fails for any reason other than "there is no backup yet", the container stops instead of starting empty. Check `fly logs`.

### Rebuilding the volume from the backup

Use this when the volume is lost or the database on it is damaged.

```sh
fly machine list                   # note the machine ID
fly machine destroy <machine-id> --force
fly volumes list                   # note the volume ID
fly volumes destroy <volume-id>
fly volumes create data --region iad --size 1
fly deploy --ha=false              # new machine on the new volume, restore on boot
```

Only the first deploy of a new app creates the volume for you. After that, `fly deploy` refuses to create a machine until an unattached `data` volume exists, which is why the `fly volumes create` step is needed here.

Then confirm the data is back:

```sh
fly ssh console -C 'sqlite3 /data/canterbury.db "select count(*) from meta"'
```

### Looking at a backup without touching production

Restore into a scratch file on the machine and query that. Add `-timestamp 2026-12-14T15:00:00Z` to go back to an earlier moment within the retention window.

```sh
fly ssh console
litestream restore -o /tmp/restored.db /data/canterbury.db
sqlite3 /tmp/restored.db
```

## Contributing

See [CONTRIBUTING](.github/CONTRIBUTING.md) and [SUPPORT](.github/SUPPORT.md).
