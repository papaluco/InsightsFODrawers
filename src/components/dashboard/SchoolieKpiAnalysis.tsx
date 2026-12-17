import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { AlertCircle, CheckCircle2, Lightbulb, Sparkles } from 'lucide-react';
import { useStore } from '../../store/useStore';
import LoadAIData from './LoadAIData';
import { ProductFeedback } from '../reports/ProductFeedback';
import { cleanHtmlFromMarkdown, sanitizeAiHtml } from './loadAiDataHtml';
import styles from './LoadAiData.module.css';

type SectionKind = 'working' | 'attention' | 'recommendation';

interface ParsedAnalysis {
  title: string | null;
  summaryHtml: string;
  sections: Partial<Record<SectionKind, string>>;
}

// Section headings the KPI prompt is expected to produce, matched loosely so
// "What's Working", "What is working", "Needs Attention", "Recommendations" etc. all land.
const SECTION_PATTERNS: [SectionKind, RegExp][] = [
  ['working', /what.?s working|what is working|working well|strengths?/i],
  ['attention', /needs? attention|areas? (of|for) (concern|improvement)|concerns?/i],
  ['recommendation', /recommendations?|next steps?/i],
];

const matchSection = (text: string): SectionKind | null => {
  const trimmed = text.trim().replace(/[:\s]+$/, '');
  if (!trimmed || trimmed.length > 60) return null;
  return SECTION_PATTERNS.find(([, re]) => re.test(trimmed))?.[0] ?? null;
};

const isHeading = (el: Element) => /^H[1-6]$/.test(el.tagName);

// Inline colours from the model would fight the section palette, so drop them.
const stripStyles = (root: Element | DocumentFragment) =>
  root.querySelectorAll('[style]').forEach((n) => n.removeAttribute('style'));

const toHtml = (nodes: Node[]) => {
  const holder = document.createElement('div');
  nodes.forEach((n) => holder.appendChild(n.cloneNode(true)));
  stripStyles(holder);
  return holder.innerHTML.trim();
};

/**
 * Splits the prompt's HTML into title / summary / labelled sections. A section
 * starts at a heading (or a paragraph led by bold text) naming one of the
 * SECTION_PATTERNS and runs until the next heading.
 */
const parseAnalysis = (rawHtml: string): ParsedAnalysis => {
  const template = document.createElement('template');
  template.innerHTML = sanitizeAiHtml(cleanHtmlFromMarkdown(rawHtml));

  // Unwrap single wrapper containers (<div><section>…</section></div>).
  let container: ParentNode = template.content;
  for (;;) {
    const elements = Array.from(container.children);
    const onlyChild = elements.length === 1 ? elements[0] : null;
    if (onlyChild && /^(DIV|SECTION|ARTICLE|MAIN)$/.test(onlyChild.tagName)) container = onlyChild;
    else break;
  }

  const nodes = Array.from(container.childNodes).filter(
    (n) => n.nodeType === Node.ELEMENT_NODE || (n.nodeType === Node.TEXT_NODE && n.textContent?.trim()),
  );

  let title: string | null = null;
  const summary: Node[] = [];
  const sectionNodes: Partial<Record<SectionKind, Node[]>> = {};
  let current: SectionKind | null = null;
  let afterSections = false;

  for (const node of nodes) {
    const el = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : null;

    if (el && isHeading(el)) {
      const kind = matchSection(el.textContent ?? '');
      if (kind) {
        current = kind;
        sectionNodes[kind] = sectionNodes[kind] ?? [];
        continue;
      }
      if (title === null && !current) {
        title = el.textContent?.trim() || null;
        continue;
      }
      // Any other heading ends the current section.
      if (current) afterSections = true;
      current = null;
    }

    // "<p><strong>What's Working:</strong> text…</p>" — lead-in label plus body.
    const lead = el?.firstElementChild;
    if (el && el.tagName === 'P' && lead && /^(STRONG|B)$/.test(lead.tagName) && el.firstChild === lead) {
      const kind = matchSection(lead.textContent ?? '');
      if (kind) {
        current = kind;
        const body = el.cloneNode(true) as Element;
        body.firstElementChild?.remove();
        sectionNodes[kind] = sectionNodes[kind] ?? [];
        if (body.textContent?.trim()) {
          body.innerHTML = body.innerHTML.replace(/^\s*[:\-–]\s*/, '');
          sectionNodes[kind]!.push(body);
        }
        continue;
      }
    }

    if (current) sectionNodes[current]!.push(node);
    else if (!afterSections) summary.push(node);
  }

  const sections: Partial<Record<SectionKind, string>> = {};
  (Object.keys(sectionNodes) as SectionKind[]).forEach((kind) => {
    const html = toHtml(sectionNodes[kind]!);
    if (html) sections[kind] = html;
  });

  return { title, summaryHtml: toHtml(summary), sections };
};

const SECTION_STYLES: Record<
  SectionKind,
  { label: string; icon: React.ElementType; light: string; dark: string; titleLight: string; titleDark: string; bodyLight: string; bodyDark: string; iconLight: string; iconDark: string }
> = {
  working: {
    label: "What's Working",
    icon: CheckCircle2,
    light: 'bg-green-50 border-green-200',
    dark: 'bg-green-900/20 border-green-800',
    titleLight: 'text-green-800',
    titleDark: 'text-green-300',
    bodyLight: 'text-green-700',
    bodyDark: 'text-green-200',
    iconLight: 'text-green-200',
    iconDark: 'text-green-800',
  },
  attention: {
    label: 'Needs Attention',
    icon: AlertCircle,
    light: 'bg-amber-50 border-amber-200',
    dark: 'bg-amber-900/20 border-amber-800',
    titleLight: 'text-amber-900',
    titleDark: 'text-amber-300',
    bodyLight: 'text-orange-700',
    bodyDark: 'text-amber-200',
    iconLight: 'text-amber-200',
    iconDark: 'text-amber-800',
  },
  recommendation: {
    label: 'Recommendation',
    icon: Lightbulb,
    light: 'bg-indigo-50 border-indigo-200',
    dark: 'bg-indigo-900/30 border-indigo-800',
    titleLight: 'text-indigo-900',
    titleDark: 'text-indigo-300',
    bodyLight: 'text-indigo-600',
    bodyDark: 'text-indigo-200',
    iconLight: 'text-indigo-200',
    iconDark: 'text-indigo-800',
  },
};

const SectionBox: React.FC<{ kind: SectionKind; html: string; darkMode: boolean; className?: string }> = ({
  kind,
  html,
  darkMode,
  className = '',
}) => {
  const s = SECTION_STYLES[kind];
  const Icon = s.icon;
  return (
    <div className={`relative overflow-hidden rounded-lg border p-4 ${darkMode ? s.dark : s.light} ${className}`}>
      <Icon aria-hidden="true" className={`absolute -right-2 -top-2 h-12 w-12 ${darkMode ? s.iconDark : s.iconLight}`} />
      <h4 className={`relative text-sm font-semibold mb-1 ${darkMode ? s.titleDark : s.titleLight}`}>{s.label}</h4>
      <div
        className={`relative text-sm leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p+p]:mt-2 ${
          darkMode ? s.bodyDark : s.bodyLight
        }`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
};

interface SchoolieKpiAnalysisProps {
  kpiName: string;
  html: string;
}

/** Card layout for a single KPI's Schoolie analysis (KPI drawer → Ask Schoolie). */
export const SchoolieKpiAnalysis: React.FC<SchoolieKpiAnalysisProps> = ({ kpiName, html }) => {
  const darkMode = useStore((state) => state.darkMode);
  const parsed = useMemo(() => parseAnalysis(html), [html]);
  const hasSections = Object.keys(parsed.sections).length > 0;

  return (
    <div
      className={`rounded-xl border p-6 shadow-sm ${darkMode ? 'border-gray-700 bg-gray-800' : 'border-gray-200 bg-white'}`}
    >
      {hasSections ? (
        <>
          <div className="flex items-center gap-2">
            <Sparkles aria-hidden="true" className={`h-4 w-4 ${darkMode ? 'text-indigo-300' : 'text-indigo-500'}`} />
            <h3 className={`text-lg font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
              {parsed.title || `${kpiName} Analysis`}
            </h3>
          </div>
          {parsed.summaryHtml && (
            <div
              className={`mt-2 text-[0.95rem] leading-relaxed [&_p+p]:mt-2 ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}
              dangerouslySetInnerHTML={{ __html: parsed.summaryHtml }}
            />
          )}

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {parsed.sections.working && <SectionBox kind="working" html={parsed.sections.working} darkMode={darkMode} />}
            {parsed.sections.attention && (
              <SectionBox kind="attention" html={parsed.sections.attention} darkMode={darkMode} />
            )}
            {parsed.sections.recommendation && (
              <SectionBox
                kind="recommendation"
                html={parsed.sections.recommendation}
                darkMode={darkMode}
                className="md:col-span-2"
              />
            )}
          </div>
        </>
      ) : (
        // Response didn't use the expected sections — show it as-is.
        <div className={styles.panelCard}>
          <LoadAIData useFullText text={html} withAccordion={false} />
        </div>
      )}

      <div
        className={`mt-6 flex items-center justify-between gap-4 border-t pt-4 text-xs italic ${
          darkMode ? 'border-gray-700 text-gray-400' : 'border-gray-100 text-gray-500'
        }`}
      >
        <span>Insights are generated by Schoolie AI and should be reviewed alongside your data.</span>
        <span className="not-italic whitespace-nowrap">{format(new Date(), 'MMM d, yyyy')}</span>
      </div>

      <ProductFeedback darkMode={darkMode} variant="drawer" />
    </div>
  );
};

export default SchoolieKpiAnalysis;
