import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Empty, PageHeader } from "@/components/ui";
import { ReviewCard } from "@/components/knowledge/ReviewCard";
import { getReviewCards } from "@/lib/modules/knowledge/queries";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  const cards = await getReviewCards();
  return (
    <>
      <Link href="/knowledge" className="btn btn-ghost mb-4"><ArrowLeft size={16} aria-hidden /> Knowledge</Link>
      <PageHeader title="Review" />
      {cards.length ? <ReviewCard cards={cards} /> : <Empty>Nothing due</Empty>}
    </>
  );
}
