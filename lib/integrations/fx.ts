import { round } from "@/lib/modules/finance/logic";

/** Units of each currency per 1 `base`, e.g. ratesFrom("USD").JPY ≈ 155. Empty on failure. */
export async function ratesFrom(base: string): Promise<Record<string, number>> {
  try {
    // open.er-api.com: free, no key, ~160 currencies (the ECB set lacks TWD and others), updated daily.
    const res = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`, {
      next: { revalidate: 6 * 3600 }, signal: AbortSignal.timeout(5000),
    });
    const j = await res.json();
    return j.result === "success" ? j.rates : {};
  } catch {
    return {};
  }
}

export type Convert = (amount: string | number, currency: string | null | undefined) => number | null;

/** Converts into `home` with the given rates; null when the rate is unknown. */
export function converter(home: string, rates: Record<string, number>): Convert {
  return (amount, currency) => {
    if (!currency || currency === home) return Number(amount);
    const r = rates[currency];
    return r ? round(Number(amount) / r) : null;
  };
}

/** Converter for these rows' currencies; only calls the rate service if one is foreign. */
export async function converterFor(home: string, currencies: (string | null)[]): Promise<Convert> {
  const foreign = currencies.some((c) => c && c !== home);
  return converter(home, foreign ? await ratesFrom(home) : {});
}
