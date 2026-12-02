import { notFound } from "next/navigation";
import { AgniApp } from "@/components/agni/AgniApp";
import { viewFromPath } from "@/lib/view-routes";

export default async function AgniSectionPage({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const { path } = await params;
  const pathname = `/${path.map(encodeURIComponent).join("/")}`;
  if (!viewFromPath(pathname)) notFound();
  return <AgniApp initialPath={pathname} />;
}
