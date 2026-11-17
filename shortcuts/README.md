# iOS Shortcuts recipes

Apple doesn't offer a web API for Wallet, Health or Reminders, so your iPhone sends the data to the app instead.

**Every recipe uses the same request.** The **Get Contents of URL** action is set up as:
- **Method:** POST
- **Headers:** none
- **Request Body:** JSON, with a Text field `token` = your `INGEST_TOKEN`, plus the fields below

An `Authorization: Bearer <INGEST_TOKEN>` header also works. But a token pasted into a Shortcuts header can carry an invisible line break, and iOS then fails with "The network connection was lost". The `token` field doesn't have that problem.

The URLs below use `https://anvinia.vercel.app`. Change them if your `APP_URL` is different.

---

## 1. Wallet / Apple Pay → transaction (automatic)

**Trigger:** Shortcuts → Automation → New → **Transaction**. Pick your cards, choose *Run Immediately*, and turn off *Notify When Run* if you prefer.

**Actions:**
1. **Get Contents of URL** `https://anvinia.vercel.app/api/ingest/transaction` with this JSON body:

   | Key | Type | Value |
   |---|---|---|
   | `amount` | Text | *Shortcut Input → Amount* |
   | `merchant` | Text | *Shortcut Input → Merchant* |
   | `name` | Text | *Shortcut Input → Name* (card) |

`date` is optional and defaults to today in your timezone. You can also send:
- `"type": "income"` for refunds
- `"category": "Dining"`, which must match an existing category name
- `"currency": "JPY"` for a purchase in another currency (defaults to your Settings currency)

If the Wallet card name contains one of your cards' names or last 4 digits (Finance → Credit cards), the purchase is linked to that card.

Duplicates are ignored. If a statement upload later contains the same purchase, it is shown as "recorded" so it isn't counted twice.

---

## 2. Apple Health → daily stats (and Xiaomi)

**Xiaomi:** in the **Mi Fitness** (or Zepp Life) app, go to Profile → Add accounts → Apple Health and allow all categories. Your band's data then flows through this same Shortcut.

**Trigger:** Automation → **Time of Day** 23:30 daily → *Run Immediately*.

**Actions:**
1. **Find Health Samples** where *Type* is *Steps* and *Start Date* is *today*. Then **Calculate Statistics** → *Sum*, saved as `steps`.
2. **Find Health Samples** where *Type* is *Sleep Analysis*, the value is *Asleep (any)* and the start is in the last 1 day. Sum the *Duration* in minutes, saved as `sleep`.
3. **Find Health Samples** where *Type* is *Resting Heart Rate*, today, limit 1, saved as `rhr`.
4. **Find Health Samples** where *Type* is *Active Energy*, today. Sum them, saved as `kcal`.
5. **Get Contents of URL** `https://anvinia.vercel.app/api/ingest/health` with this JSON body:
   ```json
   { "steps": steps, "sleepMin": sleep, "restingHr": rhr, "activeKcal": kcal }
   ```
   Optionally add a `workouts` array:
   ```json
   [{ "type": "Running", "durationMin": 32, "kcal": 340 }]
   ```
   To build it, use **Find Workouts** (today) and a *Repeat with Each* loop.

Numbers may be sent as text, and commas and units are stripped.

**Easier option:** the *Health Auto Export* app can POST JSON on a schedule. Its format is different, so it would need a small adapter route. Ask if you want one.

---

## 3. Apple Reminders → dashboard + briefing

**Trigger:** Automation → **Time of Day** every morning before your briefing time (e.g. 07:00). You can also add a second automation for midday.

**Actions:**
1. **Find Reminders** where *Is Not Completed*, saved as `items`.
2. **Repeat with Each** `items`:
   - **Dictionary** with:
     - `title` = *Repeat Item → Title*
     - `due` = *Repeat Item → Due Date* (Format Date → ISO 8601)
     - `list` = *Repeat Item → List*
   - **Add to Variable** `list`
3. **Get Contents of URL** `https://anvinia.vercel.app/api/ingest/reminders` with JSON body `{ "reminders": list }`. Set the key type to *Array* and the value to the variable `list`.

The app treats this as a snapshot: Apple reminders missing from the list are marked done.

---

### Testing from a terminal
```bash
curl -X POST https://anvinia.vercel.app/api/ingest/transaction \
  -H "Authorization: Bearer $INGEST_TOKEN" -H "Content-Type: application/json" \
  -d '{"amount":"4.50","merchant":"Coffee"}'
```
