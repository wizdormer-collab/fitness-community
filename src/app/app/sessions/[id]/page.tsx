import { notFound } from "next/navigation";
import { sessionById } from "@/lib/selectors";
import { SessionDetail } from "@/components/session-detail";

export default async function SessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // Hosted sessions live in client-side state only, so they cannot resolve
  // here — pass them through and let SessionDetail settle it (it renders a
  // real not-found state if the store has no such session, e.g. after a
  // reset). Everything else must be a real seed session or it 404s, exactly
  // as before.
  if (!sessionById(id) && !id.startsWith("host-")) notFound();
  return <SessionDetail id={id} />;
}
