import ActivityDetailClient from "@/components/ActivityDetailClient";

export const dynamic = "force-dynamic";

export default async function ActivityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ActivityDetailClient activityId={id} />;
}
