"use client";
import { useActionState } from "react";
import { uploadStatement } from "@/app/actions";

export function StatementUpload() {
  const [state, action, pending] = useActionState(uploadStatement, null);
  return (
    <form action={action} className="space-y-3">
      <input type="file" name="file" accept=".csv,.pdf,text/csv,application/pdf" className="field py-2" required />
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <label className="flex items-center gap-1.5"><input type="checkbox" name="monthFirst" /> Dates are month-first (US)</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" name="positiveIsExpense" /> Positive amounts are purchases (credit card)</label>
      </div>
      <button className="btn" disabled={pending}>{pending ? "Reading statement…" : "Upload & match"}</button>
      {state && <p className={`text-sm ${state.ok ? "text-income" : "text-expense"}`}>{state.message}</p>}
    </form>
  );
}
