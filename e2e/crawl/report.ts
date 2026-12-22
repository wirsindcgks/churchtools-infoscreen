/** Gathers what the click test (`crawl.ts`) found into `crawl-results/report.md`: each finding once, with where and how it came up. */
import fs from 'node:fs';

/** Not under `test-results`: every other Playwright run empties that. */
export const OUT = 'crawl-results';

export interface AreaResult {
    view: string;
    area: string;
    seed: number;
    clicks: number;
    /** `false`: the test broke off, the area is covered only in part. */
    finished: boolean;
    /** The steps before it broke off. */
    last: string[];
    /** Paths of ChurchTools nobody made up – there the test sees only an error. */
    unknown: string[];
    findings: { what: string; count: number; steps: string[] }[];
}

/** Before the run: the results of the last one go. */
export default function clear(): () => void {
    fs.rmSync(OUT, { recursive: true, force: true });
    return write;
}

function write(): void {
    if (!fs.existsSync(OUT)) return;
    const results = fs.readdirSync(OUT).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(`${OUT}/${f}`, 'utf8')) as AreaResult);
    const all = new Map<string, { count: number; where: string[]; steps: string[] }>();
    for (const r of results) {
        for (const f of r.findings) {
            const entry = all.get(f.what) ?? { count: 0, where: [], steps: f.steps };
            entry.count += f.count;
            entry.where.push(`${r.view} ${r.area}`);
            all.set(f.what, entry);
        }
    }
    const unknown = [...new Set(results.flatMap((r) => r.unknown))].sort();
    const broken = results.filter((r) => !r.finished).map((r) => `${r.view} ${r.area} (${r.last.join(' → ')})`);
    const clicks = results.reduce((sum, r) => sum + r.clicks, 0);
    const lines = [
        '# Klicktest',
        '',
        `${results.length} Bereiche, ${clicks} Schritte, Startwert ${results[0]?.seed ?? '–'}, ${all.size} Befunde.`,
        '',
        ...[...all].sort(([a], [b]) => a.localeCompare(b)).flatMap(([what, f]) => [`- **${what}** – ${f.count}×, ${f.where.slice(0, 4).join(', ')}${f.where.length > 4 ? ` und ${f.where.length - 4} weitere` : ''}`, `  - Schritte: ${f.steps.join(' → ')}`]),
        ...(broken.length ? ['', `Abgebrochen: ${broken.join(', ')}`] : []),
        ...(unknown.length ? ['', `Nicht nachgestellt: ${unknown.map((p) => `\`${p}\``).join(', ')}`] : []),
        '',
        `Schritte je Bereich: ${results.map((r) => `${r.view} ${r.area} ${r.clicks}`).join(', ')}`,
        '',
    ];
    fs.writeFileSync(`${OUT}/report.md`, lines.join('\n'));
    console.log(`\nKlicktest: ${results.length} Bereiche, ${clicks} Schritte, ${all.size} Befunde → ${OUT}/report.md`);
}
