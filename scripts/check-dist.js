#!/usr/bin/env node
// Guards rules from Plan.md that a normal build would silently break.
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve(import.meta.dirname, '..', 'dist');
const failures = [];

function walk(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? walk(full) : [full];
    });
}

const files = walk(dist);

// 1. One bundle under assets/, plus sw.js and pdf-reader.js in dist's root: a kiosk tab must never request a chunk an
// update has deleted, and the service worker (Plan.md, 37; G10) must sit in the ZIP's root to control the
// whole module – one under assets/ would only be allowed to control assets/ itself.
const scripts = files.filter((f) => f.endsWith('.js'));
const assetScripts = scripts.filter((f) => f.startsWith(path.join(dist, 'assets') + path.sep));
const swScript = path.join(dist, 'sw.js');
if (assetScripts.length !== 1) {
    failures.push(`expected exactly one JavaScript bundle under assets/, found ${assetScripts.length}: ${assetScripts.join(', ')}`);
}
if (!fs.existsSync(swScript)) {
    failures.push('expected sw.js in dist’s root, found none');
} else {
    const sw = fs.readFileSync(swScript, 'utf8');
    if (/^\s*(import|export)\b/m.test(sw)) failures.push('sw.js contains import/export – it must be a classic script');
    const { version } = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '..', 'package.json'), 'utf8'));
    if (!sw.includes(version)) failures.push(`sw.js does not contain the version (${version}) – a new build would reuse an old cache`);
}
// The PDF reader (Plan.md, 121 D) is loaded later, so its name must not change with a build, and it must not ask for a further file.
const pdfScript = path.join(dist, 'pdf-reader.js');
if (!fs.existsSync(pdfScript)) {
    failures.push('expected pdf-reader.js in dist’s root, found none');
} else if (/(^|[;}])\s*import\s*["'{*\w]/.test(fs.readFileSync(pdfScript, 'utf8').slice(0, 5000))) {
    failures.push('pdf-reader.js imports another file');
}
const stray = scripts.filter((f) => f !== swScript && f !== pdfScript && !assetScripts.includes(f));
if (stray.length) failures.push(`unexpected script location: ${stray.join(', ')}`);

// 2. No inline script: the ChurchTools CSP has no 'unsafe-inline' in script-src (G15).
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
for (const tag of html.match(/<script\b[^>]*>/gi) ?? []) {
    if (!/\bsrc=/.test(tag) && !/type="application\/json"/.test(tag)) {
        failures.push(`inline script in index.html: ${tag}`);
    }
}

// 3. No instance address: the package is meant for other congregations too. The public forum of ChurchTools is no
//    instance – the changelog thanks people for wishes from there (user, 2026-11-25).
const forbidden = [/\b(?!forum\.church\.tools)[a-z0-9-]+\.church\.tools/i];
if (process.env.CT_BASE_URL) forbidden.push(new URL(process.env.CT_BASE_URL).host);
for (const file of files.filter((f) => /\.(js|css|html)$/.test(f))) {
    const content = fs.readFileSync(file, 'utf8');
    for (const pattern of forbidden) {
        const hit = typeof pattern === 'string' ? content.includes(pattern) && pattern : content.match(pattern)?.[0];
        if (hit) failures.push(`instance address "${hit}" in ${path.relative(dist, file)}`);
    }
}

// 4. Fonts only from the own bundle: a font service would learn of every device and designer (data protection).
const fontServices = /fonts\.(googleapis|gstatic)\.com|use\.typekit\.net|fonts\.bunny\.net/i;
const remoteFontFace = /@font-face\s*{[^}]*url\(\s*['"]?(https?:)?\/\//i;
for (const file of files.filter((f) => /\.(js|css|html)$/.test(f))) {
    const content = fs.readFileSync(file, 'utf8');
    const hit = content.match(fontServices)?.[0] ?? (remoteFontFace.test(content) && '@font-face with a remote url');
    if (hit) failures.push(`external font source "${hit}" in ${path.relative(dist, file)}`);
}
const fontFiles = files.filter((f) => /\.(woff2?|ttf|otf)$/.test(f));
if (fontFiles.length && !files.some((f) => f.includes(`${path.sep}licenses${path.sep}`))) {
    failures.push(`${fontFiles.length} font files but no licence texts (SIL OFL)`);
}

// 5. No demo mode: it exists for development without Custom Modules only.
for (const file of scripts) {
    if (fs.readFileSync(file, 'utf8').includes('infoscreen-designer.demo')) {
        failures.push(`demo store code in ${path.relative(dist, file)}`);
    }
}

// 6. Licences travel with the package: the own one, and the texts of the bundled npm packages (MIT, Apache-2.0).
if (!fs.existsSync(path.join(dist, 'LICENSE.txt'))) failures.push('LICENSE.txt missing in dist’s root');
const notices = path.join(dist, 'licenses', 'THIRD-PARTY-NOTICES.txt');
if (!fs.existsSync(notices)) {
    failures.push('licenses/THIRD-PARTY-NOTICES.txt missing');
} else {
    const text = fs.readFileSync(notices, 'utf8');
    for (const name of ['vue', '@churchtools/churchtools-client', 'pdfjs-dist']) {
        if (!new RegExp(`^${name} \\d`, 'm').test(text)) failures.push(`licenses/THIRD-PARTY-NOTICES.txt does not name ${name}`);
    }
}

// 7. The hint for a wrong key (G87) stands in the page, and the stylesheet hides it – else it would flash at every start.
if (!html.includes('class="isd-not-loaded"')) failures.push('index.html lacks the hint for a wrong key');
if (!files.some((f) => f.endsWith('.css') && /\.isd-not-loaded\s*{\s*display:\s*none/.test(fs.readFileSync(f, 'utf8')))) {
    failures.push('no stylesheet hides .isd-not-loaded');
}

if (failures.length) {
    console.error('dist check failed:\n  - ' + failures.join('\n  - '));
    process.exit(1);
}
console.log(
    `dist check passed (${files.length} files, one bundle plus sw.js and pdf-reader.js, no inline script, no instance address, ` +
        `${fontFiles.length} local font files with licences, no demo, licence texts of the own and the bundled packages)`,
);
