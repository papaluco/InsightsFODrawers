// Generates docs/onboarding/mapping-review.md (the SME review sheet) from
// src/features/onboarding/data/{questions,mappingDecisions}.json.
// Run: node scripts/generateOnboardingMappingDoc.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const q = JSON.parse(readFileSync('src/features/onboarding/data/questions.json', 'utf8'));
const m = JSON.parse(readFileSync('src/features/onboarding/data/mappingDecisions.json', 'utf8')).decisions;
const esc = (s) => String(s ?? '').replace(/\|/g, '\|').replace(/\n/g, ' ');
const when = (w) => (w ? `${w.questionId} ${w.operator} ${JSON.stringify(w.value)}${w.proposed ? ' (proposed)' : ''}` : '');

const rows = q.questions.map((x) => {
  const d = m[x.id];
  if (!d) throw new Error(`No decision for ${x.id}`);
  return `| ${x.id} | ${esc(x.question)} | ${esc(x.inputType)} | ${esc(when(x.showWhen))} | ${d.mode}${d.applyWhen ? ' (if Yes)' : ''} | ${esc(d.system)} | ${esc(d.target)} | ${esc(d.whatWeDid)} | ${d.confidence} | ☐ Agree ☐ Disagree: |`;
});
const counts = Object.values(m).reduce((a, d) => ((a[d.confidence] = (a[d.confidence] || 0) + 1), a), {});

const out = `# Question mapping: what the prototype does, for SME review

> **Generated file. Do not edit by hand.** Edit \`src/features/onboarding/data/mappingDecisions.json\`, then run \`node scripts/generateOnboardingMappingDoc.mjs\`.

These decisions were made by Claude Code on 2026-12-01 from the BRD, the SME notes and the SME screenshots, **without an SME**. The product owner is not the SME and asked that every guess be recorded honestly here. Nothing in the prototype writes to a real system; all writes are simulated.

**Confidence:** high ${counts.high || 0} · medium ${counts.medium || 0} · low ${counts.low || 0}. Start the review with the **low** rows.

| ID | Question | Input | Shown when | Fulfillment | System / page | Code / field | What the prototype does | Confidence | SME review |
|---|---|---|---|---|---|---|---|---|---|
${rows.join('\n')}
`;
writeFileSync('docs/onboarding/mapping-review.md', out);
console.log('wrote docs/onboarding/mapping-review.md', counts);
