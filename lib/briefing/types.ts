import type { Weather } from "@/lib/integrations/weather";
import type { UnreadMail } from "@/lib/integrations/gmail";
import type { AgendaItem } from "@/lib/modules/agenda";

export type Briefing = {
  date: string;
  generatedAt: string;
  timezone: string;
  locale: string;
  currency: string;
  city: string;
  weather: Weather | null;
  events: AgendaItem[];
  reminders: AgendaItem[];
  bills: AgendaItem[];
  repayment: { total: number; dueToDate: number; upcoming: number } | null;
  news: { highlight: string | null; items: { title: string; url: string; source: string; summary: string | null }[] } | null;
  mail: UnreadMail | null;
  habits: { name: string; emoji: string; streak: number; done: boolean }[];
  cardsDue: number;
  errors: string[];
};
