# iOS Shortcuts recipes

Apple doesn't offer a web API for Wallet or Health, so your iPhone sends the data to the app instead.

**Every recipe uses the same request.** The **Get Contents of URL** action is set up as:
- **Method:** POST
- **Headers:** none
- **Request Body:** JSON, with a Text field `token` = your `INGEST_TOKEN`, plus the fields below

An `Authorization: Bearer <INGEST_TOKEN>` header also works. But a token pasted into a Shortcuts header can carry an invisible line break, and iOS then fails with "The network connection was lost". The `token` field doesn't have that problem.

The URLs below use `https://anvinia.vercel.app`. Change them if your `APP_URL` is different.

---

## 1. Wallet / Apple Pay → transaction + category picker (automatic)

**Trigger:** Shortcuts → Automation → New → **Transaction** (*When I tap any card*). Pick your cards, choose *Run Immediately*.

**Actions:**
1. **Get Contents of URL** `https://anvinia.vercel.app/api/ingest/transaction`, POST, JSON body:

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
5. **Get Contents of URL** `https://anvinia.vercel.app/api/ingest/transaction/category`, POST, JSON body:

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

Duplicates (the same purchase sent twice) are ignored.

---

## 2. Apple Health → Health page (steps, exercise minutes, active energy, weight, body fat, BMI)

**Sources:** steps, exercise minutes and active energy come from the Apple Watch. For the smart scale, let its app (e.g. Mi Fitness) write weight, body fat and BMI to Apple Health.

**Trigger:** Automation → **Time of Day** 23:30 daily → *Run Immediately*.

**Actions** (each "Find Health Samples" is followed by the step shown, then **Set Variable**):

| Variable | Find Health Samples where… | Then |
|---|---|---|
| `steps` | Type *Steps*, Start Date *is today* | Calculate Statistics → Sum |
| `exercise` | Type *運動分鐘 (Exercise Minutes)*, Start Date *is today* | Calculate Statistics → Sum |
| `kcal` | Type *Active Energy*, Start Date *is today* | Calculate Statistics → Sum |
| `weight` | Type *Weight*, Start Date *is today*, Latest First, Limit 1 | (none) |
| `fat` | Type *Body Fat Percentage*, Start Date *is today*, Latest First, Limit 1 | (none) |
| `bmi` | Type *Body Mass Index*, Start Date *is today*, Latest First, Limit 1 | (none) |

Last action, **Get Contents of URL** `https://anvinia.vercel.app/api/ingest/health`, POST, JSON body:

| Key | Type | Value |
|---|---|---|
| `token` | Text | your `INGEST_TOKEN` |
| `steps` | Number | steps |
| `exerciseMin` | Number | exercise |
| `activeKcal` | Number | kcal |
| `weightKg` | Number | weight |
| `bodyFatPct` | Number | fat |
| `bmi` | Number | bmi |

Notes:
- Numbers may be sent as text; units like "kg" or "%" are stripped. Body fat as 0.213 or 21.3 both mean 21.3 %.
- Fields you leave out are not cleared, so a separate scale Shortcut can send only weight, body fat and BMI.
- Workouts can't be sent: Shortcuts' Find Health Samples has no Workouts (體能訓練) type. The daily exercise minutes stand in for them.
- "Start Date *is today*" on the scale rows matters: without it, every night re-sends your last weigh-in as if you weighed yourself that day.

---

## 3. Health catch-up: one year of history (run once, by hand)

Fills the Health charts with the past year: exercise minutes and real weigh-ins, each on its own date. Run it once, after fixing §2 and running the scale clean-up SQL (`docs/migrations/2026-11-19-scale-copies.sql`). Don't run that SQL again afterwards.

1. New Shortcut, **文字 (Text)** with your `INGEST_TOKEN` → **設定變數 (Set Variable)** `token`.
2. **重複 (Repeat)** `365` times. Inside the loop:
   1. **調整日期 (Adjust Date)**: 目前日期 (Current Date), 減 (Subtract) *重複索引 (Repeat Index)* 天 (days) → **設定變數** `day`.
   2. **格式化日期 (Format Date)** `day`, 自訂 (Custom) `yyyy-MM-dd` → **設定變數** `date`.
   3. **辭典 (Dictionary)** with one key `date` (Text) = `date` → **設定變數** `entry`.
   4. **尋找健康狀況樣本 (Find Health Samples)**: Type *運動分鐘*, Start Date *is* `day` → **計算統計資料 (Calculate Statistics)** 總和 (Sum).
      **如果 (If)** the result 大於 (is greater than) 0: **設定辭典值 (Set Dictionary Value)** `exerciseMin` = the result in `entry` → **設定變數** `entry`.
   5. **尋找健康狀況樣本**: Type *Weight*, Start Date *is* `day`, Latest First, Limit 1.
      **如果** it 有任何值 (has any value): set `weightKg` in `entry` the same way.
   6. Repeat step 5 for *Body Fat Percentage* → `bodyFatPct` and *Body Mass Index* → `bmi`.
   7. **加入到變數 (Add to Variable)** `days` ← `entry`.
3. After the loop, **取得URL的內容 (Get Contents of URL)** `https://anvinia.vercel.app/api/ingest/health`, 方法 (Method) POST, 要求內文 (Request Body) JSON:

| Key | Type | Value |
|---|---|---|
| `token` | Text | token |
| `days` | 陣列 (Array) | days |

4. **顯示結果 (Show Result)**. Expected: `{"ok":true,"days":365}`.

Notes:
- If "Start Date *is*" isn't offered, use *is between* `day` and `day` + 1 day.
- Too slow, or the Shortcut stops? Run it in four parts: change `365` to `92` and subtract *Repeat Index + offset* days, with offset 0, 92, 184 and 276. Each part sends its own request.
- Running it again is harmless: each day's values are simply saved again.

---

### Testing from a terminal
```bash
curl -X POST https://anvinia.vercel.app/api/ingest/transaction \
  -H "Authorization: Bearer $INGEST_TOKEN" -H "Content-Type: application/json" \
  -d '{"amount":"4.50","merchant":"Coffee"}'
```
