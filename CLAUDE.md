# Working on Anvinia

- After every change, add a dated entry at the top of `docs/CHANGELOG.md` in plain language (what the owner can now do, or what was fixed, plus any action they must take), and keep `README.md` (features and status) and `shortcuts/README.md` in step with the code.
- Database changes need both a drizzle migration (`npm run db:generate`) and a rerunnable SQL file in `docs/migrations/` that the owner runs in the Supabase SQL editor.
- Run `npm test` and `npm run build` before pushing.
