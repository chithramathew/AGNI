// AGNI — markdown renderer with fire-theme typography.

"use client";

import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";

export function Markdown({ content, className }: { content: string; className?: string }) {
  return (
    <div className={cn("space-y-3 text-[15px] leading-relaxed", className)}>
      <ReactMarkdown
        components={{
          h1: (p) => <h1 className="text-2xl font-bold tracking-tight pt-2 agni-gradient-text" {...p} />,
          h2: (p) => (
            <h2 className="text-lg font-bold tracking-tight pt-3 flex items-center gap-2" {...p}>
              <span aria-hidden className="inline-block size-1.5 rounded-full bg-primary" />
              {p.children}
            </h2>
          ),
          h3: (p) => <h3 className="text-base font-semibold pt-2 text-primary" {...p} />,
          p: (p) => <p className="text-muted-foreground" {...p} />,
          ul: (p) => <ul className="list-disc pl-5 space-y-1.5 text-muted-foreground marker:text-primary" {...p} />,
          ol: (p) => <ol className="list-decimal pl-5 space-y-1.5 text-muted-foreground marker:text-primary marker:font-bold" {...p} />,
          li: (p) => <li className="leading-relaxed" {...p} />,
          strong: (p) => <strong className="font-semibold text-foreground" {...p} />,
          code: (p) => (
            <code className="rounded bg-secondary px-1.5 py-0.5 text-[13px] font-mono text-primary" {...p} />
          ),
          pre: (p) => (
            <pre className="overflow-x-auto rounded-xl bg-secondary p-4 text-[13px] font-mono" {...p} />
          ),
          blockquote: (p) => (
            <blockquote className="border-l-4 border-primary/50 pl-4 italic text-muted-foreground" {...p} />
          ),
          hr: () => <hr className="border-border" />,
          a: (p) => <a className="text-primary underline underline-offset-2" target="_blank" rel="noreferrer" {...p} />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
