import { useMemo, type ReactNode } from "react";
import type { FeedItem } from "@/lib/types";
import { sanitizeItemHtml, textParagraphs } from "./sanitize";

function isBlank(html: string): boolean {
  if (/<img\s/i.test(html)) return false;
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;|\s/g, "") === "";
}

const PROSE = "item-prose";

export function ItemBody({ item, empty }: { item: Pick<FeedItem, "contentHtml" | "contentText">; empty: ReactNode }) {
  const markup = useMemo(() => {
    const html = sanitizeItemHtml(item.contentHtml);
    return html === null ? null : { __html: html };
  }, [item.contentHtml]);

  if (markup === null) {
    const paragraphs = textParagraphs(item.contentText);
    if (paragraphs.length === 0) return <>{empty}</>;
    return (
      <div className={PROSE}>
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    );
  }

  if (isBlank(markup.__html)) return <>{empty}</>;
  return <div className={PROSE} dangerouslySetInnerHTML={markup} />;
}
