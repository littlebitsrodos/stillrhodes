#!/usr/bin/env node
/**
 * Asserts canonical + hreflang consistency across the four locale pages and sitemap.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const PAGES = [
  {
    file: 'index.html',
    canonical: 'https://stillrhodes.com/',
    el: 'https://stillrhodes.com/',
    en: 'https://stillrhodes.com/en/',
    xDefault: 'https://stillrhodes.com/',
  },
  {
    file: 'en/index.html',
    canonical: 'https://stillrhodes.com/en/',
    el: 'https://stillrhodes.com/',
    en: 'https://stillrhodes.com/en/',
    xDefault: 'https://stillrhodes.com/',
  },
  {
    file: 'privacy.html',
    canonical: 'https://stillrhodes.com/privacy',
    el: 'https://stillrhodes.com/privacy',
    en: 'https://stillrhodes.com/en/privacy',
    xDefault: 'https://stillrhodes.com/privacy',
  },
  {
    file: 'en/privacy.html',
    canonical: 'https://stillrhodes.com/en/privacy',
    el: 'https://stillrhodes.com/privacy',
    en: 'https://stillrhodes.com/en/privacy',
    xDefault: 'https://stillrhodes.com/privacy',
  },
];

function parseHeadLinks(html) {
  const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1];
  const hreflangs = {};
  const re = /<link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    hreflangs[m[1]] = m[2];
  }
  return { canonical, hreflangs };
}

let failed = false;

for (const page of PAGES) {
  const filePath = path.join(root, page.file);
  const html = fs.readFileSync(filePath, 'utf8');
  const { canonical, hreflangs } = parseHeadLinks(html);

  if (canonical !== page.canonical) {
    console.error(`FAIL ${page.file}: canonical ${canonical} !== ${page.canonical}`);
    failed = true;
  }
  for (const [key, expected] of [
    ['el', page.el],
    ['en', page.en],
    ['x-default', page.xDefault],
  ]) {
    if (hreflangs[key] !== expected) {
      console.error(`FAIL ${page.file}: hreflang=${key} ${hreflangs[key]} !== ${expected}`);
      failed = true;
    }
  }
  if (Object.keys(hreflangs).some((k) => !['el', 'en', 'x-default'].includes(k))) {
    console.error(`FAIL ${page.file}: unexpected hreflang keys`, hreflangs);
    failed = true;
  }
  if (/[?&]lang=/.test(html) && html.includes('hreflang')) {
    const bad = html.match(/hreflang[^>]+[?&]lang=/);
    if (bad) {
      console.error(`FAIL ${page.file}: hreflang still references ?lang=`);
      failed = true;
    }
  }
}

const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).sort();
const expectedLocs = [
  'https://stillrhodes.com/',
  'https://stillrhodes.com/en/',
  'https://stillrhodes.com/en/privacy',
  'https://stillrhodes.com/privacy',
].sort();
if (JSON.stringify(locs) !== JSON.stringify(expectedLocs)) {
  console.error('FAIL sitemap.xml locs:', locs);
  failed = true;
}
if (sitemap.includes('?lang=')) {
  console.error('FAIL sitemap.xml still contains ?lang=');
  failed = true;
}

for (const page of PAGES) {
  for (const [lang, href] of [
    ['el', page.el],
    ['en', page.en],
    ['x-default', page.xDefault],
  ]) {
    if (!sitemap.includes(`hreflang="${lang}" href="${href}"`)) {
      console.error(`FAIL sitemap.xml missing ${lang} -> ${href} for ${page.canonical}`);
      failed = true;
    }
  }
}

if (failed) {
  process.exit(1);
}
console.log('verify-hreflang: OK (4 HTML pages + sitemap)');