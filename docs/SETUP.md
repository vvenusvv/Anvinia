# Deployment setup

Roughly 30–45 minutes. Each integration is optional, and the Settings page shows which ones are connected.

## 1. Supabase (database + login)
1. Create a project at supabase.com.
2. **Database URL:** go to Project Settings → Database → Connection string → *Transaction pooler* and copy it into `DATABASE_URL`.
3. **Create the tables** from your computer:
   ```bash
   DATABASE_URL="postgres://…" npm run db:migrate
   ```
4. **Login settings:** under Authentication → URL Configuration, set *Site URL* to your Vercel URL. Add `https://<your-app>/auth/callback` to *Redirect URLs*.
5. **Keys:** copy the project URL and the `anon` key into `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
6. **Allowed users:** set `ALLOWED_EMAILS` to your email. Only these addresses can sign in.

> **Later database changes** live in `docs/migrations/` as dated `.sql` files. Run each new one in the Supabase SQL Editor before deploying the code that needs it. They are safe to run twice. Exception: a file that only removes things (e.g. `2026-11-18-cleanup.sql`) runs *after* the new code is live, as its header says.

## 2. Vercel
1. Push this repo to GitHub and import it in Vercel.
2. Add every variable from `.env.example` that you're using, and set `APP_URL` to the deployed URL.
3. Generate the two secrets with `openssl rand -hex 32`:
   - `INGEST_TOKEN`
   - `CRON_SECRET`

## 3. Scheduler (GitHub Actions)
1. In the GitHub repo, go to Settings → Secrets and variables → Actions.
2. Add two secrets:
   - `APP_URL`
   - `CRON_SECRET` (the same value as in Vercel)
3. The `Scheduler` workflow is the backup trigger: every 2 hours at :07 (~360 runs/month of the 2,000 free Actions minutes for private repos). It sends the briefing once a day after the **briefing time set in the app's Settings page**, and sends habit reminders at each habit's reminder time.
4. **Test it:** Actions → Scheduler → *Run workflow* → `briefing-dry` returns the briefing without sending it, and `briefing` sends it now.

5. **Main trigger: cron-job.org.** GitHub delays or skips scheduled runs (in practice only 2–4 runs a day), so it is only the backup. At cron-job.org → *Create cronjob*:
   - URL `https://anvinia.vercel.app/api/cron/tick`, every 15 minutes
   - Advanced: method **POST**, header `Authorization` = `Bearer <CRON_SECRET>`, notify on failure
   - *Test run* should return `{"today":…}`. Each briefing and reminder is sent only once, whichever trigger runs first.

> Briefings and habit reminders go out on the first run after their set time, so within ~15 minutes.

## 4. Discord
1. In your server, go to Server Settings → Integrations → Webhooks → New Webhook.
2. Choose a channel and copy the URL into `DISCORD_WEBHOOK_URL`.

## 5. Obsidian
> Create the vault repo with **Add a README file** ticked: the app can't save into a completely empty repo. Folders are created automatically.
1. Create a **private** GitHub repo for your vault, or reuse the one you already sync.
2. Create a fine-grained token at github.com/settings/tokens:
   - **Repository access:** only that repo
   - **Permissions:** Contents → Read and write
3. Set these variables:
   - `GITHUB_TOKEN` to the token
   - `OBSIDIAN_REPO` to `owner/repo`
   - `OBSIDIAN_FOLDER` (optional) to the folder name; the default is `Daily Briefings`
   - `OBSIDIAN_KNOWLEDGE_FOLDER` (optional) to the folder holding the notes the Knowledge page can check; the default is `30 Knowledge`
   The same token (Contents read and write on the vault) is used for Knowledge: it reads notes from `30 Knowledge/`, saves summaries to `90 Anvinia/Knowledge/` and adds a `checked:` date to a note you check.
4. Redeploy in Vercel, then Settings → "Send today's briefing now" and check the file appears in the repo.

**Connecting Obsidian (Mac + iPhone).** Make a second fine-grained token (`Obsidian devices`, same repo, Contents read/write) so either can be revoked alone.

*Mac*
1. Terminal: `xcode-select --install` (installs Git).
2. `git clone https://github.com/vvenusvv/obsidian-vault.git ~/Documents/obsidian-vault`. Username `vvenusvv`, password = the device token (saved in Keychain).
3. `printf '.obsidian/workspace.json\n.obsidian/workspace-mobile.json\n.DS_Store\n.trash/\n' > ~/Documents/obsidian-vault/.gitignore`
4. Obsidian → Open folder as vault → `Documents/obsidian-vault`. Create the folders `00 Inbox`, `01 Daily`, `10 Projects`, `30 Knowledge`, `40 Archive`, `Templates`, `Attachments`, each with at least one note (Git doesn't sync empty folders).
5. Settings: new notes → `00 Inbox`, attachments → `Attachments`, Daily notes → `01 Daily`, Templates → `Templates`.
6. Community plugins → **Git** (Vinzent) → auto commit-and-sync every 10 min, pull on startup. Run *Git: Commit-and-sync* once.

*iPhone*
1. Obsidian → new vault `obsidian-vault` with **iCloud off**.
2. Community plugins → **Git**. Authentication: username `vvenusvv`, token = the device token.
3. Command palette → *Git: Clone an existing remote repo* → the repo URL → Vault Root → contains `.obsidian`: Yes. Restart Obsidian.
4. Turn on pull on startup and a 10-minute auto commit-and-sync. (It syncs only while Obsidian is open.)

Each briefing lands at `<OBSIDIAN_FOLDER>/YYYY-MM-DD.md` (here `90 Anvinia/Daily Briefings/`) with YAML front-matter (`date`, `weather`, `repayment_due_to_date`, `unread_emails`…), so you can query it with Dataview.

## 6. AI news summaries (Gemini)
Create a Gemini API key at aistudio.google.com and set it as `GEMINI_API_KEY` (optionally `GEMINI_MODEL`, default `gemini-flash-lite-latest`).
- **Without a key:** news falls back to the raw RSS snippets, and no weekly trends summary is made (items are still collected).

## 7. Gmail (unread emails)
1. In Google Cloud Console, create a project and enable the **Gmail API**.
2. **Consent screen:** OAuth consent screen → External. Add yourself as a test user and add the scope `https://www.googleapis.com/auth/gmail.readonly`.
   - Publish the app ("In production"). Otherwise refresh tokens expire after 7 days. Google may warn that the app is unverified, which is fine for personal use.
3. **OAuth client:** Credentials → Create OAuth client ID → *Web application*. Add `https://developers.google.com/oauthplayground` as a redirect URI.
4. **Get a refresh token:** at https://developers.google.com/oauthplayground:
   - Click ⚙️, tick *Use your own OAuth credentials*, and enter your client ID and secret.
   - Authorize `https://www.googleapis.com/auth/gmail.readonly`.
   - Exchange the code and copy the **refresh token**.
5. Set these variables:
   - `GMAIL_CLIENT_ID`
   - `GMAIL_CLIENT_SECRET`
   - `GMAIL_REFRESH_TOKEN`

## 8. Apple Calendar
1. At appleid.apple.com, go to Sign-In and Security → App-Specific Passwords and generate one.
2. Set these variables:
   - `ICLOUD_USER`: your Apple ID email
   - `ICLOUD_APP_PASSWORD`: the app-specific password
3. Optionally set `ICLOUD_CALENDARS=Home,Work` to read only some calendars.

## 9. iPhone automations
See [`../shortcuts/README.md`](../shortcuts/README.md). These cover Wallet transactions and Health data.

## 10. Preferences
In the app, open **Settings** and set:
- timezone (e.g. `Asia/Hong_Kong`, `Europe/London`)
- currency and locale
- your city's coordinates (for the weather)
- briefing time
- news topics and RSS feeds
- weekly trends day and time (rounded down to a quarter hour) and the trends RSS feeds (empty turns trends off). No new keys are needed: it uses the Gemini, Discord and Obsidian settings above

## 11. Knowledge
Uses the Gemini key (section 6) and the Obsidian settings (section 5); no new keys.
1. Run `docs/migrations/2026-11-26-knowledge.sql` in the Supabase SQL editor before deploying.
2. **300 s functions:** in Vercel, Project → Settings → Functions, check that the maximum duration allows 300 seconds. Transcripts are made by `/api/knowledge/work`, which needs that long. If your plan doesn't allow it, tell Claude so the transcript windows can be shortened.
3. `/api/knowledge/work` is called by the scheduler with `CRON_SECRET`, like `/api/cron/tick`, and calls itself again to carry on, so `APP_URL` must be set in Vercel.
4. Build the Share Shortcut: [`../shortcuts/README.md`](../shortcuts/README.md) §3.
