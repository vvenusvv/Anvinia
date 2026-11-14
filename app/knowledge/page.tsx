import { Card, PageHeader } from "@/components/ui";

export default function KnowledgePage() {
  return (
    <>
      <PageHeader title="Knowledge" subtitle="Validate & organise notes, generate quizzes." />
      <Card>
        <p className="text-sm text-ink-2">This module is planned for Phase 3. You&apos;ll be able to:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-2">
          <li>Paste notes or import Markdown from your Obsidian vault</li>
          <li>Have Claude flag doubtful claims, suggest tags and group notes into topics</li>
          <li>Generate quizzes from notes and resurface weak topics with spaced repetition</li>
        </ul>
      </Card>
    </>
  );
}
