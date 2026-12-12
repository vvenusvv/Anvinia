# iOS Shortcuts recipes

Apple doesn't offer a web API for Wallet or Health, so your iPhone sends the data to the app instead.

**Every recipe uses the same request.** The **Get Contents of URL** action is set up as:
- **Method:** POST
- **Headers:** none
- **Request Body:** JSON, with a Text field `token` = your `INGEST_TOKEN`, plus the fields below

An `Authorization: Bearer <INGEST_TOKEN>` header also works. But a token pasted into a Shortcuts header can carry an invisible line break, and iOS then fails with "The network connection was lost". The `token` field doesn't have that problem.

The URLs below use `https://your-app.vercel.app`. Change them if your `APP_URL` is different.

---

## 1. Wallet / Apple Pay → transaction + category picker (automatic)

**Trigger:** Shortcuts → Automation → New → **Transaction** (*When I tap any card*). Pick your cards, choose *Run Immediately*.

**Actions:**
1. **Get Contents of URL** `https://your-app.vercel.app/api/ingest/transaction`, POST, JSON body:

   | Key | Type | Value |
   |---|---|---|
   | `token` | Text | your `INGEST_TOKEN` |
   | `amount` | Text | *Shortcut Input → Amount* |
   | `merchant` | Text | *Shortcut Input → Merchant* |
   | `name` | Text | *Shortcut Input → Name* (card) |
   | `cardNumber` | Text | the card's number or last 4 digits (type it; Shortcuts doesn't provide it). Use one automation per card if you have several. Optional. |

   The reply looks like:
   ```json
   { "ok": true, "id": 42, "duplicate": false,
     "transaction": { "id": 42, "date": "2026-11-18", "type": "expense", "amount": 45.5, "currency": "HKD", "merchant": "Pacific Coffee", "card": "Visa ·4242" },
     "prompt": "HK$45.50 · Pacific Coffee · Visa",
     "categories": ["Dining", "Groceries", "Transport"] }
   ```
2. **Get Dictionary Value** → key `categories` from *Contents of URL*.
3. **Choose from List** → the dictionary value. Tap the action's arrow and set **Prompt** to *Contents of URL → prompt* (Get Dictionary Value `prompt`).
4. **Get Dictionary Value** → key `id` from *Contents of URL*.
5. **Get Contents of URL** `https://your-app.vercel.app/api/ingest/transaction/category`, POST, JSON body:

   | Key | Type | Value |
   |---|---|---|
   | `token` | Text | your `INGEST_TOKEN` |
   | `id` | Text | the `id` value from step 4 |
   | `category` | Text | *Chosen Item* |

Notes:
- The card is linked by `cardNumber` first, then by the Wallet card name containing a card's name or last 4 digits (Finance → Credit cards).
- `date` is optional and defaults to today. You can also send `"type": "income"` for refunds, `"category": "Dining"` to skip the picker, and `"currency": "JPY"` for a foreign purchase.
- The same purchase sent twice is stored once; the reply still returns its `id`.
- A Run Immediately automation can't open the picker on its own screen: iOS shows it as a notification. Tap it to choose. If you ignore it, the purchase is saved without a category.

## 1b. Apple Pay inside apps and websites → "Log payment" (by hand)

iOS only runs the Transaction automation when you **tap** a card at a terminal. Apple Pay inside an app or on a website does not trigger any automation, so log those with a regular Shortcut (add it to the Home Screen, or to Back Tap in Settings → Accessibility → Touch → Back Tap):

1. **Ask for Input** (Number): "Amount" → Set Variable `amount`.
2. **Ask for Input** (Text): "Merchant" → Set Variable `merchant`.
3. **Choose from Menu** with your cards (e.g. "Visa", "Mox"); in each branch, **Text** with that card's last 4 digits → Set Variable `card`.
4. Then the same steps as recipe 1, with `amount`, `merchant` and `cardNumber` = the variables above.

---|---|---|
   | `amount` | Text | *Shortcut Input → Amount* |
   | `merchant` | Text | *Shortcut Input → Merchant* |
   | `name` | Text | *Shortcut Input → Name* (card) |

`date` is optional and defaults to today in your timezone. You can also send:
- `"type": "income"` for refunds
- `"category": "Dining"`, which must match an existing category name
- `"currency": "JPY"` for a purchase in another currency (defaults to your Settings currency)

If the Wallet card name contains one of your cards' names or last 4 digits (Finance → Credit cards), the purchase is linked to that card.

Duplicates (the same purchase sent twice within the same minute) are ignored. The same amount at the same shop later in the day is saved as a new purchase.

---

## 2. Apple Health → Health page (steps, exercise minutes, total kcal, weight, body fat, BMI)

**Sources:** each night the Shortcut sends the Watch's and the iPhone's numbers side by side, and the app keeps one device for the day: **whichever recorded more steps**, the same rule as the history importer (§2c). A day you wore the Watch takes the Watch; a day without it (or with it on for only an hour) takes the iPhone. If the chosen device has no figure for something, the other device's figure is used. For the smart scale, let its app (e.g. Mi Fitness) write weight, body fat and BMI to Apple Health.

**Why not add everything up:** the Health app shows one number per time slice by picking a source. *Find Health Samples → Calculate Statistics → Sum* adds every sample from every source, so with iPhone and Watch both recording, steps came out about 1.9× what Health shows. Filtering each find to one source avoids that.

**Your two source names.** In the Health app, open Browse → Steps → Data Sources & Access. The Watch is listed by its name (e.g. *Alex's Apple Watch*) and the iPhone by the phone's name, which can be an emoji such as 🧝. Those are the two names you pick in the **Source** filter below.

**Trigger:** Automation → **Time of Day** 23:30 daily → *Run Immediately*.

**Actions.** Each row is one **Find Health Samples** action with *Start Date is today*, plus the filter shown, then the step shown, then **Set Variable** with the name in the first column. To add the Source filter: tap **Add Filter**, change the new filter's first word to **Source**, tap the value and pick the device from the list.

| Variable | Find Health Samples where… | Then |
|---|---|---|
| `watchSteps` | Type *Steps*, **Source is *your Watch*** | Calculate Statistics → Sum |
| `iphoneSteps` | Type *Steps*, **Source is *your iPhone*** | Calculate Statistics → Sum |
| `watchExercise` | Type *運動分鐘 (Exercise Minutes)*, Source is *your Watch* | Calculate Statistics → Sum |
| `iphoneExercise` | Type *運動分鐘 (Exercise Minutes)*, Source is *your iPhone* | Calculate Statistics → Sum |
| `watchActive` | Type *Active Energy*, Source is *your Watch* | Calculate Statistics → Sum |
| `iphoneActive` | Type *Active Energy*, Source is *your iPhone* | Calculate Statistics → Sum |
| `watchResting` | Type *Resting Energy*, Source is *your Watch* | Calculate Statistics → Sum |
| `iphoneResting` | Type *Resting Energy*, Source is *your iPhone* | Calculate Statistics → Sum |
| `weight` | Type *Weight*, Latest First, Limit 1 | (none) |
| `fat` | Type *Body Fat Percentage*, Latest First, Limit 1 | (none) |
| `bmi` | Type *Body Mass Index*, Latest First, Limit 1 | (none) |

Quickest way to build it: make the Watch row, then long-press it → **Duplicate**, and change only the Source on the copy. No **Calculate** step for total kcal any more: the app adds active + resting for the chosen device itself.

Last action, **Get Contents of URL** `https://your-app.vercel.app/api/ingest/health`, POST, JSON body:

| Key | Type | Value |
|---|---|---|
| `token` | Text | your `INGEST_TOKEN` |
| `watchSteps` | Number | watchSteps |
| `iphoneSteps` | Number | iphoneSteps |
| `watchExerciseMin` | Number | watchExercise |
| `iphoneExerciseMin` | Number | iphoneExercise |
| `watchActiveKcal` | Number | watchActive |
| `iphoneActiveKcal` | Number | iphoneActive |
| `watchRestingKcal` | Number | watchResting |
| `iphoneRestingKcal` | Number | iphoneResting |
| `weightKg` | Number | weight |
| `bodyFatPct` | Number | fat |
| `bmi` | Number | bmi |

The reply says which device was kept, e.g. `{"ok":true,"date":"2026-12-12","source":"watch","saved":["steps","activeKcal","exerciseMin"]}`. Add **Show Notification** with *Contents of URL* if you want to see it.

**Older single-source Shortcut.** Sending plain `steps`, `exerciseMin` and `activeKcal` (the total: resting + active) still works and is saved as sent. If a request has both kinds, the per-device fields win.

Notes:
- Numbers may be sent as text; units like "kg" or "%" are stripped. Body fat as 0.213 or 21.3 both mean 21.3 %.
- Fields you leave out are not cleared, so a separate scale Shortcut can send only weight, body fat and BMI.
- Workouts can't be sent: Shortcuts' Find Health Samples has no Workouts (體能訓練) type. The daily exercise minutes stand in for them.
- "Start Date *is today*" on the scale rows matters: without it, every night re-sends your last weigh-in as if you weighed yourself that day.

**If the 23:30 automation stops running** (running the Shortcut by hand still works):
- Open Shortcuts → Automation and check it's still there, still on, and set to *Run Immediately* with *Notify When Run* off. iOS updates sometimes switch it back to *Ask Before Running*.
- Health data is locked while the iPhone is locked. If the phone is locked at 23:30, the Health steps can fail or find nothing. Moving the time to when you usually still use the phone helps.
- To fill in a missed night, use recipe 2b.

## 2b. Apple Health → send a chosen day (by hand)

Sends the same values as recipe 2, for a day you pick. If you just tap **Done**, it sends yesterday. Sending a day again overwrites it, so it's safe to re-run.

**Actions:**
1. **Adjust Date**: subtract 1 day from *Current Date* → Set Variable `yesterday`.
2. **Ask for Input**: Input Type *Date*, Prompt "Which day?", Default Date `yesterday`.
3. **Format Date**: *Provided Input*, Date Format *Custom* `yyyy-MM-dd`, Time Format *None* → Set Variable `day`.
4. **Date**: type `day` then ` 00:00` → Set Variable `start`.
5. **Date**: type `day` then ` 23:59:59` → Set Variable `end`.
6. The eleven **Find Health Samples** rows from recipe 2 (with the same Source filters), with **Start Date *is between* `start` and `end`** instead of *is today*.
7. **Get Contents of URL**: the same as recipe 2, plus one more key:

   | Key | Type | Value |
   |---|---|---|
   | `date` | Text | `day` |

8. **Show Notification** with *Contents of URL* (optional). The reply looks like `{"ok":true,"date":"2026-11-22","source":"iphone","saved":["steps","activeKcal","exerciseMin"]}`.

## 2c. Apple Health → your whole history at once (from a computer)

Not a Shortcut: a one-off import of every past day from the Health app's export, run on a computer.

1. On the iPhone: **Health → your picture (top right) → Export All Health Data → Export**, and send the zip to your computer (AirDrop works). A few years of Watch data can be several GB.
2. Unzip it. You need `apple_health_export/export.xml`.
3. In the Anvinia folder (after `npm install`), with `APP_URL` and `INGEST_TOKEN` set (in `.env.local` or the shell), look first:

   ```sh
   npm run health:import -- ~/Downloads/apple_health_export/export.xml --dry-run > days.tsv
   ```

   It prints one line per day (date, source, steps, exercise minutes, total kcal, weight, body fat, BMI) and sends nothing.
4. Then send it: the same command without `--dry-run`. Add `--from 2024-01-01` and/or `--to 2024-12-31` for only some days, `--no-body` to leave weight, body fat and BMI out, or `--url https://…` instead of `APP_URL`.

How each day is worked out:
- **One device per day.** Steps, exercise minutes and active + resting energy all come from whichever device recorded more steps that day, the Watch or the iPhone. A day you wore the Watch takes the Watch; a day without it (or with it on for only an hour) takes the iPhone. If the chosen device has no figure for something (the iPhone records no exercise minutes), the other device's figure is used. Other apps' activity is left out, and the script lists them. A record with no device (newer iPhones write exercise minutes that way, under the phone's name) counts for the device that name was seen with elsewhere in the export.
- **Total kcal** is active + resting, as in recipe 2.
- **Weight, body fat and BMI** are the day's latest reading from any source (e.g. your scale's app).
- **The day** is the local date the record started on, in the time zone you were in.
- It sends the same fields as recipe 2 to `/api/ingest/health`, 400 days per request. A day sent again is overwritten, and fields with no data that day are left as they are, so re-running is safe. The nightly Shortcut (recipe 2) uses the same one-device rule, so imported days and new days match.

## 3. Share to Anvinia Knowledge (Share Sheet)

Share a YouTube video, an Apple Podcasts episode, a web page or a piece of text to Anvinia, and it makes a transcript, summary and key points in the background. Spotify links aren't supported. Files (PDF or text, up to 4 MB) are uploaded from the Knowledge page, not from here.

**Trigger:** a regular Shortcut with **Show in Share Sheet** on, **Share Sheet Input** set to *URLs* and *Text*.

**Actions:**
1. **Get Contents of URL** `https://your-app.vercel.app/api/ingest/knowledge`, POST, with a header `Authorization` = `Bearer ` followed by your `INGEST_TOKEN` (or the `token` field below, which avoids the invisible line break problem), Request Body JSON:

   | Key | Type | Value |
   |---|---|---|
   | `url` | Text | *Shortcut Input* (for a link) |
   | `token` | Text | your `INGEST_TOKEN` (instead of the header) |

   For shared text, send `text` instead of `url` (and an optional `title`):

   | Key | Type | Value |
   |---|---|---|
   | `text` | Text | *Shortcut Input* |
   | `title` | Text | optional name for it |

   Use **If** *Shortcut Input* **is** *URL* to pick which body to send, or make two Shortcuts.
2. **Get Dictionary Value** → key `title` from *Contents of URL*.
3. **Show Notification** with that title (for example "Queued: Why we sleep"). The reply looks like `{"id":3,"title":"Why we sleep","status":"queued"}`.

Notes:
- Sending the same link twice doesn't make a second copy.
- The transcript takes a few minutes. Watch its progress on the Knowledge page; failed sources have a Retry button.

---

### Testing from a terminal
```bash
curl -X POST https://your-app.vercel.app/api/ingest/transaction \
  -H "Authorization: Bearer $INGEST_TOKEN" -H "Content-Type: application/json" \
  -d '{"amount":"4.50","merchant":"Coffee"}'

curl -X POST https://your-app.vercel.app/api/ingest/knowledge \
  -H "Authorization: Bearer $INGEST_TOKEN" -H "Content-Type: application/json" \
  -d '{"url":"https://www.youtube.com/watch?v=dQw4w9WgXcQ"}'
```
