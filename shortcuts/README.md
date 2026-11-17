# iOS Shortcuts recipes

Apple doesn't offer a web API for Wallet or Health, so your iPhone sends the data to the app instead.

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

Duplicates (the same purchase sent twice) are ignored.

---

## 2. Apple Health → Health page (steps, workouts, weight, body fat, BMI)

**Xiaomi:** in **Mi Fitness** (or Zepp Life), go to Profile → Add accounts → Apple Health and allow all categories. Band and scale data then reach this Shortcut through Apple Health.

**Trigger:** Automation → **Time of Day** 23:30 daily → *Run Immediately*.

**Actions** (each "Find Health Samples" is followed by the step shown, then **Set Variable**):

| Variable | Find Health Samples where… | Then |
|---|---|---|
| `steps` | Type *Steps*, Start Date *is today* | Calculate Statistics → Sum |
| `kcal` | Type *Active Energy*, Start Date *is today* | Calculate Statistics → Sum |
| `weight` | Type *Weight*, sorted by Start Date *Latest First*, Limit 1 | (none) |
| `fat` | Type *Body Fat Percentage*, Latest First, Limit 1 | (none) |
| `bmi` | Type *Body Mass Index*, Latest First, Limit 1 | (none) |

Workouts (optional): **Find Health Samples** where Type *Workouts*, Start Date *is today*. Then **Repeat with Each**:
- **Dictionary** with `type` = Repeat Item → *Workout Type*, `durationMin` = Repeat Item → *Duration* (in minutes), `kcal` = Repeat Item → *Active Energy*
- **Add to Variable** `workouts`

Last action, **Get Contents of URL** `https://anvinia.vercel.app/api/ingest/health`, POST, JSON body:

| Key | Type | Value |
|---|---|---|
| `token` | Text | your `INGEST_TOKEN` |
| `steps` | Number | steps |
| `activeKcal` | Number | kcal |
| `weightKg` | Number | weight |
| `bodyFatPct` | Number | fat |
| `bmi` | Number | bmi |
| `workouts` | Array | workouts |

Notes:
- Numbers may be sent as text; units like "kg" or "%" are stripped. Body fat as 0.213 or 21.3 both mean 21.3 %.
- Fields you leave out are not cleared, so a separate scale Shortcut can send only weight, body fat and BMI.
- The same workout (type and duration) sent twice on one day is stored once.
- `sleepMin` and `restingHr` are also accepted.

---

### Testing from a terminal
```bash
curl -X POST https://anvinia.vercel.app/api/ingest/transaction \
  -H "Authorization: Bearer $INGEST_TOKEN" -H "Content-Type: application/json" \
  -d '{"amount":"4.50","merchant":"Coffee"}'
```
