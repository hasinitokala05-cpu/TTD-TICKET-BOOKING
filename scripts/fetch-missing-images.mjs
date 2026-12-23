import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('frontend/public/images');
const UA = 'DarshanEaseApp/1.0 (https://github.com/darshanease; educational project)';

const FIXES = [
  { slug: 'bedi-anjaneya-tirumala', query: 'Bedi Anjaneya Swamy Tirumala' },
  { slug: 'venugopalaswami-karvetinagaram', query: 'Venugopalaswami temple Karvetinagaram' },
  { slug: 'palli-kondeswara-surutupalli', query: 'Surutupalli temple' },
  { slug: 'bhu-varaha-tirumala', query: 'Swami Pushkarini Tirumala Varaha' },
  { slug: 'kasi-visweswara-bugga', query: 'Kasi Visweswara temple Andhra Pradesh gopuram' },
  { slug: 'tirumala-pushkarini', query: 'Swami Pushkarini Tirumala' },
];

async function searchCommons(query) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=8&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=1024&format=json`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  const data = await res.json();
  const pages = Object.values(data.query?.pages || {});
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii || ii.mime !== 'image/jpeg') continue;
    if (/logo|sketch|map|stamp|diagram/i.test(p.title)) continue;
    if (ii.width < 400 || ii.height < 300) continue;
    return { url: ii.thumburl || ii.url, sourcePage: ii.descriptionurl, title: p.title, license: ii.extmetadata?.LicenseShortName?.value || 'Wikimedia Commons' };
  }
  return null;
}

const manifestPath = path.join(OUT_DIR, 'manifest.json');
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};

for (const f of FIXES) {
  try {
    const found = await searchCommons(f.query);
    if (!found) { console.log(`MISS ${f.slug}`); continue; }
    const res = await fetch(found.url, { headers: { 'User-Agent': UA } });
    if (!res.ok) { console.log(`ERR ${f.slug}: HTTP ${res.status}`); continue; }
    const buf = Buffer.from(await res.arrayBuffer());
    // remove old .png if replacing
    const oldPng = path.join(OUT_DIR, `${f.slug}.png`);
    if (fs.existsSync(oldPng)) fs.unlinkSync(oldPng);
    const dest = path.join(OUT_DIR, `${f.slug}.jpg`);
    fs.writeFileSync(dest, buf);
    manifest[f.slug] = { local: `/images/${f.slug}.jpg`, remoteUrl: found.url, sourcePage: found.sourcePage, license: found.license, title: found.title, bytes: buf.length };
    console.log(`OK   ${f.slug}.jpg (${Math.round(buf.length / 1024)} KB) <- ${found.title}`);
  } catch (err) {
    console.log(`ERR  ${f.slug}: ${err.message}`);
  }
}

fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
