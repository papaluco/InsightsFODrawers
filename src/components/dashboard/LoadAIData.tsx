import { useMemo, useState } from 'react';
import styles from './LoadAiData.module.css';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  cleanHtmlFromMarkdown,
  extractFirstHeading,
  sanitizeAiHtml,
  stripFirstHeading,
} from './loadAiDataHtml';
import { useBlockStreaming } from './useBlockStreaming';

// S: Single responsibility — parses sanitized HTML into top-level semantic blocks.
// Each block is a complete DOM element, ensuring styles apply on first render with no flash.
const parseHtmlBlocks = (html: string): string[] => {
  const t = document.createElement('template');
  t.innerHTML = html;
  return Array.from(t.content.childNodes)
    .filter(
      (n) =>
        n.nodeType === Node.ELEMENT_NODE ||
        (n.nodeType === Node.TEXT_NODE && n.textContent?.trim())
    )
    .map((n) =>
      n.nodeType === Node.ELEMENT_NODE ? (n as Element).outerHTML : n.textContent || ''
    );
};

// S: Pure presentational — only responsible for rendering sanitized HTML in a styled div.
// I: Accepts only what it needs — no awareness of streaming, accordion, or heading logic.
const HtmlContent = ({ html }: { html: string }) => (
  <div className={styles.htmlContent} dangerouslySetInnerHTML={{ __html: html }} />
);

// S: Pure presentational — only responsible for the accordion UI around sanitized HTML.
// I: Accepts only `html` — extracts heading and body itself; callers don't manage that split.
const AccordionHtmlContent = ({ html }: { html: string }) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const heading = useMemo(() => extractFirstHeading(html), [html]);
  const body = useMemo(() => stripFirstHeading(html), [html]);

  return (
    <details
      className={styles.accordion}
      open={isExpanded}
      onToggle={(e) => setIsExpanded((e.target as HTMLDetailsElement).open)}
    >
      <summary className="flex items-center justify-between p-4 cursor-pointer hover:bg-indigo-50 transition-colors rounded-t-lg">
        <h2 className="text-lg font-semibold text-gray-900">{heading}</h2>
        {isExpanded ? (
          <ChevronUp className="w-5 h-5 text-indigo-600" />
        ) : (
          <ChevronDown className="w-5 h-5 text-indigo-600" />
        )}
      </summary>
      <div
        className={`${styles.htmlContent} px-4 pb-4 mt-1 bg-white rounded-b-lg`}
        dangerouslySetInnerHTML={{ __html: body }}
      />
    </details>
  );
};

// S: Thin orchestrator — prepares sanitized blocks and selects the display mode.
// O: Adding a new display mode means adding a new sub-component, not modifying this one.
// D: Depends on the useBlockStreaming abstraction, not on interval/timer internals.
const LoadAIData = ({
  text,
  useFullText = false,
  withAccordion = false,
}: {
  text: string;
  useFullText?: boolean;
  withAccordion?: boolean;
}) => {
  const sanitizedFullHtml = useMemo(
    () => sanitizeAiHtml(cleanHtmlFromMarkdown(text ?? '')),
    [text]
  );
  const blocks = useMemo(() => parseHtmlBlocks(sanitizedFullHtml), [sanitizedFullHtml]);

  // Tables are multi-row structures that must render all-at-once — streaming them
  // block-by-block causes the table block to never appear due to interval timing.
  const hasTable = sanitizedFullHtml.includes('<table') || sanitizedFullHtml.includes('<svg');
  const displayHtml = useBlockStreaming(blocks, sanitizedFullHtml, useFullText || hasTable);

  return withAccordion
    ? <AccordionHtmlContent html={displayHtml} />
    : <HtmlContent html={displayHtml} />;
};

export default LoadAIData;
