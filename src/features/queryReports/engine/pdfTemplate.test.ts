import { describe, expect, it } from 'vitest';
import { DEFAULT_TEMPLATE_HTML, PII_NOTICE, STUDENT_PII_NOTICE, parametersUsedText, renderPdfChrome } from './pdfTemplate';

const values = { title: 'Cedar Valley Unified', subtitle: 'Child Nutrition Services', reportName: 'Failed imports', parametersUsed: 'Run dates: Last 30 days', runDateTime: 'Dec 9, 2026, 8:15 AM', containsPii: false };

describe('PDF header and footer (decision 67)', () => {
  it("fills the template with the district's title and subtitle, never SchoolCafé branding", () => {
    const c = renderPdfChrome(DEFAULT_TEMPLATE_HTML, values);
    expect(c.header.map((l) => [l.role, l.text])).toEqual([
      ['title', 'Cedar Valley Unified'], ['subtitle', 'Child Nutrition Services'], ['line', 'Failed imports'], ['line', 'Run dates: Last 30 days'],
    ]);
    expect(JSON.stringify(c)).not.toMatch(/SchoolCaf/i);
  });
  it('leaves page numbers for the renderer to fill per page', () => {
    const c = renderPdfChrome(DEFAULT_TEMPLATE_HTML, values);
    expect(c.footer.map((l) => l.text)).toEqual(['Dec 9, 2026, 8:15 AM', 'Page {{Page}} of {{PageCount}}']);
  });
  it('prints "Contains student PII" automatically when the export has PII (decision 61)', () => {
    const c = renderPdfChrome(DEFAULT_TEMPLATE_HTML, { ...values, containsPii: true });
    expect(c.footer.map((l) => l.text)).toContain(PII_NOTICE);
  });
  it('says "Contains PII", and "Contains student PII" only for student data (Prompt 3b item 17)', () => {
    expect(PII_NOTICE).toBe('Contains PII');
    expect(renderPdfChrome(DEFAULT_TEMPLATE_HTML, { ...values, containsPii: true }).footer.map((l) => l.text)).not.toContain(STUDENT_PII_NOTICE);
    expect(renderPdfChrome(DEFAULT_TEMPLATE_HTML, { ...values, containsPii: true, studentPii: true }).footer.map((l) => l.text)).toContain(STUDENT_PII_NOTICE);
  });
  it('adds the PII notice even if the template has no placeholder for it', () => {
    const html = '<header><h1>{{Title}}</h1></header><footer><span>Page {{Page}} of {{PageCount}}</span></footer>';
    expect(renderPdfChrome(html, { ...values, containsPii: true }).footer[0].text).toBe(PII_NOTICE);
    expect(renderPdfChrome(html, values).footer.map((l) => l.text)).toEqual(['Page {{Page}} of {{PageCount}}']);
  });
  it('skips empty parts (a district without a subtitle)', () => {
    expect(renderPdfChrome(DEFAULT_TEMPLATE_HTML, { ...values, subtitle: '' }).header.map((l) => l.role)).toEqual(['title', 'line', 'line']);
  });
  it('"Parameters used" joins the labels the Parameters bar shows', () => {
    expect(parametersUsedText([{ label: 'Run dates', value: 'Last 30 days' }, { label: 'Site type', value: '' }, { label: 'Status', value: 'Error' }])).toBe('Run dates: Last 30 days · Status: Error');
  });
});
