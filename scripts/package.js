#!/usr/bin/env node
// Packs dist/ into releases/infoscreen-designer-v<version>[-<commit>].zip for upload to ChurchTools.
// The file is named like the key ("Kürzel") an administrator types when installing it: a different one ends in a
// blank page, and nothing of ours can say so (Befunde.md, G52 and G87).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const KEY = 'infoscreen-designer';
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

if (!fs.existsSync(path.join(root, 'dist'))) {
    console.error('dist/ not found – run the build first.');
    process.exit(1);
}

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const commit = git('rev-parse', '--short', 'HEAD');
// A tagged release (Plan.md, 12) is named by its version alone; every other build carries its commit.
let tagged = false;
try {
    tagged = git('tag', '--points-at', 'HEAD').split('\n').includes(`v${version}`);
} catch {
    // No git tags available – name it by commit.
}
const releases = path.join(root, 'releases');
fs.mkdirSync(releases, { recursive: true });
const archive = path.join(releases, tagged ? `${KEY}-v${version}.zip` : `${KEY}-v${version}-${commit}.zip`);

fs.rmSync(archive, { force: true });
execFileSync('zip', ['-r', archive, 'dist/', '-x', '*.map', '*.DS_Store'], { cwd: root, stdio: 'inherit' });
console.log(`Packed ${path.relative(root, archive)} (${(fs.statSync(archive).size / 1024).toFixed(0)} KB)`);
