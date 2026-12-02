import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '..');

function readRel(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function readZipEntries(buf) {
  // Locate End of Central Directory (PK\x05\x06)
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  assert.ok(eocdOffset >= 0, 'Invalid ZIP: missing EOCD');
  const cdSize = buf.readUInt32LE(eocdOffset + 12);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);

  const entries = new Map();
  let ptr = cdOffset;
  const cdEnd = cdOffset + cdSize;
  while (ptr < cdEnd) {
    assert.equal(buf.readUInt32LE(ptr), 0x02014b50, 'Invalid Central Directory signature');
    const method = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localOffset = buf.readUInt32LE(ptr + 42);
    const name = buf.toString('utf8', ptr + 46, ptr + 46 + nameLen);

    assert.equal(buf.readUInt32LE(localOffset), 0x04034b50, 'Invalid Local File Header');
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const rawData = buf.subarray(dataStart, dataStart + compSize);
    const content = method === 0 ? rawData : zlib.inflateRawSync(rawData);
    entries.set(name, content.toString('utf8'));

    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

// 1. Validate docs/copy-study.md
const copyStudy = readRel('docs/copy-study.md');
assert.match(copyStudy, /Alex Hormozi/);
assert.match(copyStudy, /Eugene Schwartz/);
assert.match(copyStudy, /David Ogilvy/);
assert.match(copyStudy, /Joanna Wiebe/);
assert.match(copyStudy, /Donald Miller/);
assert.match(copyStudy, /gettap\.co/);
assert.match(copyStudy, /Dose/);
assert.match(copyStudy, /Approved by owner/);
assert.match(copyStudy, /10 Hero Headline Options/);
assert.match(copyStudy, /\|\s*20\s*\|/);

const blogArticles = readRel('lib/blog-articles.ts');
assert.doesNotMatch(blogArticles, /DOSE_APPROVAL_PENDING/);
assert.match(blogArticles, /Dose/);

// 2. Validate docs/kuwi-ads-copy.xlsx (9 sheets + row counts + RTL + clean policy scan)
const xlsxPath = path.join(ROOT, 'docs', 'kuwi-ads-copy.xlsx');
assert.ok(fs.existsSync(xlsxPath), 'Missing docs/kuwi-ads-copy.xlsx');
const zipEntries = readZipEntries(fs.readFileSync(xlsxPath));
const wbXml = zipEntries.get('xl/workbook.xml') || '';
const ssXml = zipEntries.get('xl/sharedStrings.xml') || '';
assert.ok(wbXml.length > 0 && ssXml.length > 0, 'Missing workbook.xml or sharedStrings.xml');

const sheetMatches = [...wbXml.matchAll(/<sheet name="([^"]+)" sheetId="(\d+)"/g)].map((m) => ({
  name: m[1].replace(/&amp;/g, '&'),
  idx: Number(m[2]),
}));

const expectedSheetMinRows = [
  ['Hooks', 50],
  ['Primary Text', 30],
  ['Headlines', 30],
  ['Reels Scripts', 10],
  ['Offers & Angles', 10],
  ['Objections & Replies', 20],
  ['Audience by Business', 4],
  ['Landing Copy per Audience', 4],
  ['A_B Test Plan', 8],
];

assert.equal(sheetMatches.length, 9, `Expected 9 sheets, got ${sheetMatches.length}`);
for (let i = 0; i < expectedSheetMinRows.length; i++) {
  const [expName, minDataRows] = expectedSheetMinRows[i];
  const meta = sheetMatches[i];
  assert.equal(meta.name, expName, `Sheet ${i + 1} expected "${expName}", got "${meta.name}"`);
  const wsXml = zipEntries.get(`xl/worksheets/sheet${meta.idx}.xml`) || '';
  assert.match(wsXml, /rightToLeft="1"/, `Sheet ${expName} must have rightToLeft="1"`);
  const rowCount = (wsXml.match(/<row /g) || []).length;
  assert.ok(
    rowCount >= minDataRows + 1,
    `Sheet ${expName} expected >= ${minDataRows + 1} total rows (header+data), got ${rowCount}`
  );
}

// 3. Validate live pages + blog + xlsx strings against forbidden policy claims
const forbiddenPatterns = [
  /5\s*-?\s*star/i,
  /5\s*نجوم/,
  /٥\s*نجوم/,
  /خمس\s*نجوم/,
  /works on any phone/i,
  /أي\s*موبايل/,
  /كل\s*الموبايلات/,
  /تتصدر\s*جوجل\s*ماب/,
  /أول\s*نتيجة/,
  /خصم/,
  /تخفيض/,
];

const filesToScan = [
  'app/page.tsx',
  'app/google-reviews/page.tsx',
  'app/individuals/page.tsx',
  'app/business/page.tsx',
  'app/restaurants/page.tsx',
  'app/blog/page.tsx',
  'app/blog/[slug]/page.tsx',
  'lib/blog-articles.ts',
  'components/marketing/KuwiCardMockup.tsx',
  'components/marketing/NfcTapGuide.tsx',
];

for (const rel of filesToScan) {
  const src = readRel(rel);
  for (const pat of forbiddenPatterns) {
    assert.doesNotMatch(src, pat, `Policy violation ${pat} in ${rel}`);
  }
}

for (const pat of forbiddenPatterns) {
  assert.doesNotMatch(ssXml, pat, `Policy violation ${pat} inside docs/kuwi-ads-copy.xlsx`);
}
assert.doesNotMatch(ssXml, /DOSE_APPROVAL_PENDING/, 'Pending placeholder left in xlsx');

// 4. Verify zero old Google logo card image on /google-reviews, Dose proof published, hero copy + font preloads present
const googleReviewsPage = readRel('app/google-reviews/page.tsx');
assert.doesNotMatch(googleReviewsPage, /kuwi-google-review-card/);
assert.doesNotMatch(googleReviewsPage, /<img\b/);
assert.doesNotMatch(googleReviewsPage, /DOSE_APPROVAL_PENDING/);
assert.match(googleReviewsPage, /'300'/);
assert.match(googleReviewsPage, /'890'/);
assert.match(googleReviewsPage, /'2,500'/);
assert.match(googleReviewsPage, /Dose/);
assert.match(googleReviewsPage, /24/);
assert.match(googleReviewsPage, /من غير ما يقيّمك/);
assert.match(googleReviewsPage, /خلّي العميل يقيّمك في 3 ثواني/);

const rootLayout = readRel('app/layout.tsx');
assert.match(rootLayout, /thmanyahsans-Black\.woff2/);

const individualsPage = readRel('app/individuals/page.tsx');
assert.match(individualsPage, /'300'/);
assert.match(individualsPage, /'600'/);

const homePage = readRel('app/page.tsx');
assert.match(homePage, />300</);

console.log('COPY_UPGRADE_TEST_SUITE_PASS (9 sheets verified, policy scan clean)');
