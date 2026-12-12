# Anvinia Setup Manual

**Who this is for:** someone who wants to get Anvinia running and has never done anything like it before. Every step is spelled out. Take your time. Nothing here can break your computer.

**Already set up?** Read the [User Manual](USER-MANUAL.md) to learn how to use it.

---

## Contents

- [Before you start](#before-you-start)
- [Part A: Words you will meet](#part-a-words-you-will-meet)
- [Part B: Try it on your own computer (about 15 minutes)](#part-b-try-it-on-your-own-computer-about-15-minutes)
- [Part C: Put it on the internet (about 45 minutes)](#part-c-put-it-on-the-internet-about-45-minutes)
- [Part D: Connect the extras (all optional)](#part-d-connect-the-extras-all-optional)
- [Part E: Final check](#part-e-final-check)
- [Part F: Updating later](#part-f-updating-later)
- [Part G: Troubleshooting](#part-g-troubleshooting)
- [Secrets: how to keep them safe](#secrets-how-to-keep-them-safe)

---

## Before you start

### The two ways to use this manual

| Path | What you do | What you get |
|---|---|---|
| **Path 1: Try it** | Do **Part B** only | Anvinia on your own computer with **made-up demo data**. Nobody else can see it. Nothing to pay for. A good way to find out if you like it |
| **Path 2: The real thing** | Do **Part C**, then any of **Part D** you want | Your own private Anvinia on the internet that works on your phone, and sends you a morning briefing |

You can do Path 1 first, then Path 2 later.

### What you need

- A computer (Windows, Mac or Linux) and an internet connection.
- An **email address** you can read.
- About **15 minutes** for Path 1, or **45 minutes to a few hours** for Path 2.
- For Path 2, you will make free accounts on a few websites (listed in each step). Some of them may ask for a card even for the free plan. Always read what a page says before you type any payment details, and ask an adult.
- **Ask an adult first** if the accounts or any bill would be in your name. Some services have age limits.

### How to read the steps

- Text in a grey box like `this` is something to **type or copy exactly**.
- **Bold words** are buttons or menu names you will see on screen.
- ✅ means "you should see this if it worked".
- ⚠️ means "careful".

---

## Part A: Words you will meet

Read this once. You can come back to it any time.

| Word | What it means, simply |
|---|---|
| **Terminal** (also "command line", "PowerShell") | A window where you **type commands** instead of clicking. You type a line, press **Enter**, and the computer does it |
| **Command** | One line you type into the terminal |
| **Node.js** | A free program that lets your computer run Anvinia's code. Like needing a DVD player to play a DVD |
| **Git** | A program that downloads and keeps track of code |
| **GitHub** | A website that stores code. Anvinia's code lives there |
| **Repository** ("repo") | One project's folder of code on GitHub |
| **Database** | A tidy filing cabinet where Anvinia keeps your tasks, money, habits and notes |
| **Supabase** | A website that gives you a free database and handles sign-in |
| **Vercel** | A website that runs Anvinia on the internet, so you can open it from any device |
| **Variable** (or "environment variable") | A setting stored **outside** the code, like a name and its value: `CITY` = `London` |
| **Secret** | A variable that works like a password. Never share one |
| **Token / API key** | A long password a program uses to talk to another program |
| **Webhook** | A private web address. When Anvinia sends a message to it, the message appears in Discord |
| **Deploy** | To put your app on the internet |
| **Migration** | A small instruction that sets up or changes the tables in your database |
| **Cron / scheduler** | An alarm clock that wakes Anvinia every few minutes so it can send the briefing on time |

---

## Part B: Try it on your own computer (about 15 minutes)

### B1. Install Node.js

1. Go to **nodejs.org**.
2. Download the version marked **LTS** (this means "stable"). Choose version 22 or newer.
3. Open the file you downloaded and click **Next** until it finishes. The default choices are fine.

### B2. Install Git

- **Windows:** go to **git-scm.com**, download, and install with the default choices.
- **Mac:** open the **Terminal** app and type `xcode-select --install`, then press **Enter**. Follow the pop-up.
- **Linux:** you probably have it already.

### B3. Open a terminal

- **Windows:** press the **Windows key**, type `PowerShell`, press **Enter**.
- **Mac:** press **Cmd + Space**, type `Terminal`, press **Enter**.

### B4. Check that everything installed

Type each line, pressing **Enter** after it:

```
node --version
git --version
```

✅ Each one should print a number, like `v22.11.0`. If you see "command not found" or "not recognised", close the terminal, open a new one, and try again. If it still fails, redo B1 or B2.

### B5. Download Anvinia

In the terminal, type these lines one at a time:

```
git clone https://github.com/your-username/anvinia.git
cd anvinia
```

> **Note:** `your-username/anvinia` is the project's address. If you were given a different address (for example a copy in your own GitHub account), use that one instead.
>
> If GitHub asks for a username and password, the project is private. Ask the owner for access first.

✅ You are now "inside" the Anvinia folder.

### B6. Install Anvinia's building blocks

```
npm install
```

(`npm` came with Node.js.) This downloads lots of small pieces and takes a minute or two. Lines of text will scroll past. That is normal.

⚠️ Warnings in yellow are usually fine. Only red **ERROR** lines mean a problem.

### B7. Fill it with demo data

```
npm run db:seed
```

This creates a small private database **on your computer only**, filled with **made-up** information (a pretend person in London) so every page has something to show.

### B8. Start it

```
npm run dev
```

✅ After a few seconds you will see something like `Local: http://localhost:3000`.

### B9. Open it

Open your web browser and go to:

```
http://localhost:3000
```

You should see the Anvinia front page. On your own computer, **sign-in is skipped**, so you go straight in.

Click around! Nothing you do here affects anything real. Sections that need an outside account (like Gmail or Discord) will say **not connected**, and that is fine.

<div class="figs">
<figure class="desk"><img src="manual-images/desktop-front-page-light.jpg" alt="What the Front page looks like (your demo data will differ)"><figcaption>What the Front page looks like (your demo data will differ)</figcaption></figure>
</div>

### B10. Stop it

Click the terminal window and press **Ctrl + C**. Anvinia stops. To start again later, open a terminal, type `cd anvinia`, then `npm run dev`.

> **Want to start over with fresh demo data?** Stop Anvinia, delete the hidden folder called `.data` inside the `anvinia` folder, and run `npm run db:seed` again.

🎉 **That is the end of Path 1.** If you want your own real copy on the internet, carry on to Part C.

---

## Part C: Put it on the internet (about 45 minutes)

You will do three things:
1. Make a **database** (Supabase).
2. Put the **app** online (Vercel).
3. Set up the **alarm clock** (scheduler).

First, **do Part B steps B1 to B6** if you have not already. You need the code on your computer.

### Keep a "secrets notebook"

During setup you will collect several long passwords and addresses. Make a **private** text file called `anvinia-secrets.txt` (or use a password manager) and paste each thing into it as you go. **Never** share it, email it or upload it. More tips are in [Secrets: how to keep them safe](#secrets-how-to-keep-them-safe).

---

### Step 1: The database (Supabase)

#### 1.1 Make a project
1. Go to **supabase.com** and create a free account.
2. Press **New project**.
3. Give it a name (for example `anvinia`), choose a region near you, and make a **database password**. Save that password in your secrets notebook.
4. Wait a minute or two while it gets ready.

#### 1.2 Copy the database address
1. In your project, open **Project Settings → Database**.
2. Find **Connection string**.
3. Choose the tab or option called **Transaction pooler**. (It has port number **6543**.)
4. Copy the address. It starts with `postgres://` and contains the word `[YOUR-PASSWORD]`.
5. Replace `[YOUR-PASSWORD]` (including the square brackets) with the database password from 1.1.
6. Save the finished address in your secrets notebook. We will call it **DATABASE_URL**.

#### 1.3 Build the tables
In your terminal (inside the `anvinia` folder), type the line for your computer. Replace `postgres://...` with your real DATABASE_URL, keeping the quote marks.

**Mac or Linux:**
```
DATABASE_URL="postgres://..." npm run db:migrate
```

**Windows (PowerShell):**
```
$env:DATABASE_URL="postgres://..."; npm run db:migrate
```

✅ It finishes without a red error. Your database now has all the tables Anvinia needs, empty and ready.

#### 1.4 Tell Supabase where Anvinia will live
You do this part **after** Step 2, because you need your Vercel address. Remember to come back (see Step 2.6).

#### 1.5 Copy two more things
1. In Supabase, go to **Project Settings → API** (the page might be called **API Keys** or **Data API**).
2. Copy the **Project URL**. It ends in `.supabase.co`. This is **NEXT_PUBLIC_SUPABASE_URL**.
3. Copy the key called **anon** (it may be called "anon public" or "publishable"). This is **NEXT_PUBLIC_SUPABASE_ANON_KEY**.
4. Save both in your secrets notebook.

---

### Step 2: Put the app online (Vercel)

#### 2.1 Put the code on your GitHub
Vercel gets the code from GitHub.
1. Make a free account at **github.com**.
2. Make your own copy of Anvinia there. The easiest way is to open the Anvinia project page and press **Fork**. (If you were given a repository in your own account, you can skip this.)
3. Make it **private** if the option is offered.

#### 2.2 Make a Vercel account
1. Go to **vercel.com** and choose **Sign up with GitHub**.
2. Approve the connection.

#### 2.3 Import the project
1. Press **Add New → Project**.
2. Find your Anvinia repository and press **Import**.
3. **Do not press Deploy yet.** First, open the section called **Environment Variables**.

#### 2.4 Make two secret passwords
You need two long random passwords called **INGEST_TOKEN** and **CRON_SECRET**. Make each different.

- **Mac or Linux:** in the terminal type `openssl rand -hex 32` and press Enter. Run it twice, once for each.
- **Windows:** use a password generator (such as the one in your browser or password manager) to make **two random passwords of 40 or more letters and numbers**. Do **not** use spaces or symbols that look unusual.

Save both in your secrets notebook, labelled clearly.

#### 2.5 Add your settings (environment variables)
In the Vercel **Environment Variables** area, add each row below. For each: type the **Name** exactly, paste the **Value**, press **Add**.

| Name | What to put |
|---|---|
| `DATABASE_URL` | The address from Step 1.2 |
| `NEXT_PUBLIC_SUPABASE_URL` | From Step 1.5 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | From Step 1.5 |
| `ALLOWED_EMAILS` | **Your** email address. **Only** this address can sign in. For more than one, separate them with a comma |
| `APP_URL` | Leave for now. You will add it in Step 2.7 |
| `INGEST_TOKEN` | The first secret from 2.4 |
| `CRON_SECRET` | The second secret from 2.4 |

⚠️ Names must be **exactly** as written, with capital letters and underscores. One wrong letter and it will not work.

Now press **Deploy** and wait a minute or two.

✅ When Vercel shows a "Congratulations" screen with a picture of your site, it worked. Note the address it gives you, such as `https://anvinia-abc123.vercel.app`.

#### 2.6 Tell Supabase your new address
1. Back in Supabase, open **Authentication → URL Configuration**.
2. In **Site URL**, paste your Vercel address (no slash at the end).
3. Under **Redirect URLs**, press **Add URL** and paste `https://YOUR-ADDRESS/auth/callback`, replacing `YOUR-ADDRESS` with your real Vercel address.
4. Press **Save**.

#### 2.7 Add APP_URL and redeploy
1. In Vercel, open your project, then **Settings → Environment Variables**.
2. Add `APP_URL` with the same Vercel address as before (starting `https://`).
3. Go to **Deployments**, choose the newest one, press the **⋯** menu, and press **Redeploy**.

#### 2.8 Make the sign-in email show a code
Anvinia asks you to type a **code** from the email. Supabase's standard email shows a **link**. If your email only has a link and no code:
1. In Supabase, go to **Authentication → Emails** (or **Email Templates**) and open the **Magic Link** template.
2. Add the line `Your code is: {{ .Token }}` somewhere in the message body.
3. Save.

#### 2.9 Try signing in
1. Open your Vercel address in your browser.
2. Type your email (the one in `ALLOWED_EMAILS`) and press **Send code**.
3. Type the code from your email.

✅ You are looking at your own Anvinia, on the internet, with **no data in it yet**. That is correct: it is yours and it is empty.

> **Email limits:** Supabase's free built-in email sender is slow and only sends a few emails per hour. If codes are late, wait a few minutes and press **Send a new code** only once or twice.

---

### Step 3: The alarm clock (scheduler)

Anvinia does not run all day by itself. It needs a little alarm clock that visits it every few minutes. When Anvinia wakes up, it checks: "Is it time to send the briefing? Is a habit reminder due? Is there new news to fetch?" Each thing is only done **once**, no matter how often it is visited.

You will set up **two** alarm clocks. The first (cron-job.org) is the main one. The second (GitHub) is a backup.

#### 3.1 Main alarm: cron-job.org
1. Go to **cron-job.org** and make a free account.
2. Press **Create cronjob**.
3. **Title:** `Anvinia`.
4. **URL:** `https://YOUR-ADDRESS/api/cron/tick` (your real Vercel address).
5. **Schedule:** every **15 minutes**.
6. Open **Advanced**:
   - **Request method:** `POST`
   - **Headers:** add one. Name `Authorization`, value `Bearer ` (the word Bearer, **one space**, then your CRON_SECRET).
   - Turn on **Notify on failure**.
7. Press **Create**, then press **Test run**.

✅ A successful test shows an answer that starts with `{"today":`.

#### 3.2 Backup alarm: GitHub
1. In your GitHub repository, go to **Settings → Secrets and variables → Actions**.
2. Press **New repository secret** and add:
   - `APP_URL` (your Vercel address)
   - `CRON_SECRET` (the **same** one you put in Vercel)
3. The backup alarm is already included in the code. It runs about every 2 hours.

To test it: open **Actions → Scheduler → Run workflow**, choose `briefing-dry`, and run it. It shows what the briefing would be **without sending it**.

> A briefing goes out on the first visit **after** its set time, so it can be up to about 15 minutes late.

---

### Step 4: Add it to your phone

Open your Anvinia address on your phone and sign in. Then follow **section 16** of the User Manual to add it to your Home Screen.

<div class="figs">
<figure class="phone"><img src="manual-images/iphone-front-page-light.jpg" alt="Anvinia on an iPhone"><figcaption>Anvinia on an iPhone</figcaption></figure>
</div>

🎉 **That is the end of Path 2's core.** Anvinia works. Part D adds the extras.

---

## Part D: Connect the extras (all optional)

Each extra is separate. **Skip any you do not want.** Anvinia works without them, and the Settings page shows which are **connected**.

After adding any variable in Vercel, always press **Redeploy** (Deployments → newest → ⋯ → Redeploy) so the app sees it.

> **How to add a variable later:** Vercel → your project → **Settings → Environment Variables** → type Name and Value → **Save**.

---

### D1. Discord (get the briefing as a chat message)

<div class="figs">
<figure class="mock"><img src="manual-images/briefing-discord-light.jpg" alt="What the briefing looks like in Discord"><figcaption>What the briefing looks like in Discord</figcaption></figure>
</div>

1. In Discord, open (or make) a server for yourself.
2. Choose **Server Settings → Integrations → Webhooks → New Webhook**.
3. Choose which channel it posts in.
4. Press **Copy Webhook URL**.
5. Add a Vercel variable `DISCORD_WEBHOOK_URL` with that address.
6. Redeploy.

⚠️ Anyone with that URL can post in your channel. Keep it secret.

---

### D2. Gemini (smart news summaries, flashcards, transcripts)

Gemini is Google's AI. Anvinia uses it to pick news, write summaries, and make Knowledge transcripts and flashcards.

1. Go to **aistudio.google.com** and sign in with a Google account.
2. Press **Get API key** and create one.
3. Add a Vercel variable `GEMINI_API_KEY` with it.
4. Redeploy.

**Without it:** the news shows plain headlines with no summaries, and Knowledge and weekly trends will not work.

---

### D3. Obsidian (a copy of each briefing in your notes)

Obsidian is a notes app. Anvinia stores briefings and summaries in a private GitHub repository, and Obsidian reads that same repository.

<div class="figs">
<figure class="mock"><img src="manual-images/briefing-obsidian-light.jpg" alt="A briefing file in Obsidian"><figcaption>A briefing file in Obsidian</figcaption></figure>
</div>

1. On GitHub, make a **new private repository** called, for example, `your-vault`.
   - ⚠️ Tick **Add a README file** when you make it. Anvinia cannot save into a completely empty repository.
2. Go to **github.com/settings/tokens** and make a **fine-grained token**:
   - **Repository access:** *Only select repositories* → choose just your vault.
   - **Permissions:** *Contents* → **Read and write**.
3. Copy the token (you only see it once!) into your secrets notebook.
4. Add these Vercel variables:

   | Name | Value |
   |---|---|
   | `GITHUB_TOKEN` | The token |
   | `OBSIDIAN_REPO` | `your-username/your-vault` |
   | `OBSIDIAN_FOLDER` | *(optional)* folder name for briefings. Default: `Daily Briefings` |
   | `OBSIDIAN_KNOWLEDGE_FOLDER` | *(optional)* folder holding notes to check. Default: `30 Knowledge` |

5. Redeploy.
6. In Anvinia, open **Settings** and press **Send today's briefing now**. A new file should appear in your repository.

**To read it in the Obsidian app on your computer or phone:** you connect the Obsidian app to the same repository with a free plugin called **Git** (by Vinzent). The full, careful steps for Mac and iPhone are in [`SETUP.md`](SETUP.md) under "Connecting Obsidian (Mac + iPhone)". Make a **second** token for your devices, so you can cancel it separately if a phone is lost.

---

### D4. Gmail (show unread emails in the briefing)

This one has the most steps. Anvinia only gets **read-only** permission. It can look at your unread emails but can never send or delete anything.

1. Go to **console.cloud.google.com** and make a new project.
2. Search for **Gmail API** and press **Enable**.
3. Go to **OAuth consent screen**. Choose **External**. Fill in a name and your email. Add yourself as a **test user**. Add the permission `https://www.googleapis.com/auth/gmail.readonly`.
4. **Publish the app** (move it to "In production"). If you do not, the connection expires after 7 days. Google may show an "unverified app" warning. For your own use that is fine.
5. Go to **Credentials → Create credentials → OAuth client ID**. Choose **Web application**. Under *Authorized redirect URIs* add `https://developers.google.com/oauthplayground`. Create it and copy the **Client ID** and **Client secret**.
6. Go to **developers.google.com/oauthplayground**:
   - Click the ⚙️ gear. Tick **Use your own OAuth credentials**. Paste the Client ID and secret.
   - In the list on the left, enter `https://www.googleapis.com/auth/gmail.readonly` and press **Authorize APIs**. Sign in and allow.
   - Press **Exchange authorization code for tokens**.
   - Copy the **Refresh token**.
7. Add three Vercel variables: `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`.
8. Redeploy.

Ask an adult to help if any screen looks confusing. It is the trickiest part.

---

### D5. Apple Calendar (show your events)

1. Go to **appleid.apple.com** and sign in.
2. Open **Sign-In and Security → App-Specific Passwords** and make one. Name it `Anvinia`.
3. Add these Vercel variables:
   - `ICLOUD_USER`: your Apple ID email
   - `ICLOUD_APP_PASSWORD`: the app-specific password
   - `ICLOUD_CALENDARS` *(optional)*: for example `Home,Work`, to read only those calendars
4. Redeploy.

---

### D6. Settings inside the app

Sign in to Anvinia and open **Settings**. Fill in:
- **Timezone**, for example `Europe/London` or `Asia/Hong_Kong`
- **Currency** and **Locale**
- **Latitude / Longitude** of your town (search "my town latitude longitude" to find them)
- **Briefing time**
- **News topics and feeds**
- **Weekly trends day and time**

<div class="figs">
<figure class="desk"><img src="manual-images/desktop-settings-light.jpg" alt="The Settings page"><figcaption>The Settings page</figcaption></figure>
</div>

Press **Save**.

---

### D7. iPhone Shortcuts (Apple Pay, Health, Share to Knowledge)

> **iPhone only.** Apple does not let websites read your Wallet or Health data, so a small **Shortcut** on your phone sends the data to Anvinia.

All three Shortcuts do the same thing at the end: they send a message to Anvinia using the action called **Get Contents of URL**. Set it up like this each time:

| Option | Setting |
|---|---|
| **Method** | `POST` |
| **Headers** | none |
| **Request Body** | `JSON` |
| First field | `token` (type **Text**) = your **INGEST_TOKEN** |

Then add the other fields for that recipe. All the exact details, with tables for every field, are in [`shortcuts/README.md`](../shortcuts/README.md). Below is the simple version.

#### Health (steps, exercise, weight) every night
1. Open the **Shortcuts** app → **Automation** → **+** → **Time of Day** → `23:30`, **Daily**, **Run Immediately**.
2. Add **Find Health Samples** actions, each with **Start Date is today**. For Steps, Exercise Minutes, Active Energy and Resting Energy add **two** each: one with the filter **Source is** your Apple Watch and one with **Source is** your iPhone (the names listed in Health → Browse → Steps → Data Sources & Access; the iPhone's may be an emoji). Add up each of those eight with **Calculate Statistics → Sum**. Then one each for Weight, Body Fat Percentage and Body Mass Index with **Latest First, Limit 1**.
3. Add **Get Contents of URL**:
   - URL: `https://YOUR-ADDRESS/api/ingest/health`
   - Fields: `token`, `watchSteps`, `iphoneSteps`, `watchExerciseMin`, `iphoneExerciseMin`, `watchActiveKcal`, `iphoneActiveKcal`, `watchRestingKcal`, `iphoneRestingKcal`, `weightKg`, `bodyFatPct`, `bmi`
   - Anvinia keeps whichever device recorded more steps that day (the Watch when you wore it, the iPhone when you didn't), so nothing is counted twice, and adds active + resting energy for the total calories.
4. For weight, body fat and BMI, connect your smart scale's app to Apple Health.

⚠️ Health data is locked when your phone is locked. If your phone is locked at 23:30 the numbers may be missing. Pick a time when you usually still use your phone.

💡 **Want your past days too?** The Shortcut only sends one day at a time. To fill in years of history at once, export your data from the Health app and run the importer on a computer: see `shortcuts/README.md` §2c.

#### Apple Pay purchases → Finance
1. **Shortcuts → Automation → + → Transaction** (*When I tap any card*). Choose your cards, then **Run Immediately**.
2. Add **Get Contents of URL**: `https://YOUR-ADDRESS/api/ingest/transaction`, with `token`, `amount`, `merchant` and `name` from **Shortcut Input**.
3. Then add the category picker steps (see `shortcuts/README.md` recipe 1).

#### Share a video, podcast or page to Knowledge
1. Make a normal Shortcut. Turn on **Show in Share Sheet**, with input types **URLs** and **Text**.
2. Add **Get Contents of URL**: `https://YOUR-ADDRESS/api/ingest/knowledge`, with `token` and `url` (the **Shortcut Input**).
3. Add **Show Notification** so you see "Queued: …".

**Also needed for Knowledge:**
1. Run the file `docs/migrations/2026-11-26-knowledge.sql` in Supabase (see [Part F](#part-f-updating-later)) if your database was built before that date. (A brand-new database made in step 1.3 already includes it.)
2. In Vercel, check **Settings → Functions** allows a **maximum duration of 300 seconds**.
3. Make sure `APP_URL` is set.

---

## Part E: Final check

Go down this list. Tick each one that you set up.

- [ ] I can open my address and sign in with a code.
- [ ] **Settings** shows the connections I set up as **connected**.
- [ ] I filled in timezone, currency, location and briefing time.
- [ ] cron-job.org **Test run** gives an answer starting with `{"today":`.
- [ ] **Settings → Send today's briefing now** posts to Discord (if I set Discord up).
- [ ] The briefing file appeared in my Obsidian repository (if I set Obsidian up).
- [ ] My phone has Anvinia on its Home Screen.
- [ ] My secrets notebook is saved somewhere private and **not** shared.

🎉 You are done!

---

## Part F: Updating later

When a new version of Anvinia is released, its **change log** (`docs/CHANGELOG.md`) tells you what is new and what you must do.

**Usually updating is just:** get the new code to GitHub. Vercel then rebuilds your site on its own.

**Sometimes** a change adds new things to the database. The change log will then tell you to run a **SQL file** first. Here is how:

1. In Supabase, open **SQL Editor**.
2. Open the named file from the `docs/migrations/` folder (a text file ending in `.sql`).
3. Copy **everything** in it and paste it into the SQL Editor.
4. Press **Run**.

✅ It says "Success". These files are safe to run twice by mistake.

⚠️ **Order matters.** Run the file **before** the new version goes live, unless the file's first lines say it should be run **after** (files that only remove things, such as `2026-11-18-cleanup.sql`).

---

## Part G: Troubleshooting

### On your computer (Part B)

| What you see | What to do |
|---|---|
| `command not found` / `not recognised` | Close the terminal and open a new one. If it still fails, reinstall Node.js or Git |
| `npm install` fails with a red error | Check your internet. Check that Node is version 22 or newer (`node --version`). Try again |
| `Port 3000 is already in use` | Another program is using it. Close other terminals running Anvinia, or restart the computer |
| The page is blank or shows an error | Look at the terminal for the error. Stop with **Ctrl + C**, then run `npm run dev` again |
| I want to wipe the demo data | Stop Anvinia, delete the `.data` folder, then run `npm run db:seed` |

### Online (Parts C and D)

| What you see | What to do |
|---|---|
| **No sign-in email** | Check spam. Check `ALLOWED_EMAILS` has your exact address. Wait a few minutes. Supabase's free sender is slow |
| **Email has a link but no code** | Do step 2.8 |
| **"Email not allowed"** | Fix `ALLOWED_EMAILS` in Vercel, then **Redeploy** |
| **Sign-in goes to a wrong address or fails** | Recheck step 2.6 (Site URL and Redirect URL) |
| **Build failed on Vercel** | Open the failed deployment and read the red text near the bottom. Most often a variable name has a typo or is missing |
| **A section still says "not connected"** | Check the variable names are exactly right, then **Redeploy** |
| **No briefing arrives** | Check cron-job.org ran (its history), that your CRON_SECRET matches in both places, and your briefing time and timezone in **Settings** |
| **cron-job.org says 401 or "unauthorized"** | The header is wrong. It must be `Authorization` = `Bearer ` + CRON_SECRET with one space |
| **iPhone Shortcut: "network connection was lost"** | Use the `token` field in the body, not a header. A pasted header can hide a line break |
| **Knowledge items never finish** | Check `GEMINI_API_KEY`, `APP_URL`, and that Vercel allows 300-second functions |
| **I changed a variable but nothing changed** | You must **Redeploy** after any change |

### If you are really stuck
1. Write down **exactly** what you did and the **exact** error message you saw. (Take a screenshot, but make sure no secrets are showing.)
2. Ask the person who gave you Anvinia, or an adult who can help.

---

## Secrets: how to keep them safe

Secrets include: your database password and address, the Supabase keys, `INGEST_TOKEN`, `CRON_SECRET`, `GEMINI_API_KEY`, the GitHub token, the Discord webhook, Gmail items and the Apple app password.

**Do:**
- Keep them in a **private** file or a password manager.
- Paste them **only** into Vercel, GitHub secrets, Supabase or cron-job.org.
- If one leaks, **make a new one** and replace it everywhere. The old one stops working.

**Do not:**
- Post them in chats, videos, screenshots, emails or forums.
- Save them inside the code or commit them to GitHub.
- Share a screenshot of your Vercel variables page.

If you are unsure whether something is a secret, **treat it as one**.
