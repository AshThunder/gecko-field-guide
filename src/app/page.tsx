import { fetchAtlasSnapshot } from "@/lib/coingecko";
import type { AtlasSnapshotResponse } from "@/lib/types";
import { AtlasClient } from "@/components/atlas/AtlasClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let initialSnapshot: AtlasSnapshotResponse | null = null;

  try {
    initialSnapshot = await fetchAtlasSnapshot();
  } catch {
    initialSnapshot = null;
  }

  return <AtlasClient initialSnapshot={initialSnapshot} />;
}
