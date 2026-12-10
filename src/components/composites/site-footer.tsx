import Link from "next/link";
import { repoUrl, skillVersion } from "@/lib/site";
import { Wrap } from "./wrap";

export function SiteFooter() {
  return (
    <Wrap>
      <footer className="mt-10 flex flex-wrap justify-between gap-6 border-t pt-10 pb-18 text-[13px] text-muted-foreground">
        <span>Liquid Glass Design · MIT · v{skillVersion}</span>
        <nav aria-label="Footer" className="flex flex-wrap gap-4.5">
          <a href={repoUrl}>GitHub</a>
          <Link href="/docs/">Docs</Link>
          <a href={`${repoUrl}/blob/main/LICENSE`}>License</a>
        </nav>
      </footer>
    </Wrap>
  );
}
