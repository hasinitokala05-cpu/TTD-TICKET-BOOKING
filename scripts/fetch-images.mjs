import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('frontend/public/images');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Maps slug -> array of Wikipedia article titles or Commons queries
const TARGETS = [
  { slug: 'lord-venkateswara', wiki: ['Venkateswara'], commons: 'Tirumala Venkateswara painting' },
  { slug: 'sri-venkateswara-tirumala', wiki: ['Venkateswara Temple, Tirumala'] },
  { slug: 'padmavathi-tiruchanur', wiki: ['Padmavathi Temple, Tiruchanur'] },
  { slug: 'govindaraja-tirupati', wiki: ['Govindaraja Temple, Tirupati'] },
  { slug: 'kapileswara-tirupati', wiki: ['Kapila Theertham'] },
  { slug: 'kodandarama-tirupati', wiki: ['Kodandarama Temple, Tirupati'] },
  { slug: 'srikalahasteeswara', wiki: ['Srikalahasteeswara temple'] },
  { slug: 'kanipakam-vinayaka', wiki: ['Kanipakam Vinayaka Temple', 'Kanipakam'] },
  { slug: 'bhu-varaha-tirumala', wiki: ['Varahaswami Temple, Tirumala'] },
  { slug: 'bedi-anjaneya-tirumala', wiki: ['Bedi Anjaneya Temple'] },
  { slug: 'kalyana-venkateswara-narayanavanam', wiki: ['Kalyana Venkateswara Temple, Narayanavanam', 'Narayanavanam'] },
  { slug: 'venugopalaswami-karvetinagaram', wiki: ['Karvetinagaram'] },
  { slug: 'vedanarayana-nagalapuram', wiki: ['Vedanarayana Temple, Nagalapuram'] },
  { slug: 'prasanna-venkateswara-appalayagunta', wiki: ['Prasanna Venkateswara Temple, Appalayagunta'] },
  { slug: 'kariyamanikya-nagari', wiki: ['Nagari, Andhra Pradesh'] },
  { slug: 'kasi-visweswara-bugga', wiki: ['Bugga, Chittoor', 'Tirumala Tirupati Devasthanams'] },
  { slug: 'palli-kondeswara-surutupalli', wiki: ['Pallikondeswara Temple, Surutupalli', 'Surutupalli'] },
  // Extra gallery shots for Tirumala / Tirupati slideshows
  { slug: 'tirumala-entrance', commonsFile: 'File:Tirumala Venkateswara temple entrance 09062015.JPG' },
  { slug: 'tirumala-night', commonsFile: 'File:Tirumala Tirupati Devasthanam.jpg' },
  { slug: 'tirumala-view', commonsFile: 'File:A View of Tirumala Venkateswara Temple.JPG' },
  { slug: 'govindaraja-gopuram', commonsFile: 'File:Main gopuram govindaraja swamy temple tirupati.JPG' },
  { slug: 'govindaraja-side', commonsFile: 'File:Side view Govindaraja swamy Gopuram Tirupati.JPG' },
];

const UA = 'DarshanEaseApp/1.0 (https://github.com/darshanease; educational project)';

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function resolveFromWiki(title) {
  const url = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(title)}&prop=pageimages|info&piprop=thumbnail|original&pithumbsize=1024&inprop=url&format=json&redirects=1`;
  const data = await fetchJson(url);
  const pages = Object.values(data.query?.pages || {});
  for (const p of pages) {
    if (p.missing) continue;
    const img = p.thumbnail?.source || p.original?.source;
    if (img) return { url: img, sourcePage: p.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`, title: p.title };
  }
  return null;
}

async function resolveFromCommonsFile(fileTitle) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(fileTitle)}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1024&format=json`;
  const data = await fetchJson(url);
  const pages = Object.values(data.query?.pages || {});
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    return {
      url: ii.thumburl || ii.url,
      sourcePage: ii.descriptionurl,
      license: ii.extmetadata?.LicenseShortName?.value || 'Wikimedia Commons',
      title: p.title,
    };
  }
  return null;
}

async function searchCommonsImage(query) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=6&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=1024&format=json`;
  const data = await fetchJson(url);
  const pages = Object.values(data.query?.pages || {});
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii || !/^image\/(jpeg|png|webp)$/.test(ii.mime)) continue;
    return {
      url: ii.thumburl || ii.url,
      sourcePage: ii.descriptionurl,
      license: ii.extmetadata?.LicenseShortName?.value || 'Wikimedia Commons',
      title: p.title,
    };
  }
  return null;
}

async function downloadFile(url, destPath) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Download HTTP ${res.status} for ${url}`);
  const ct = res.headers.get('content-type') || '';
  if (!ct.startsWith('image/')) throw new Error(`Not an image (${ct}) for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(destPath, buf);
  return buf.length;
}

const manifest = {};

for (const t of TARGETS) {
  try {
    let found = null;
    if (t.commonsFile) {
      found = await resolveFromCommonsFile(t.commonsFile);
    }
    if (!found && t.wiki) {
      for (const w of t.wiki) {
        found = await resolveFromWiki(w);
        if (found) break;
      }
    }
    if (!found && t.commons) {
      found = await searchCommonsImage(t.commons);
    }
    if (!found) {
      found = await searchCommonsImage(t.slug.replace(/-/g, ' ') + ' temple');
    }
    if (!found) {
      console.log(`MISS ${t.slug}`);
      manifest[t.slug] = { local: null, source: null, note: 'Not found on Wikimedia' };
      continue;
    }
    const ext = found.url.toLowerCase().includes('.png') ? '.png' : '.jpg';
    const dest = path.join(OUT_DIR, `${t.slug}${ext}`);
    const bytes = await downloadFile(found.url, dest);
    console.log(`OK   ${t.slug}${ext} (${Math.round(bytes / 1024)} KB) <- ${found.title}`);
    manifest[t.slug] = {
      local: `/images/${t.slug}${ext}`,
      remoteUrl: found.url,
      sourcePage: found.sourcePage,
      license: found.license || 'Wikimedia / Wikipedia',
      title: found.title,
      bytes,
    };
  } catch (err) {
    console.log(`ERR  ${t.slug}: ${err.message}`);
    manifest[t.slug] = { local: null, error: err.message };
  }
}

fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log('Wrote manifest.json');
