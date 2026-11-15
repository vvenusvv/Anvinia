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
3. Turn on the schedule: in `.github/workflows/cron.yml`, uncomment the `schedule:` lines and commit. It's off by default so GitHub doesn't email you about empty runs before the app is deployed.
4. The `Scheduler` workflow then runs every 15 minutes. It sends the briefing once a day after the **briefing time set in the app's Settings page**, and sends habit reminders at each habit's reminder time.
5. **Test it:** Actions → Scheduler → *Run workflow* → `briefing-dry` returns the briefing without sending it, and `briefing` sends it now.

> GitHub may delay scheduled runs by a few minutes, so the briefing can arrive up to ~15–20 minutes after the time you set.

## 4. Discord
1. In your server, go to Server Settings → Integrations → Webhooks → New Webhook.
2. Choose a channel and copy the URL into `DISCORD_WEBHOOK_URL`.

## 5. Obsidian
1. Create a **private** GitHub repo for your vault, or reuse the one you already sync.
2. Create a fine-grained token at github.com/settings/tokens:
   - **Repository access:** only that repo
   - **Permissions:** Contents → Read and write
3. Set these variables:
   - `GITHUB_TOKEN` to the token
   - `OBSIDIAN_REPO` to `owner/repo`
   - `OBSIDIAN_FOLDER` (optional) to the folder name; the default is `Daily Briefings`
4. In Obsidian, install the **Obsidian Git** community plugin and turn on *Auto pull interval* (e.g. 10 min). It works on desktop and mobile.

Each briefing lands at `Daily Briefings/YYYY-MM-DD.md` with YAML front-matter (`date`, `weather`, `repayment_due_to_date`, `unread_emails`…), so you can query it with Dataview.

## 6. Claude (news summaries, PDF statements)
Create an API key at platform.claude.com and set it as `ANTHROPIC_API_KEY`.
- **Without it:** news falls back to the raw RSS snippets, and statement import accepts CSV only.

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
See [`../shortcuts/README.md`](../shortcuts/README.md). These cover Wallet transactions, Health data and Reminders.

## 10. Preferences
In the app, open **Settings** and set:
- timezone (e.g. `Asia/Hong_Kong`, `Europe/London`)
- currency and locale
- your city's coordinates (for the weather)
- briefing time
- news topics and RSS feeds
