import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Exports only public build assets. Source, environment files, maps and keys are excluded.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destination = path.resolve(process.argv[2] || '');
if (!process.argv[2] || destination === root || destination === path.parse(destination).root) throw new Error('Supply a separate preview destination.');
const html = await readFile(path.join(root, 'web/.next/server/pages/preview/drive.html'), 'utf8');
if (!html.includes('Из Китая.') || !html.includes('__NEXT_DATA__')) throw new Error('Unexpected rendered page.');
const assets = {};
const mime = { '.txt': 'text/plain; charset=utf-8', '.hdr': 'application/octet-stream', '.glb':'model/gltf-binary', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
async function add(file, url) {
  const ext = path.extname(file);
  if (!mime[ext] || url === '/drive/pavilion.webp' || url === '/drive/zeekr-007.webp') return;
  assets[url] = { type: mime[ext], data: (await readFile(file)).toString('base64') };
}
async function walk(dir, prefix) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    if (item.isSymbolicLink()) throw new Error('No symlinks in preview assets.');
    const file = path.join(dir, item.name);
    if (item.isDirectory()) await walk(file, `${prefix}/${item.name}`);
    else await add(file, `${prefix}/${item.name}`);
  }
}
await walk(path.join(root, 'web/.next/static'), '/_next/static');
await walk(path.join(root, 'web/public/drive'), '/drive');
for (const name of ['logo-avtovozom.png', 'logo-avtovozom-white.png', 'favicon.png']) await add(path.join(root, 'web/public', name), `/${name}`);
const worker = `// Generated from the reviewed Next.js page. No Next.js server or server-side source runs here.
const HTML = ${JSON.stringify(html)};
const ASSETS = ${JSON.stringify(assets)};
const API = 'https://api.avtovozom.com';
const SITE = 'https://avtovozom.com';
const headers = { 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'strict-origin-when-cross-origin', 'X-Robots-Tag':'noindex, nofollow', 'Content-Security-Policy':"frame-ancestors 'self'; object-src 'none'; base-uri 'self'" };
function text(body, status = 200, type = 'text/plain; charset=utf-8') { return new Response(body, {status, headers:{...headers,'Content-Type':type}}); }
export default {
 async fetch(request) {
  const url = new URL(request.url);
  const pathname = url.pathname;
  if (pathname.startsWith('/api/media')) {
    if (!['GET','HEAD'].includes(request.method)) return text('Method not allowed',405);
    return Response.redirect(API + pathname.slice(4) + url.search,302);
  }
  const catalog = pathname === '/api/cars';
  const mode = pathname === '/api/public/site-mode';
  const lead = pathname === '/api/requests/freeform-lead';
  if (pathname.startsWith('/api/')) {
    if (!((catalog || mode) && request.method === 'GET') && !(lead && request.method === 'POST')) return text('Not available in preview',404);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(),15000);
    try {
      let body;
      if (lead) {
        if (Number(request.headers.get('Content-Length')) > 8192) return text('Request too large',413);
        const parts = [];
        const reader = request.body?.getReader();
        let size = 0;
        if (reader) {
          while (true) {
            const {value,done} = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > 8192) { await reader.cancel(); return text('Request too large',413); }
            parts.push(value);
          }
        }
        const bytes = new Uint8Array(size);
        let offset = 0;
        for (const part of parts) { bytes.set(part,offset); offset += part.byteLength; }
        const raw = new TextDecoder().decode(bytes);
        let data;
        try { data = JSON.parse(raw); } catch { return text('Invalid request',400); }
        if (!data || typeof data !== 'object' || Array.isArray(data)) return text('Invalid request',400);
        const allowed = ['full_name','phone','email','comment','pd_consent','terms_accepted','consent_version','promo_code'];
        const safe = Object.fromEntries(allowed.filter(k => k in data).map(k => [k,data[k]]));
        if (safe.pd_consent !== true || safe.terms_accepted !== true) return text('Consent required',400);
        body = JSON.stringify(safe);
      }
      const query = new URLSearchParams();
      if (catalog) {
        for (const key of ['sort','photo_limit','rub_to','is_new']) if (url.searchParams.has(key)) query.set(key,url.searchParams.get(key));
        query.set('limit','4');
      }
      const upstream = await fetch(API + pathname.slice(4) + (query.size ? '?' + query.toString() : ''),{method:request.method,headers:{Accept:'application/json',...(lead ? {'Content-Type':'application/json'} : {})},body,signal:controller.signal});
      return new Response(upstream.body,{status:upstream.status,headers:{...headers,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
    } catch { return text(JSON.stringify({detail:'Сервер не ответил. Попробуйте позже.'}),502,'application/json; charset=utf-8'); }
    finally { clearTimeout(timer); }
  }
  if (!['GET','HEAD'].includes(request.method)) return text('Method not allowed',405);
  const asset = ASSETS[pathname];
  if (asset) {
    const bytes = new Uint8Array(Math.floor(asset.data.length*3/4) - (asset.data.endsWith('==')?2:asset.data.endsWith('=')?1:0));
    if (request.method !== 'HEAD') {
      for (let i=0, j=0;i<asset.data.length;i+=65536) {
        const block = atob(asset.data.slice(i, i+65536));
        for(let k=0;k<block.length;k++) bytes[j++] = block.charCodeAt(k);
      }
    }
    return new Response(request.method === 'HEAD' ? null : bytes,{headers:{...headers,'Content-Type':asset.type,'Cache-Control':'public, max-age=86400'}});
  }
  if (pathname === '/' || pathname === '/preview/drive' || pathname === '/preview/drive/') return new Response(request.method === 'HEAD' ? null : HTML,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
  if (pathname === '/robots.txt') return text('User-agent: *\\nDisallow: /\\n');
  if (pathname.startsWith('/_next/data/')) return text('Use the main catalogue',404);
  if (pathname.startsWith('/_next/') || pathname.endsWith('.map')) return text('Not found',404);
  // Standard product pages continue on the company's live site.
  return Response.redirect(SITE + pathname + url.search,302);
 }
};
`;
await mkdir(path.join(destination, 'worker'), { recursive: true });
await mkdir(path.join(destination, 'dist/server'), { recursive: true });
await mkdir(path.join(destination, 'dist/.openai'), { recursive: true });
await writeFile(path.join(destination, 'worker/index.js'), worker);
await writeFile(path.join(destination, 'dist/server/index.js'), worker);
await writeFile(path.join(destination, 'dist/.openai/hosting.json'), await readFile(path.join(destination, '.openai/hosting.json')));
await writeFile(path.join(destination, 'package.json'), JSON.stringify({name:'avtovozom-drive-preview',private:true,type:'module',scripts:{preview:'node preview.mjs'}},null,2));
await writeFile(path.join(destination, 'README.md'), '# AVTOVOZOM: private homepage preview\n\nGenerated from the GitHub source branch codex/interactive-home-20261214.\nOnly compiled public UI assets are bundled. No credentials or original server source are included.\nCatalogue and lead requests use the fixed public AVTOVOZOM API. No auth cookies or tokens are forwarded.\nThe scene uses Three.js, a Meshopt GLB with individual wheel pivots, HDR lighting and an illustrated Shanghai skyline. Asset credits at /drive/3d/credits.txt.\n');
console.log(JSON.stringify({assets:Object.keys(assets).length,worker_bytes:Buffer.byteLength(worker),destination}));
