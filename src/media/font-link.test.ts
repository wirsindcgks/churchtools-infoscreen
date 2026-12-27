import { describe, expect, it } from 'vitest';
import { facesOf, fetchLinkedFont, fontAddress } from './font-link';

const BASE = new URL('https://fonts.example.org/css/haus');
const face = (weight: string, url: string, more = '') => `@font-face { font-family: 'Haus'; font-weight: ${weight}; src: local('Haus'), url('${url}') format('woff'); ${more} }`;

describe('fontAddress', () => {
    it('turns a page of cdnfonts.com into its stylesheet and leaves every other link', () => {
        expect(fontAddress(' https://www.cdnfonts.com/sarabun-2.font ').href).toBe('https://fonts.cdnfonts.com/css/sarabun-2');
        expect(fontAddress('https://fonts.example.org/a.woff2').href).toBe('https://fonts.example.org/a.woff2');
        expect(fontAddress('https://cdnfonts.com.example.org/a.font').hostname).toBe('cdnfonts.com.example.org');
    });

    it('takes https only', () => {
        for (const link of ['', 'sarabun', 'http://example.org/a.woff', 'javascript:alert(1)', 'data:font/woff,x']) {
            expect(() => fontAddress(link)).toThrow('https://');
        }
    });
});

describe('facesOf', () => {
    it('takes the upright cuts 400, 600 and 700, the first of each, relative addresses included', () => {
        const css = [face('400', '/s/r.woff'), face('400', '/s/r2.woff'), face('500', '/s/m.woff'), face('bold', 'https://x.example/b.woff2'), face('600', '/s/i.woff', 'font-style: italic;')].join('\n');
        const { faces, latinOnly } = facesOf(css, BASE);
        expect(faces[400]?.url).toBe('https://fonts.example.org/s/r.woff');
        expect(faces[600]).toBeUndefined();
        expect(faces[700]?.url).toBe('https://x.example/b.woff2');
        expect(faces[400]?.family).toBe('Haus');
        expect(latinOnly).toBe(false);
    });

    it('takes the Latin part of a cut that comes by alphabet, and says so', () => {
        const css = `/* thai */ ${face('400', '/thai.woff2', 'unicode-range: U+0E01-0E5B;')} /* latin-ext */ ${face('400', '/ext.woff2', 'unicode-range: U+0100-02BA;')} /* latin */ ${face('400', '/latin.woff2', 'unicode-range: U+0000-00FF, U+0131;')}`;
        const { faces, latinOnly } = facesOf(css, BASE);
        expect(faces[400]?.url).toBe('https://fonts.example.org/latin.woff2');
        expect(latinOnly).toBe(true);
    });

    it('reads old stylesheets that name src twice, and other ways to write the Latin range', () => {
        const old = "@font-face { font-family: Haus; src: url('/a.eot'); src: url('/a.eot?#iefix') format('embedded-opentype'), url('/a.woff2') format('woff2'); }";
        expect(facesOf(old, BASE).faces[400]?.url).toBe('https://fonts.example.org/a.woff2');
        for (const range of ['U+0020-00FF', 'U+20-7E, U+A0-FF', 'U+00??']) {
            expect(facesOf(face('400', '/a.woff2', `unicode-range: ${range};`), BASE)).toMatchObject({ faces: { 400: { family: 'Haus' } }, latinOnly: false });
        }
        expect(facesOf(face('400', '/a.woff2', 'unicode-range: U+20-7E;'), BASE).faces).toEqual({});
    });

    it('passes over what is no font file over https', () => {
        expect(facesOf(face('400', 'http://x.example/a.woff') + face('400', 'data:font/woff;base64,AA') + face('400', '/a.eot'), BASE).faces).toEqual({});
    });
});

describe('fetchLinkedFont', () => {
    const server = (answers: Record<string, string>) => {
        const asked: { url: string; init: RequestInit }[] = [];
        const fetcher = (url: string, init: RequestInit) => {
            asked.push({ url, init });
            return Promise.resolve(url in answers ? new Response(answers[url]) : new Response('', { status: 404 }));
        };
        return { asked, fetcher };
    };

    it('fetches the cuts of a stylesheet, without cookies and referrer', async () => {
        const { asked, fetcher } = server({ [BASE.href]: face('400', '/r.woff') + face('700', '/b.woff'), 'https://fonts.example.org/r.woff': 'r', 'https://fonts.example.org/b.woff': 'b' });
        const font = await fetchLinkedFont(BASE.href, fetcher);
        expect(font.name).toBe('Haus');
        expect(font.files[400].name).toBe('r.woff');
        expect(font.files[700]?.name).toBe('b.woff');
        expect(font.files[600]).toBeUndefined();
        for (const { init } of asked) expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' });
    });

    it('takes a variable font for every weight and fetches it once', async () => {
        const { asked, fetcher } = server({ [BASE.href]: face('100 900', '/v.woff2'), 'https://fonts.example.org/v.woff2': 'v' });
        const { files } = await fetchLinkedFont(BASE.href, fetcher);
        expect(Object.keys(files)).toEqual(['400', '600', '700']);
        expect(files[700]).toBe(files[400]);
        expect(asked).toHaveLength(2);
    });

    it('takes a font file as it is', async () => {
        const { fetcher } = server({ 'https://x.example/Haus-Regular.woff2': 'x' });
        expect(await fetchLinkedFont('https://x.example/Haus-Regular.woff2', fetcher)).toMatchObject({ name: 'Haus-Regular.woff2', latinOnly: false });
    });

    it('says so in its own words when a download breaks off, and takes a name that is no UTF-8', async () => {
        const broken = () => Promise.resolve({ ok: true, headers: new Headers(), arrayBuffer: () => Promise.reject(new DOMException('signal timed out', 'TimeoutError')) } as unknown as Response);
        await expect(fetchLinkedFont('https://x.example/a.woff2', broken)).rejects.toThrow('nicht holen');
        const { fetcher } = server({ 'https://x.example/Gr%E4n.woff2': 'x' });
        expect((await fetchLinkedFont('https://x.example/Gr%E4n.woff2', fetcher)).name).toBe('Gr%E4n.woff2');
    });

    it('says what is wrong: nothing there, a page without a font, no normal cut, a site that forbids it', async () => {
        const { fetcher } = server({ [BASE.href]: '<html></html>', 'https://x.example/b.css': face('700', '/b.woff') });
        await expect(fetchLinkedFont('https://x.example/none.css', fetcher)).rejects.toThrow('gibt es keine Schrift');
        await expect(fetchLinkedFont(BASE.href, fetcher)).rejects.toThrow('keine passende Schrift');
        await expect(fetchLinkedFont('https://x.example/b.css', fetcher)).rejects.toThrow('„Normal“');
        await expect(fetchLinkedFont(BASE.href, () => Promise.reject(new TypeError('Failed to fetch')))).rejects.toThrow('nicht holen');
    });
});
