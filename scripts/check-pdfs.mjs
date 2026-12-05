import {mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {DEFAULT_PARSE_FRONT_MATTER} from '@docusaurus/utils';
import {contentRoot} from '../lib/content-source.mjs';
import {isAllowedPdfHost, validatePdfSource} from '../lib/course-outline.mjs';
import {maxPdfBytes} from '../lib/pdf-previews.mjs';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const reportArg = args.find((arg) => arg.startsWith('--report='));
const reportPath = reportArg?.slice('--report='.length)
  || process.env.WD_PDF_REPORT
  || path.join(process.cwd(), '.cache/pdf-report.json');

async function collectSources() {
  const docs = path.join(contentRoot, 'docs');
  const files = (await readdir(docs, {recursive: true}))
    .filter((name) => /\.mdx?$/.test(name))
    .map((name) => path.join(docs, name))
    .sort();
  const sources = new Map();
  const add = (source, page) => {
    if (!source?.url || sources.has(source.url)) return;
    sources.set(source.url, {source, page});
  };
  for (const filePath of files) {
    const {frontMatter} = await DEFAULT_PARSE_FRONT_MATTER({
      filePath, fileContent: await readFile(filePath, 'utf8'),
    });
    const page = path.relative(contentRoot, filePath).split(path.sep).join('/');
    for (const source of frontMatter.pdfSources ?? []) add(source, page);
    for (const tab of frontMatter.repositoryTabs ?? []) {
      for (const document of tab.documents ?? [tab]) add(document.source, page);
    }
  }
  return [...sources.values()];
}

async function checkPdf({source, page}) {
  const entry = {page, label: source.label, url: source.url};
  try {
    validatePdfSource(source);
    const response = await fetch(source.url, {
      headers: {Range: 'bytes=0-1023', 'User-Agent': 'westlake-drawer-pdf-check'},
      redirect: 'follow',
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const finalUrl = new URL(response.url || source.url);
    if (!isAllowedPdfHost(finalUrl.hostname)) {
      throw new Error(`redirected to disallowed host ${finalUrl.hostname}`);
    }
    const range = response.headers.get('content-range');
    const total = Number(range?.split('/').at(-1) || response.headers.get('content-length') || 0);
    if (Number.isFinite(total) && total > maxPdfBytes) {
      throw new Error(`PDF exceeds 32 MB (${total} bytes)`);
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error('missing response body');
    const chunks = [];
    let size = 0;
    while (size < 1024) {
      const {done, value} = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.byteLength;
      if (size > maxPdfBytes) throw new Error('PDF exceeds 32 MB');
    }
    await reader.cancel().catch(() => {});
    const bytes = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
    if (!bytes.subarray(0, 1024).includes(Buffer.from('%PDF-'))) {
      throw new Error('the source did not return a PDF');
    }
    return {...entry, status: 'ok', bytes: total || null};
  } catch (error) {
    return {...entry, status: 'failed', error: error.message};
  }
}

const sources = await collectSources();
const entries = new Array(sources.length);
let cursor = 0;
const worker = async () => {
  while (cursor < sources.length) {
    const index = cursor++;
    entries[index] = await checkPdf(sources[index]);
  }
};
await Promise.all(Array.from({length: Math.min(2, sources.length)}, worker));
const report = {
  checkedAt: new Date().toISOString(),
  total: entries.length,
  ok: entries.filter(({status}) => status === 'ok').length,
  failed: entries.filter(({status}) => status === 'failed').length,
  entries,
};
await mkdir(path.dirname(reportPath), {recursive: true});
await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
for (const entry of entries) {
  console.log(`${entry.status === 'ok' ? 'OK' : 'FAIL'} ${entry.url}${entry.error ? ` (${entry.error})` : ''}`);
}
console.log(`PDF check: ${report.ok}/${report.total} ok; report ${reportPath}`);
if (strict && report.failed) process.exitCode = 1;
