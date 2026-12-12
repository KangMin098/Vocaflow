// scripts/lcp/sourcing/runs/20261206-science-in-school/robots-probe.mjs
// Robots only. Never follows redirects or requests a list/article/image/PDF/API body.
import fs from 'node:fs';
const url = 'https://scienceinschool.org/robots.txt';
const response = await fetch(url, { redirect: 'manual', headers: { 'User-Agent': 'VocaflowSourceReview/1.0 (robots-only metadata research)' }, signal: AbortSignal.timeout(20000) });
const evidence = { url, status: response.status, content_type: response.headers.get('content-type'), location: response.headers.get('location'), text: await response.text() };
fs.writeFileSync(new URL('./robots-evidence.json', import.meta.url), JSON.stringify(evidence, null, 2) + '\n');
console.log(JSON.stringify(evidence, null, 2));
