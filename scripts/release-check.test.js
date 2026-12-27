import { describe, expect, it } from 'vitest';
import { changelogSection, releaseNotes, releaseProblems, versionOfTag } from './release-check.js';

const changelog = `# Changelog

## [Unreleased]

- Noch nicht veröffentlicht.

## [0.2.0] – 2026-10-01

### Neu
- Mediathek auf der Startseite.

## [0.1.0] - 2026-09-25

- Erste Fassung.

[0.2.0]: https://github.com/wirsindcgks/churchtools-infoscreen/releases/tag/v0.2.0
[0.1.0]: https://github.com/wirsindcgks/churchtools-infoscreen/releases/tag/v0.1.0
`;

describe('versionOfTag', () => {
    it('reads vX.Y.Z and nothing else', () => {
        expect(versionOfTag('v0.1.0')).toBe('0.1.0');
        expect(versionOfTag('0.1.0')).toBeNull();
        expect(versionOfTag('v0.1')).toBeNull();
        expect(versionOfTag('v0.1.0-beta')).toBeNull();
    });
});

describe('changelogSection', () => {
    it('returns the text of a dated section up to the next one, with either dash', () => {
        expect(changelogSection(changelog, '0.2.0')).toBe('### Neu\n- Mediathek auf der Startseite.');
        expect(changelogSection(changelog, '0.1.0')).toBe('- Erste Fassung.');
    });

    it('does not take a version for another one that merely starts alike', () => {
        expect(changelogSection('## [0.1.00] – 2026-09-25\n- x', '0.1.0')).toBeNull();
    });

    it('drops link definitions from the file end, which fall into the oldest section', () => {
        const section = changelogSection(changelog, '0.1.0');
        expect(section).not.toContain('[0.1.0]:');
        expect(section).toContain('- Erste Fassung.');
    });
});

describe('releaseNotes', () => {
    it('names the key above the section of the version', () => {
        const notes = releaseNotes(changelog, '0.2.0');
        expect(notes).toMatch(/^> .*`infoscreen-designer`/);
        expect(notes).toContain('- Mediathek auf der Startseite.');
        expect(releaseNotes(changelog, '9.9.9')).toBeNull();
    });
});

describe('releaseProblems', () => {
    const ok = { tag: 'v0.2.0', packageVersion: '0.2.0', lockVersion: '0.2.0', changelog };

    it('has none when tag, package, lock file and changelog agree', () => {
        expect(releaseProblems(ok)).toEqual([]);
    });

    it('names every file that disagrees with the tag', () => {
        const problems = releaseProblems({ ...ok, packageVersion: '0.1.0', lockVersion: '0.1.0', changelog: '' });
        expect(problems).toHaveLength(3);
        expect(problems.join()).toMatch(/package\.json.*package-lock\.json.*CHANGELOG/s);
    });

    it('refuses a tag that is no version, and an empty section', () => {
        expect(releaseProblems({ ...ok, tag: 'test' })[0]).toContain('vX.Y.Z');
        expect(releaseProblems({ ...ok, changelog: '## [0.2.0] – 2026-10-01\n\n## [0.1.0] – 2026-09-25\n- x' })[0]).toContain(
            'leer',
        );
    });
});
