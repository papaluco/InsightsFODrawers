// The PDF header and footer (decision 67, brief A7): ONE CyberSoft HTML template with placeholders. Districts supply their own
// Title and Subtitle (Settings → System Settings → Reports), so exports carry the district's name, never SchoolCafé branding.
// The PII notice is added automatically whenever the export has PII, whatever the template says (decision 61). It reads
// "Contains PII", and "Contains student PII" only when a PII column is student data (Prompt 3b item 17, engine/pii.ts). Pure TypeScript.

export const PDF_PLACEHOLDERS = ['Title', 'Subtitle', 'ReportName', 'ParametersUsed', 'RunDateTime', 'Page', 'PageCount', 'PIINotice'] as const;
export const PII_NOTICE = 'Contains PII';
export const STUDENT_PII_NOTICE = 'Contains student PII';
/** The notice text for an export. */
export const piiNoticeFor = (studentPii: boolean | undefined): string => (studentPii ? STUDENT_PII_NOTICE : PII_NOTICE);

/** The CyberSoft layout as seeded (qr_app.pdf_template), used when the database copy can't be read. */
export const DEFAULT_TEMPLATE_HTML =
  '<header><h1>{{Title}}</h1><h2>{{Subtitle}}</h2><div>{{ReportName}}</div><div>{{ParametersUsed}}</div></header>' +
  '<footer><span>{{RunDateTime}}</span><span>{{PIINotice}}</span><span>Page {{Page}} of {{PageCount}}</span></footer>';

export interface PdfValues {
  title: string;
  subtitle: string;
  reportName: string;
  /** "Run dates: Last 30 days · Site type: Elementary". */
  parametersUsed: string;
  /** Already formatted in the district's time zone. */
  runDateTime: string;
  containsPii: boolean;
  /** A PII column is student data: the notice says "student PII". */
  studentPii?: boolean;
}

export interface PdfLine {
  /** h1 = title, h2 = subtitle, line = anything else. */
  role: 'title' | 'subtitle' | 'line';
  /** May still hold {{Page}} and {{PageCount}}; the renderer fills those per page. */
  text: string;
}

export interface PdfChrome {
  header: PdfLine[];
  footer: PdfLine[];
}

const ELEMENT = /<(h1|h2|h3|div|span|p)[^>]*>([\s\S]*?)<\/\1>/gi;

function lines(section: string, values: PdfValues): PdfLine[] {
  const map: Record<string, string> = {
    Title: values.title, Subtitle: values.subtitle, ReportName: values.reportName, ParametersUsed: values.parametersUsed,
    RunDateTime: values.runDateTime, PIINotice: values.containsPii ? piiNoticeFor(values.studentPii) : '',
  };
  const out: PdfLine[] = [];
  for (const m of section.matchAll(ELEMENT)) {
    const text = m[2]
      .replace(/<[^>]+>/g, '')
      .replace(/\{\{\s*(\w+)\s*\}\}/g, (whole, key: string) => (key === 'Page' || key === 'PageCount' ? whole : map[key] ?? ''))
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;
    out.push({ role: m[1] === 'h1' ? 'title' : m[1] === 'h2' ? 'subtitle' : 'line', text });
  }
  return out;
}

/** Fills the template for one export. */
export function renderPdfChrome(html: string, values: PdfValues): PdfChrome {
  const part = (tag: string) => new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i').exec(html)?.[1] ?? '';
  const header = lines(part('header'), values);
  const footer = lines(part('footer'), values);
  // The notice is automatic: if the template has no {{PIINotice}}, it still prints.
  const notice = piiNoticeFor(values.studentPii);
  if (values.containsPii && ![...header, ...footer].some((l) => l.text.includes(notice))) footer.unshift({ role: 'line', text: notice });
  return { header, footer };
}

/** "Run dates: Last 30 days · Site type: Elementary" from the parameter labels the Parameters bar shows. */
export const parametersUsedText = (items: Array<{ label: string; value: string }>): string =>
  items.filter((i) => i.value).map((i) => `${i.label}: ${i.value}`).join(' · ');
