import type { Metadata } from "next";
import { loadApplicationReview } from "@/controllers/applications";
import { ApplicationReviewView } from "@/views/application-review-view";

export const metadata: Metadata = { title: "Review application" };
export const instant = false;

export default async function ApplicationReviewPage({ params }: { params: Promise<{ id: string }> }) {
  return <ApplicationReviewView {...await loadApplicationReview((await params).id)} />;
}
