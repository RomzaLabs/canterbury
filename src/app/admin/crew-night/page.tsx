import { Suspense } from "react";
import { AnnounceScreen } from "@/components/announce/announce-screen";

/**
 * The announce page. Everything on it depends on who is asking and on the
 * nights so far, so all of it streams in behind <Suspense>, and only the
 * header and footer are in the prerendered shell. The empty <main> holds the
 * footer at the bottom until the screen arrives.
 */
export default function AnnouncePage() {
  return (
    <Suspense fallback={<main className="flex-1" />}>
      <AnnounceScreen />
    </Suspense>
  );
}
