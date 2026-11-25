import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { NoteEditor } from "@/components/NoteEditor";
import { getDb, schema } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) notFound();
  const db = await getDb();
  const [note] = await db.select().from(schema.notes).where(eq(schema.notes.id, n));
  if (!note) notFound();
  return <NoteEditor key={note.id} id={note.id} body={note.body} pinned={note.pinned} />;
}
