import DOMPurify from 'dompurify';

// Tags that must never appear in AI content — execution or navigation vectors.
const AI_FORBID_TAGS = [
  'script', 'iframe', 'object', 'embed',
  'link', 'meta', 'base', 'form', 'input',
  'button', 'select', 'textarea',
] as const;

// Event-handler attributes — the only real XSS vector in HTML attributes.
const AI_FORBID_ATTR = [
  'onerror', 'onclick', 'onload', 'onmouseover',
  'onfocus', 'onblur', 'onkeypress', 'onkeydown',
  'onkeyup', 'onchange', 'onsubmit', 'onreset',
] as const;

export const cleanHtmlFromMarkdown = (htmlString: string): string => {
  if (!htmlString) return '';
  let cleaned = htmlString.trim();

  if (cleaned.match(/^```html\s*/i)) {
    cleaned = cleaned.replace(/^```html\s*/i, '');
  }

  if (cleaned.match(/\s*```$/)) {
    cleaned = cleaned.replace(/\s*```$/, '');
  }

  return cleaned.trim();
};

export const sanitizeAiHtml = (html: string): string => {
  // Blacklist-based sanitization: DOMPurify's defaults allow all standard HTML.
  // We only block execution/navigation vectors (FORBID_TAGS) and event handlers
  // (FORBID_ATTR). This preserves the AI's inline style attributes, div/span
  // wrappers, table coloring, and column widths without an exhaustive whitelist.
  const sanitized = DOMPurify.sanitize(html, {
    FORBID_TAGS: [...AI_FORBID_TAGS],
    FORBID_ATTR: [...AI_FORBID_ATTR],
    // DOMPurify's default allowed-attribute list does NOT include `style`.
    // ADD_ATTR appends to the defaults so inline styles from the AI are preserved.
    ADD_ATTR: ['style'],
    ALLOW_UNKNOWN_PROTOCOLS: false,
  });

  const template = document.createElement('template');
  template.innerHTML = sanitized;

  template.content.querySelectorAll('a[target]').forEach((link) => {
    link.setAttribute('rel', 'noopener noreferrer');
  });

  return template.innerHTML;
};

export const extractFirstHeading = (html: string): string => {
  const match = html.match(/<h2[^>]*>(.*?)<\/h2>/i);
  return match ? match[1] : 'Show Content';
};

export const stripFirstHeading = (html: string): string => {
  return html.replace(/<h2[^>]*>.*?<\/h2>/i, '');
};
