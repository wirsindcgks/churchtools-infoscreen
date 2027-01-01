import { mount } from '@vue/test-utils';
import { defineComponent, h, reactive } from 'vue';
import { describe, expect, it } from 'vitest';
import { sampleAgenda, sampleSong } from '../agenda/sample';
import { normalizeAppointments } from '../appointments/normalize';
import { unreleasedPeople, type PeopleGroup } from '../groups/members';
import type { Group } from '../groups/normalize';
import { readSlide } from '../model/read';
import { makeSlide, textBlock } from '../model/testing';
import type { Block, GroupFields, MediaDoc, SlideDoc } from '../model/schema';
import type { Post } from '../posts/normalize';
import { provideStageContext, type StageContext } from './context';
import SlideView from './SlideView.vue';

const BERLIN = 'Europe/Berlin';
const style = { fontFamily: 'sans', fontSize: 40, fontWeight: 400 as const, color: '#fff', align: 'left' as const };

function render(slide: SlideDoc, overrides: Partial<StageContext> = {}, hiddenBlockId?: string) {
    const context = reactive<StageContext>({
        now: new Date('2026-10-04T08:00:00Z'),
        timeZone: BERLIN,
        clockConfirmed: true,
        churchName: 'Gemeinde am Markt',
        appointments: [],
        media: new Map(),
        ...overrides,
    });
    const Host = defineComponent({
        setup() {
            provideStageContext(context);
            return () => h(SlideView, { slide, width: 1920, height: 1080, hiddenBlockId });
        },
    });
    return mount(Host);
}

describe('the band behind a text (Plan.md F3)', () => {
    const highlight = { color: '#ff0000', opacity: 50 };
    const text = (type: 'text' | 'clock', style: object = {}) =>
        (type === 'text'
            ? { id: 't', type, x: 0, y: 0, width: 400, height: 100, text: 'Hallo', style: { ...baseStyle, ...style } }
            : { id: 't', type, x: 0, y: 0, width: 400, height: 100, format: 'time', style: { ...baseStyle, ...style } }) as Block;
    const baseStyle = { fontFamily: 'sans', fontSize: 40, fontWeight: 400, color: '#fff', align: 'left' };

    it('wraps the text of a text block in a span with the colour and strength', () => {
        const wrapper = render(makeSlide({ blocks: [text('text', { highlight })] }));
        const span = wrapper.get('[data-testid="text-inner"] span.highlight');
        expect(span.text()).toBe('Hallo');
        expect(span.attributes('style')).toContain('rgba(255, 0, 0, 0.5)');
        expect(render(makeSlide({ blocks: [text('text')] })).find('span.highlight').exists()).toBe(false);
    });

    it('keeps hiding the text while it is written on the stage', () => {
        const wrapper = render(makeSlide({ blocks: [text('text', { highlight })] }), {}, 't');
        expect(wrapper.get('[data-testid="text-inner"]').attributes('style')).toContain('visibility: hidden');
    });

    it('is only for the text block', () => {
        expect(render(makeSlide({ blocks: [text('clock', { highlight, shadow: 'soft' })] })).find('span.highlight').exists()).toBe(false);
    });
});

describe('rendering a slide', () => {
    it('renders the known blocks of a slide from a newer designer and skips the rest', () => {
        const fromTheFuture = {
            ...makeSlide(),
            blocks: [
                { ...textBlock('a', 'Bekannt'), shimmer: 'gold' },
                { id: 'b', type: 'hologram', x: 0, y: 0, width: 10, height: 10 },
            ],
        };
        const wrapper = render(readSlide(fromTheFuture).doc);
        expect(wrapper.text()).toContain('Bekannt');
        expect(wrapper.findAll('.block')).toHaveLength(1);
    });

    describe('rotation, opacity, shape and line (Plan.md F1)', () => {
        const frame = { x: 10, y: 20, width: 400, height: 100 };
        const shape = (extra: Record<string, unknown> = {}) =>
            ({ id: 's', type: 'shape', ...frame, fill: { kind: 'solid', color: '#334155' }, cornerRadius: 12, ...extra }) as Block;
        const line = (extra: Record<string, unknown> = {}) => ({ id: 'l', type: 'line', ...frame, color: '#ff0000', thickness: 8, dash: 'solid', ...extra }) as Block;
        const style = (block: Block, selector = '.block') => render(makeSlide({ blocks: [block] })).get(selector).attributes('style') ?? '';

        it('sets transform and opacity on the frame only when they are not neutral', () => {
            expect(style(shape())).not.toMatch(/transform|opacity/);
            expect(style(shape({ rotation: 0, opacity: 100 }))).not.toMatch(/transform|opacity/);
            expect(style(shape({ rotation: -30, opacity: 40 }))).toMatch(/transform: rotate\(-30deg\).*opacity: 0\.4/);
            expect(style(shape({ opacity: 0 }))).toContain('opacity: 0');
        });

        it('draws an ellipse with 50 % rounding whatever the corners say, and an edge as an inner shadow', () => {
            expect(style(shape(), '.fill')).toContain('border-radius: 12px');
            expect(style(shape({ shape: 'ellipse' }), '.fill')).toContain('border-radius: 50%');
            expect(style(shape({ border: { color: '#ffffff', width: 6 } }), '.fill')).toMatch(/box-shadow: .*0px 0px 0px 6px inset/);
            expect(style(shape({ border: { color: '#ffffff', width: 0 } }), '.fill')).not.toContain('box-shadow');
        });

        it('draws a solid line with round ends and a dashed one as a gradient, at most as thick as the frame', () => {
            const solid = style(line(), '.line');
            expect(solid).toContain('height: 8px');
            expect(solid).toContain('border-radius: 4px');
            const dashed = style(line({ dash: 'dashed' }), '.line');
            expect(dashed).toContain('repeating-linear-gradient');
            expect(dashed).toContain('24px');
            expect(dashed).toContain('40px');
            expect(style(line({ thickness: 300 }), '.line')).toContain('height: 100px');
        });
    });

    it('hides the text of the block named by hiddenBlockId and of no other (Plan.md 79, C4)', () => {
        const slide = makeSlide({ blocks: [textBlock('a', 'Eins'), textBlock('b', 'Zwei')] });
        const inner = render(slide, {}, 'b').findAll('[data-testid="text-inner"]');
        expect(inner[0]!.attributes('style') ?? '').not.toContain('visibility');
        expect(inner[1]!.attributes('style')).toContain('visibility: hidden');
    });

    it('positions blocks in stage pixels', () => {
        const wrapper = render(makeSlide({ blocks: [textBlock('a')] }));
        const frame = wrapper.find('.block').attributes('style');
        expect(frame).toContain('left: 100px');
        expect(frame).toContain('width: 800px');
    });

    it('shows the church name in the header block', () => {
        const header: Block = { id: 'h', type: 'church-header', x: 0, y: 0, width: 800, height: 80, showLogo: false, showName: true, style };
        expect(render(makeSlide({ blocks: [header] })).text()).toContain('Gemeinde am Markt');
    });

    it('shows the church logo beside the name, from the device copy when there is one', () => {
        const header: Block = { id: 'h', type: 'church-header', x: 0, y: 0, width: 800, height: 80, showLogo: true, showName: true, style };
        const logo = 'https://gemeinde.example/images/109/abc';
        const sized = `${logo}?w=800&h=80&fit=max`;
        const online = render(makeSlide({ blocks: [header] }), { churchLogo: logo });
        expect(online.find('.logo').attributes('src')).toBe(sized);
        expect(online.text()).toContain('Gemeinde am Markt');
        const offline = render(makeSlide({ blocks: [header] }), { churchLogo: logo, images: new Map([[sized, 'blob:x']]) });
        expect(offline.find('.logo').attributes('src')).toBe('blob:x');
    });

    it('shows the name alone when there is no logo, without an empty image', () => {
        const header: Block = { id: 'h', type: 'church-header', x: 0, y: 0, width: 800, height: 80, showLogo: true, showName: true, style };
        const wrapper = render(makeSlide({ blocks: [header] }), { churchLogo: null });
        expect(wrapper.find('img').exists()).toBe(false);
        expect(wrapper.text()).toContain('Gemeinde am Markt');
    });

    it('shows no clock rather than a wrong one while the device time is unconfirmed', () => {
        const clock: Block = { id: 'c', type: 'clock', x: 0, y: 0, width: 400, height: 80, format: 'time', style };
        expect(render(makeSlide({ blocks: [clock] })).find('.clock').text()).toBe('10:00');
        expect(render(makeSlide({ blocks: [clock] }), { clockConfirmed: false }).find('.clock').text()).toBe('');
    });

    it('lists appointments in local time and says so when there are none', () => {
        const list: Block = {
            id: 'l',
            type: 'appointment-list',
            x: 0,
            y: 0,
            width: 1600,
            height: 600,
            calendarIds: [2],
            horizonDays: 14,
            limit: 5,
            style,
        };
        const appointments = normalizeAppointments(
            [
                {
                    appointment: {
                        base: { id: 4, title: 'Gottesdienst', allDay: false, calendar: { id: 2, name: 'Gottesdienst' } },
                        calculated: { startDate: '2026-10-04T09:00:00Z', endDate: '2026-10-04T10:30:00Z' },
                    },
                },
            ],
            BERLIN,
        );
        expect(render(makeSlide({ blocks: [list] }), { appointments }).text()).toContain('11:00');
        expect(render(makeSlide({ blocks: [list] })).text()).toContain('Keine Termine');
    });

    it('requests images at block size with both dimensions and shows a placeholder for missing media', () => {
        const media: MediaDoc = {
            schema: { major: 1, minor: 0 },
            kind: 'media',
            id: 'm1',
            name: 'Plakat',
            fileId: 46,
            imageUrl: 'https://example.church.tools/images/46/hash',
        };
        const image: Block = { id: 'i', type: 'image', x: 0, y: 0, width: 960, height: 540, mediaId: 'm1', fit: 'contain' };
        const shown = render(makeSlide({ blocks: [image] }), { media: new Map([['m1', media]]) });
        expect(shown.find('img').attributes('src')).toContain('w=960&h=540');

        const missing = render(makeSlide({ blocks: [image] }));
        expect(missing.find('img').exists()).toBe(false);
        expect(missing.find('.placeholder').exists()).toBe(true);
    });
});

describe('pictures: crop, tone, corners and shadow (Plan.md F2)', () => {
    const medium: MediaDoc = { schema: { major: 1, minor: 0 }, kind: 'media', id: 'm1', name: 'Plakat', fileId: 46, imageUrl: 'https://example.church.tools/images/46/hash' };
    const image = (extra: Record<string, unknown> = {}) => ({ id: 'i', type: 'image', x: 0, y: 0, width: 960, height: 540, mediaId: 'm1', fit: 'cover', ...extra }) as Block;
    const drawn = (block: Block) => render(makeSlide({ blocks: [block] }), { media: new Map([['m1', medium]]) });

    it('sets the crop as object-position and a zoom about the same point', () => {
        const wrapper = drawn(image({ crop: { x: 20, y: 70, zoom: 2 } }));
        const style = wrapper.get('img').attributes('style');
        expect(style).toContain('object-position: 20% 70%');
        expect(style).toContain('transform: scale(2)');
        expect(style).toContain('transform-origin: 20% 70%');
        expect(drawn(image()).get('img').attributes('style')).not.toMatch(/transform|object-position/);
    });

    it('ignores the crop at "Ganz zeigen"', () => {
        expect(drawn(image({ fit: 'contain', crop: { x: 20, y: 70, zoom: 2 } })).get('img').attributes('style')).not.toMatch(/transform/);
    });

    it('sets the tone as a filter on the picture at both fits, nothing for none', () => {
        expect(drawn(image({ tone: 'darken' })).get('img').attributes('style')).toContain('filter: brightness(0.55)');
        expect(drawn(image({ fit: 'contain', tone: 'grayscale' })).get('img').attributes('style')).toContain('filter: grayscale(1)');
        expect(drawn(image({ tone: 'lighten' })).get('img').attributes('style')).toContain('brightness(1.35) contrast(0.7)');
        expect(drawn(image({ tone: 'none' })).get('img').attributes('style')).not.toContain('filter');
    });

    it('rounds and shades the frame only at "Füllen", for picture, video and gallery', () => {
        const frame = (block: Block) => drawn(block).get('.block').attributes('style');
        expect(frame(image({ cornerRadius: 24, shadow: 'soft' }))).toMatch(/border-radius: 24px.*box-shadow: .*rgba\(0, 0, 0, 0\.35\)/);
        expect(frame(image({ shadow: 'strong' }))).toContain('0px 16px 48px');
        expect(frame(image({ fit: 'contain', cornerRadius: 24, shadow: 'soft' }))).not.toMatch(/border-radius|box-shadow/);
        expect(frame(image({ shadow: 'none' }))).not.toContain('box-shadow');
        const video = { id: 'v', type: 'video', x: 0, y: 0, width: 400, height: 300, fit: 'cover', cornerRadius: 12, shadow: 'soft' } as Block;
        expect(frame(video)).toMatch(/border-radius: 12px/);
        expect(frame({ ...video, fit: 'contain' } as Block)).not.toContain('border-radius');
        const gallery = { id: 'g', type: 'slideshow', x: 0, y: 0, width: 400, height: 300, mediaIds: ['m1'], cornerRadius: 12, shadow: 'strong' } as Block;
        expect(frame(gallery)).toMatch(/border-radius: 12px.*box-shadow/);
        expect(frame({ ...gallery, fit: 'contain' } as Block)).not.toContain('box-shadow');
    });

    it('names the block on its frame', () => {
        expect(drawn(image()).get('.block').attributes('data-block-id')).toBe('i');
    });
});

describe('rendering posts (Plan.md 33)', () => {
    const post = (overrides: Partial<Post> = {}): Post => ({
        id: 4,
        groupId: 31,
        groupName: 'ISD-Beitragstest',
        color: '#14b8a6',
        groupInitials: 'I',
        groupImageUrl: null,
        title: 'Biete Akkuschrauber',
        content: 'Kann gern ausgeliehen werden.',
        publishedAt: new Date('2026-09-25T08:00:00Z'),
        expiresAt: null,
        author: 'Erika Beispiel',
        imageUrl: null,
        imageRatio: null,
        ...overrides,
    });
    const style = { fontFamily: 'sans', fontSize: 56, fontWeight: 400 as const, color: '#fff', align: 'left' as const };
    const postsBlock = (overrides: Partial<Extract<Block, { type: 'posts' }>> = {}): Block => ({
        id: 'p',
        type: 'posts',
        x: 0,
        y: 0,
        width: 1400,
        height: 700,
        groupIds: [31],
        limit: 3,
        maxAgeDays: 30,
        layout: 'card',
        showImage: true,
        showAuthor: false,
        showGroup: true,
        showTitle: true,
        showText: true,
        showDate: true,
        imageFit: 'cover',
        imageFocus: 'center',
        style,
        ...overrides,
    });

    it('shows the title, the group label and the text of the card', () => {
        const wrapper = render(makeSlide({ blocks: [postsBlock()] }), { posts: [post()] });
        expect(wrapper.get('[data-testid="posts-card"]').text()).toContain('Biete Akkuschrauber');
        expect(wrapper.get('[data-testid="posts-card"]').text()).toContain('ISD-Beitragstest');
        expect(wrapper.get('[data-testid="posts-card"]').text()).toContain('Kann gern ausgeliehen werden.');
    });

    it('shows the group\'s age in the head, "heute" and "vor N Tagen" (Plan.md, "Nachgezogen…")', () => {
        const now = new Date('2026-09-27T08:00:00Z');
        const today = render(makeSlide({ blocks: [postsBlock()] }), {
            now,
            posts: [post({ publishedAt: new Date('2026-09-27T06:00:00Z') })],
        });
        expect(today.get('[data-testid="posts-card"]').text()).toContain('heute');

        const twoDaysAgo = render(makeSlide({ blocks: [postsBlock()] }), {
            now,
            posts: [post({ publishedAt: new Date('2026-09-25T06:00:00Z') })],
        });
        expect(twoDaysAgo.get('[data-testid="posts-card"]').text()).toContain('vor 2 Tagen');
    });

    it('shows the group\'s initials without a picture, an image with one', () => {
        const initials = render(makeSlide({ blocks: [postsBlock()] }), { posts: [post()] });
        expect(initials.get('.hero-avatar').text()).toBe('I');
        expect(initials.find('.hero-avatar img').exists()).toBe(false);

        const withPicture = render(makeSlide({ blocks: [postsBlock()] }), {
            posts: [post({ groupImageUrl: 'https://example.church.tools/images/3/hash' })],
        });
        const avatar = withPicture.get('.hero-avatar img');
        expect(avatar.attributes('src')).toContain('w=');
        expect(avatar.attributes('src')).toContain('h=');
    });

    it('requests the image at block size with both dimensions', () => {
        const wrapper = render(makeSlide({ blocks: [postsBlock()] }), {
            posts: [post({ imageUrl: 'https://example.church.tools/images/9/hash', imageRatio: 1 })],
        });
        const src = wrapper.get('[data-testid="post-image"]').attributes('src');
        expect(src).toContain('w=');
        expect(src).toContain('h=');
    });

    it('shows the author only when showAuthor is set – the API hands the real name to anyone (G37)', () => {
        const off = render(makeSlide({ blocks: [postsBlock({ showAuthor: false })] }), { posts: [post()] });
        expect(off.find('[data-testid="post-author"]').exists()).toBe(false);
        const on = render(makeSlide({ blocks: [postsBlock({ showAuthor: true })] }), { posts: [post()] });
        expect(on.get('[data-testid="post-author"]').text()).toContain('Erika Beispiel');
    });

    it('puts the image before the text column, at most 60 % of the width, for a landscape block', () => {
        const wrapper = render(makeSlide({ blocks: [postsBlock({ width: 1400, height: 700 })] }), {
            posts: [post({ imageUrl: 'https://example.church.tools/images/9/hash', imageRatio: 1 })],
        });
        const card = wrapper.get('[data-testid="posts-card"]');
        expect(card.classes()).toContain('hero--landscape');
        const children = card.element.children;
        expect(children[0]?.getAttribute('data-testid')).toBe('post-image');
        const width = Number(/width:\s*([\d.]+)px/.exec(children[0]?.getAttribute('style') ?? '')?.[1]);
        expect(width).toBeLessThanOrEqual(1400 * 0.6);
    });

    it('puts the image above the text column for a portrait block', () => {
        const wrapper = render(makeSlide({ blocks: [postsBlock({ width: 700, height: 1000 })] }), {
            posts: [post({ imageUrl: 'https://example.church.tools/images/9/hash', imageRatio: 1 })],
        });
        const card = wrapper.get('[data-testid="posts-card"]');
        expect(card.classes()).toContain('hero--portrait');
        expect(card.element.children[0]?.getAttribute('data-testid')).toBe('post-image');
    });

    it('shows no image without one, or with showImage off', () => {
        const withoutUrl = render(makeSlide({ blocks: [postsBlock()] }), { posts: [post()] });
        expect(withoutUrl.find('[data-testid="post-image"]').exists()).toBe(false);
        const switchedOff = render(makeSlide({ blocks: [postsBlock({ showImage: false })] }), {
            posts: [post({ imageUrl: 'https://example.church.tools/images/9/hash', imageRatio: 1 })],
        });
        expect(switchedOff.find('[data-testid="post-image"]').exists()).toBe(false);
    });

    it('leaves hidden details out without leaving room (Plan.md 96)', () => {
        const card = (overrides: Partial<Extract<Block, { type: 'posts' }>>) =>
            render(makeSlide({ blocks: [postsBlock({ showAuthor: true, ...overrides })] }), { posts: [post()] }).get('[data-testid="posts-card"]');
        const noGroup = card({ showGroup: false });
        expect(noGroup.find('.hero-avatar').exists()).toBe(false);
        expect(noGroup.find('.hero-group').exists()).toBe(false);
        expect(noGroup.get('.hero-age').text()).toContain('Erika Beispiel');
        expect(card({ showDate: false }).get('.hero-age').text()).toBe('Erika Beispiel');
        expect(card({ showGroup: false, showAuthor: false, showDate: false }).find('.hero-head').exists()).toBe(false);
        expect(card({ showTitle: false }).find('.hero-title').exists()).toBe(false);
        expect(card({ showText: false }).find('.hero-body').exists()).toBe(false);
    });

    it('lets the image fill the card when no text is left', () => {
        const wrapper = render(
            makeSlide({ blocks: [postsBlock({ showGroup: false, showAuthor: false, showDate: false, showTitle: false, showText: false })] }),
            { posts: [post({ imageUrl: 'https://example.church.tools/images/9/hash', imageRatio: 1 })] },
        );
        expect(wrapper.find('.hero-text').exists()).toBe(false);
        const image = wrapper.get('[data-testid="post-image"]');
        expect(image.attributes('style')).toContain('width: 100%');
        expect(image.attributes('style')).toContain('height: 100%');
    });

    it('shows the whole best fitting picture with "Ganz zeigen" and sets object-position for the focus', () => {
        const images = [
            { url: 'https://example.church.tools/images/1/a', ratio: 0.8 },
            { url: 'https://example.church.tools/images/2/b', ratio: 1.9 },
        ];
        const multi = post({ imageUrl: images[0]!.url, imageRatio: 0.8, images });
        const contain = render(makeSlide({ blocks: [postsBlock({ imageFit: 'contain', showGroup: false, showAuthor: false, showDate: false, showTitle: false, showText: false })] }), { posts: [multi] });
        const image = contain.get('[data-testid="post-image"]');
        expect(image.attributes('src')).toContain('/images/2/b');
        expect(image.attributes('src')).toContain('fit=max');
        expect(image.attributes('style')).toContain('object-fit: contain');
        const first = render(makeSlide({ blocks: [postsBlock({ imageFit: 'contain' })] }), { posts: [multi] });
        expect(first.get('[data-testid="post-image"]').attributes('src')).toContain('fit=max');

        const fill = render(makeSlide({ blocks: [postsBlock({ imageFocus: 'top' })] }), { posts: [multi] }).get('[data-testid="post-image"]');
        expect(fill.attributes('src')).toContain('/images/1/a');
        expect(fill.attributes('src')).toContain('fit=max');
        expect(fill.attributes('style')).toContain('object-position: 50% 0%');
        const centred = render(makeSlide({ blocks: [postsBlock()] }), { posts: [multi] }).get('[data-testid="post-image"]');
        expect(centred.attributes('src')).toContain('fit=crop');
    });

    it('drops hidden parts of a list row without an empty column', () => {
        const row = (overrides: Partial<Extract<Block, { type: 'posts' }>>) =>
            render(makeSlide({ blocks: [postsBlock({ layout: 'list', ...overrides })] }), { posts: [post()] }).get('[data-testid="post-row"]');
        expect(row({ showTitle: false }).find('.title').exists()).toBe(false);
        expect(row({ showTitle: false, showText: false }).find('.body').exists()).toBe(false);
        const bare = row({ showGroup: false, showDate: false });
        expect(bare.attributes('style')).toContain('grid-template-columns: minmax(0px, 1fr)');
        expect(row({}).attributes('style')).toContain('grid-template-columns: auto minmax(0px, 1fr) auto');
    });

    it('never renders a <p>, whose font size a ChurchTools host page would otherwise override', () => {
        const wrapper = render(makeSlide({ blocks: [postsBlock()] }), { posts: [post()] });
        expect(wrapper.findAll('p')).toHaveLength(0);
    });

    it('shows rows in the list layout', () => {
        const wrapper = render(makeSlide({ blocks: [postsBlock({ layout: 'list' })] }), {
            posts: [post(), post({ id: 5, title: 'Zweiter Beitrag' })],
        });
        expect(wrapper.findAll('[data-testid="post-row"]')).toHaveLength(2);
        expect(wrapper.get('[data-testid="posts-list"]').text()).toContain('Zweiter Beitrag');
    });

    it('shows a calm message without posts, in both layouts', () => {
        expect(render(makeSlide({ blocks: [postsBlock()] })).get('[data-testid="posts-empty"]').text()).toBe(
            'Keine aktuellen Beiträge',
        );
        expect(
            render(makeSlide({ blocks: [postsBlock({ layout: 'list' })] })).get('[data-testid="posts-empty"]').text(),
        ).toBe('Keine aktuellen Beiträge');
    });
});

describe('rendering groups (Plan.md 43)', () => {
    const group = (overrides: Partial<Group> = {}): Group => ({
        id: 8,
        name: 'Kinderkirche',
        note: 'Kinder ab 3 Jahren sind herzlich willkommen.',
        imageUrl: null,
        weekday: 'Sonntag',
        weekdaySort: 7,
        meetingTime: '10:00',
        targetGroup: 'Kinder',
        category: 'Kinder & Jugend',
        color: '#14b8a6',
        leaders: [{ name: 'Erika Beispiel', imageUrl: 'https://example.church.tools/images/406/hash' }],
        freePlaces: 3,
        waitinglist: false,
        publicUrl: 'https://example.church.tools/publicgroup/8',
        ...overrides,
    });
    // The block's own default (schema 1.14): every item on but the leaders.
    const DEFAULT_SHOW: GroupFields = {
        name: true,
        image: true,
        when: true,
        targetGroup: true,
        category: true,
        note: true,
        leaders: false,
        leaderImages: false,
        places: true,
        qr: true,
    };
    const style = { fontFamily: 'sans', fontSize: 56, fontWeight: 400 as const, color: '#fff', align: 'left' as const };
    const groupsBlock = (overrides: Partial<Extract<Block, { type: 'groups' }>> = {}): Block => ({
        id: 'g',
        type: 'groups',
        x: 0,
        y: 0,
        width: 1400,
        height: 700,
        parentGroupId: 10,
        groupIds: [],
        sort: 'weekday',
        layout: 'card',
        perPage: 1,
        show: DEFAULT_SHOW,
        style,
        ...overrides,
    });
    const withGroups = (...groups: Group[]): Partial<StageContext> => ({
        groupHomepages: [{ parentGroupId: 10, groups }],
    });

    it('shows the name, weekday and time, free places, the description and a QR code', () => {
        const card = render(makeSlide({ blocks: [groupsBlock()] }), withGroups(group())).get('[data-testid="groups-card"]');
        expect(card.text()).toContain('Kinderkirche');
        expect(card.text()).toContain('Sonntag · 10:00');
        expect(card.text()).toContain('Noch 3 Plätze frei');
        expect(card.text()).toContain('Kinder ab 3 Jahren sind herzlich willkommen.');
        expect(card.find('[data-testid="group-qr"]').exists()).toBe(true);
    });

    it('hides the leaders unless switched on', () => {
        const context = withGroups(group());
        const off = render(makeSlide({ blocks: [groupsBlock()] }), context);
        expect(off.find('[data-testid="group-leaders"]').exists()).toBe(false);
        const on = render(makeSlide({ blocks: [groupsBlock({ show: { ...DEFAULT_SHOW, leaders: true } })] }), context);
        expect(on.get('[data-testid="group-leaders"]').text()).toContain('Erika Beispiel');
    });

    it('leaves out each item its own switch turns off (name, image, when, places, qr)', () => {
        const context = withGroups(group({ imageUrl: 'https://example.church.tools/images/8/hash' }));
        const withShow = (show: Partial<GroupFields>) =>
            render(makeSlide({ blocks: [groupsBlock({ show: { ...DEFAULT_SHOW, ...show } })] }), context).get(
                '[data-testid="groups-card"]',
            );

        expect(withShow({}).text()).toContain('Kinderkirche');
        expect(withShow({ name: false }).text()).not.toContain('Kinderkirche');

        expect(withShow({}).find('img').exists()).toBe(true);
        expect(withShow({ image: false }).find('img').exists()).toBe(false);

        expect(withShow({}).text()).toContain('Sonntag');
        expect(withShow({ when: false }).text()).not.toContain('Sonntag');

        expect(withShow({}).text()).toContain('Plätze frei');
        expect(withShow({ places: false }).text()).not.toContain('Plätze frei');

        expect(withShow({}).find('[data-testid="group-qr"]').exists()).toBe(true);
        expect(withShow({ qr: false }).find('[data-testid="group-qr"]').exists()).toBe(false);
    });

    it('shows rows in the list layout and no QR code', () => {
        const wrapper = render(
            makeSlide({ blocks: [groupsBlock({ layout: 'list' })] }),
            withGroups(group(), group({ id: 9, name: 'Hauskreis' })),
        );
        expect(wrapper.findAll('[data-testid="group-row"]')).toHaveLength(2);
        expect(wrapper.get('[data-testid="groups-list"]').text()).toContain('Hauskreis');
        expect(wrapper.find('[data-testid="group-qr"]').exists()).toBe(false);
    });

    it('shows a calm message without a chosen homepage, and without groups on the chosen one', () => {
        expect(
            render(makeSlide({ blocks: [groupsBlock({ parentGroupId: undefined })] })).get('[data-testid="groups-empty"]').text(),
        ).toBe('Keine Gruppen-Homepage gewählt');
        expect(
            render(makeSlide({ blocks: [groupsBlock()] }), { groupHomepages: [{ parentGroupId: 10, groups: [] }] })
                .get('[data-testid="groups-empty"]')
                .text(),
        ).toBe('Keine Gruppen');
    });

    it('with a chosen selection shows only those groups, in their order', () => {
        const wrapper = render(
            makeSlide({ blocks: [groupsBlock({ layout: 'list', groupIds: [9, 8] })] }),
            withGroups(group(), group({ id: 9, name: 'Hauskreis' })),
        );
        const rows = wrapper.findAll('[data-testid="group-row"]');
        expect(rows.map((r) => r.text())).toEqual([expect.stringContaining('Hauskreis'), expect.stringContaining('Kinderkirche')]);
    });

    describe('several groups a page (wish of the user, 2026-09-29)', () => {
        const three = [group({ id: 1, name: 'Alpha' }), group({ id: 2, name: 'Beta' }), group({ id: 3, name: 'Gamma' })];

        it('shows perPage cards side by side in a wide block, each shaped like its own cell', () => {
            const wide = groupsBlock({ width: 1600, height: 900, groupIds: [1, 2, 3], perPage: 2 });
            const wrapper = render(makeSlide({ blocks: [wide] }), withGroups(...three));
            const cards = wrapper.findAll('[data-testid="group-card"]');
            expect(cards.map((c) => c.get('.group-name').text())).toEqual(['Alpha', 'Beta']);
            // A 16:9 block, 56 × 0.4 apart: two cells of 788.8 px next to a height of 900 − 50.4 → portrait cards.
            expect(cards[0]!.classes()).toContain('hero--portrait');
            expect(cards[0]!.attributes('style')).toContain('width: 788.8px');
            expect(wrapper.find('.cells').classes()).toContain('cells--row');
        });

        it('stacks them in a tall block', () => {
            const wrapper = render(
                makeSlide({ blocks: [groupsBlock({ width: 700, height: 1400, groupIds: [1, 2], perPage: 2 })] }),
                withGroups(...three),
            );
            expect(wrapper.find('.cells').classes()).toContain('cells--column');
            expect(wrapper.findAll('[data-testid="group-card"]')).toHaveLength(2);
        });

        it('shows the page bar with the page count and reports the pages to the rotation, like the appointment list', () => {
            const pages: Record<string, number> = {};
            const wrapper = render(makeSlide({ blocks: [groupsBlock({ perPage: 2 })] }), { ...withGroups(...three), pages });
            expect(wrapper.get('[data-testid="groups-pager"]').text()).toContain('1/2');
            expect(pages.g).toBe(2);
        });

        it('shows no page bar when everything fits one page', () => {
            const pages: Record<string, number> = {};
            const wrapper = render(makeSlide({ blocks: [groupsBlock({ perPage: 3 })] }), { ...withGroups(...three), pages });
            expect(wrapper.findAll('[data-testid="group-card"]')).toHaveLength(3);
            expect(wrapper.find('[data-testid="groups-pager"]').exists()).toBe(false);
            expect(pages.g).toBe(1);
        });
    });

    it('reads **bold** in the description as in posts, and keeps its paragraphs as lines', () => {
        const note = 'In der **Kinderkirche** gestaltest du Angebote.\n\nKomm vorbei!';
        const card = render(makeSlide({ blocks: [groupsBlock()] }), withGroups(group({ note }))).get('[data-testid="group-note"]');
        expect(card.find('strong').text()).toBe('Kinderkirche');
        expect(card.text()).not.toContain('**');
        expect(card.text()).toContain('Komm vorbei!');
    });

    describe('after the second test (wish of the user, 2026-09-29)', () => {
        it('shows a leader\'s picture only with both switches on', () => {
            const context = withGroups(group());
            const namesOnly = render(makeSlide({ blocks: [groupsBlock({ show: { ...DEFAULT_SHOW, leaders: true } })] }), context);
            expect(namesOnly.get('[data-testid="group-leaders"]').text()).toContain('Erika Beispiel');
            expect(namesOnly.find('[data-testid="leader-image"]').exists()).toBe(false);
            const pictureWithoutNames = render(
                makeSlide({ blocks: [groupsBlock({ show: { ...DEFAULT_SHOW, leaderImages: true } })] }),
                context,
            );
            expect(pictureWithoutNames.find('[data-testid="leader-image"]').exists()).toBe(false);
            const both = render(
                makeSlide({ blocks: [groupsBlock({ show: { ...DEFAULT_SHOW, leaders: true, leaderImages: true } })] }),
                context,
            );
            expect(both.get('[data-testid="leader-image"]').attributes('src')).toContain('/images/406/hash');
        });

        it('gives each fact its own line with a symbol', () => {
            const card = render(makeSlide({ blocks: [groupsBlock()] }), withGroups(group()));
            expect(card.get('[data-testid="group-fact-when"]').text()).toBe('Sonntag · 10:00');
            expect(card.get('[data-testid="group-fact-who"]').text()).toBe('Kinder');
            expect(card.get('[data-testid="group-fact-category"]').text()).toBe('Kinder & Jugend');
            expect(card.get('[data-testid="group-fact-places"]').text()).toBe('Noch 3 Plätze frei');
            expect(card.find('[data-testid="group-fact-when"] svg').exists()).toBe(true);
            expect(card.find('[data-testid="group-fact-who"]').exists()).toBe(true);
            const without = render(
                makeSlide({ blocks: [groupsBlock({ show: { ...DEFAULT_SHOW, targetGroup: false } })] }),
                withGroups(group()),
            );
            expect(without.find('[data-testid="group-fact-who"]').exists()).toBe(false);
        });

        it('sizes the QR code by the code alone – no width on its box that the page could count padding into', () => {
            const qr = render(makeSlide({ blocks: [groupsBlock()] }), withGroups(group())).get('[data-testid="group-qr"]');
            expect(qr.attributes('style') ?? '').not.toContain('width');
            expect(qr.get('svg').attributes('style')).toContain('width');
        });

        it('puts the colour bar before the image, down the whole card', () => {
            const card = render(makeSlide({ blocks: [groupsBlock()] }), withGroups(group({ imageUrl: 'https://example.church.tools/images/5/x' })))
                .get('[data-testid="group-card"]');
            expect(card.element.firstElementChild?.classList.contains('group-bar')).toBe(true);
            expect(card.find('.hero-content img').exists()).toBe(true);
        });
    });
});

describe('the room at an appointment (Plan.md 50)', () => {
    const frame = { x: 0, y: 0, width: 1600, height: 600, calendarIds: [2], style };
    const appointment = (location: { name?: string; addition?: string } | null, bookings: unknown[] = []) =>
        normalizeAppointments(
            [
                {
                    appointment: {
                        base: { id: 4, title: 'Gottesdienst', allDay: false, calendar: { id: 2, name: 'Gottesdienst' }, address: location },
                        calculated: { startDate: '2026-10-04T09:00:00Z', endDate: '2026-10-04T10:30:00Z' },
                    },
                    bookings,
                } as never,
            ],
            BERLIN,
            [
                { id: 1, name: 'Saal' },
                { id: 3, name: 'Raum 01' },
            ],
        );
    const booked = (...ids: number[]) => ids.map((resourceId) => ({ base: { id: resourceId, resourceId, statusId: 2 } }));
    const next = (layout: 'classic' | 'card', showRooms = true): Block => ({ id: 'n', type: 'next-appointment', ...frame, layout, showRooms, showImage: false });
    const list = (layout: 'rows' | 'cards', showRooms = true): Block => ({ id: 'l', type: 'appointment-list', ...frame, horizonDays: 14, limit: 5, layout, showRooms });
    const place = (block: Block, appointments: ReturnType<typeof appointment>, testid: string) =>
        render(makeSlide({ blocks: [block] }), { appointments }).find(`[data-testid="${testid}"]`);

    it('shows the place alone where one is entered – the booked rooms do not double it', () => {
        const place_ = { name: 'Gemeindezentrum' };
        expect(place(next('card'), appointment(place_, booked(1)), 'next-place').text()).toBe('Gemeindezentrum');
        expect(place(next('classic'), appointment(place_, booked(1, 3)), 'next-place').text()).toBe('Gemeindezentrum');
        expect(place(list('cards'), appointment(place_, booked(1, 3)), 'list-place').text()).toBe('Gemeindezentrum');
        expect(place(list('cards'), appointment({ name: 'Saal' }, booked(1)), 'list-place').text()).toBe('Saal');
    });

    it('fills in the rooms where no place is entered, several separated by commas', () => {
        expect(place(next('card'), appointment(null, booked(1, 3)), 'next-place').text()).toBe('Saal, Raum 01');
        expect(place(list('cards'), appointment(null, booked(1, 3)), 'list-place').text()).toBe('Saal, Raum 01');
    });

    it('shows the room alone without a place, and the place alone without a room', () => {
        expect(place(next('card'), appointment(null, booked(1)), 'next-place').text()).toBe('Saal');
        expect(place(next('classic'), appointment(null, booked(1)), 'next-place').text()).toBe('Saal');
        expect(place(next('card'), appointment({ name: 'Gemeindezentrum' }), 'next-place').text()).toBe('Gemeindezentrum');
        // The plain layout shows no place of its own: without a room it stays as it was.
        expect(place(next('classic'), appointment({ name: 'Gemeindezentrum' }), 'next-place').exists()).toBe(false);
    });

    it('puts the place in the date column of a card, and leaves out the rooms of a calendar the block names', () => {
        const place_ = { name: 'Gemeindezentrum' };
        const cards = { ...list('cards'), roomsOffCalendarIds: [2] } as Block;
        const found = render(makeSlide({ blocks: [cards] }), { appointments: appointment(place_, booked(1)) });
        expect(found.find('.card-when [data-testid="list-place"]').text()).toBe('Gemeindezentrum');
        expect(place({ ...next('card'), roomsOffCalendarIds: [2] } as Block, appointment(place_, booked(1)), 'next-place').text()).toBe('Gemeindezentrum');
        // The plain layout shows the place only with rooms: a calendar left out has none.
        expect(place({ ...next('classic'), roomsOffCalendarIds: [2] } as Block, appointment(place_, booked(1)), 'next-place').exists()).toBe(false);
        // Without a place, a calendar left out has no line; another calendar is left out: the rooms stay.
        expect(place({ ...list('cards'), roomsOffCalendarIds: [2] } as Block, appointment(null, booked(1)), 'list-place').exists()).toBe(false);
        expect(place({ ...list('cards'), roomsOffCalendarIds: [9] } as Block, appointment(null, booked(1)), 'list-place').text()).toBe('Saal');
    });

    it('shows no room where the block does not ask, and none in rows that do not ask either', () => {
        const place_ = { name: 'Gemeindezentrum' };
        expect(place(next('card', false), appointment(place_, booked(1)), 'next-place').text()).toBe('Gemeindezentrum');
        expect(place(list('cards', false), appointment(place_, booked(1)), 'list-place').text()).toBe('Gemeindezentrum');
        const rows = render(makeSlide({ blocks: [list('rows', false)] }), { appointments: appointment(null, booked(1)) });
        expect(rows.text()).not.toContain('Saal');
        expect(rows.find('[data-testid="list-place"]').exists()).toBe(false);
    });

    it('names the rooms at the right end of a row, the place first, nothing without text (schema 1.34)', () => {
        expect(place(list('rows'), appointment(null, booked(1, 3)), 'list-place').text()).toBe('Saal, Raum 01');
        expect(place(list('rows'), appointment({ name: 'Gemeindezentrum' }, booked(1)), 'list-place').text()).toBe('Gemeindezentrum');
        expect(place(list('rows'), appointment(null), 'list-place').exists()).toBe(false);
        const row = render(makeSlide({ blocks: [list('rows')] }), { appointments: appointment(null, booked(1)) }).get('li.row');
        expect(row.classes()).toContain('row--place');
        const bare = render(makeSlide({ blocks: [list('rows')] }), { appointments: appointment(null) }).get('li.row');
        expect(bare.classes()).not.toContain('row--place');
    });

    it('shows no column in the rows of a list from before 1.34, and rooms as cards (roomsInRows false)', () => {
        const old = (layout: 'rows' | 'cards') => ({ ...list(layout), roomsInRows: false }) as Block;
        expect(place(old('rows'), appointment(null, booked(1)), 'list-place').exists()).toBe(false);
        expect(place(old('cards'), appointment(null, booked(1)), 'list-place').text()).toBe('Saal');
    });

    it('leaves out the rooms a block switched off – the appointment stays (schema 1.34)', () => {
        const off = (extra: object) => ({ ...list('rows'), ...extra }) as Block;
        expect(place(off({ roomsOffIds: [1] }), appointment(null, booked(1, 3)), 'list-place').text()).toBe('Raum 01');
        expect(place(off({ roomsOffIds: [] }), appointment(null, booked(1, 3)), 'list-place').text()).toBe('Saal, Raum 01');
        const none = render(makeSlide({ blocks: [off({ roomsOffIds: [1, 3] })] }), { appointments: appointment(null, booked(1, 3)) });
        expect(none.text()).toContain('Gottesdienst');
        expect(none.find('[data-testid="list-place"]').exists()).toBe(false);
        expect(place({ ...next('card'), roomsOffIds: [3] } as Block, appointment(null, booked(1, 3)), 'next-place').text()).toBe('Saal');
        expect(place({ ...next('classic'), roomsOffIds: [1, 3] } as Block, appointment(null, booked(1, 3)), 'next-place').exists()).toBe(false);
    });

    it('leaves out the calendar badge of the cards with "Kalender zeigen" off (schema 1.35, Plan.md 85)', () => {
        const badge = (block: Block) => render(makeSlide({ blocks: [block] }), { appointments: appointment(null) }).find('.badge');
        expect(badge(list('cards')).exists()).toBe(true);
        expect(badge(next('card')).exists()).toBe(true);
        expect(badge({ ...list('cards'), showCalendar: false } as Block).exists()).toBe(false);
        expect(badge({ ...next('card'), showCalendar: false } as Block).exists()).toBe(false);
        const card = render(makeSlide({ blocks: [{ ...list('cards'), showCalendar: false } as Block] }), { appointments: appointment(null) }).get('[data-testid="list-card"]');
        expect(card.classes()).toContain('card--no-badge');
    });
});

describe('rendering rooms (Plan.md 46)', () => {
    const roomsBlock = (overrides: Partial<Extract<Block, { type: 'rooms' }>> = {}): Block => ({
        id: 'r',
        type: 'rooms',
        x: 0,
        y: 0,
        width: 1400,
        height: 700,
        rooms: [
            { resourceId: 1, hint: '1. OG, links', showTitles: true },
            { resourceId: 2, hint: '', showTitles: false },
        ],
        layout: 'overview',
        days: 1,
        style,
        ...overrides,
    });
    // `now` of `render` is 10:00 Berlin on 2026-10-04.
    const booking = (id: number, resourceId: number, title: string | null, from: string, to: string) => ({
        id,
        resourceId,
        title,
        start: new Date(`2026-10-04T${from}:00Z`),
        end: new Date(`2026-10-04T${to}:00Z`),
        allDay: false,
    });
    const rooms = [
        { resourceId: 1, name: 'Saal', bookings: [booking(1, 1, 'Gottesdienst', '07:30', '09:30'), booking(2, 1, 'Chor', '12:00', '13:00')] },
        { resourceId: 2, name: 'Gruppenraum 1', bookings: [booking(3, 2, 'Gespräch Familie X', '12:00', '13:00')] },
    ];

    it('shows a calm placeholder until rooms are chosen', () => {
        expect(render(makeSlide({ blocks: [roomsBlock({ rooms: [] })] }), { rooms }).get('[data-testid="rooms-placeholder"]').text()).toBe('Räume wählen');
    });

    it('shows each room with its way-finder and bookings, the running one marked, and "Belegt" where titles are off', () => {
        const wrapper = render(makeSlide({ blocks: [roomsBlock()] }), { rooms });
        const rows = wrapper.findAll('[data-testid="room-row"]');
        expect(rows).toHaveLength(2);
        expect(rows[0]!.text()).toContain('1. OG, links');
        expect(rows[0]!.get('[data-now]').text()).toContain('09:30–11:30');
        expect(rows[1]!.text()).toContain('Belegt');
        expect(wrapper.text()).not.toContain('Familie X');
    });

    it('says so when nothing is booked any more', () => {
        const free = rooms.map((r) => ({ ...r, bookings: [] }));
        const wrapper = render(makeSlide({ blocks: [roomsBlock()] }), { rooms: free });
        expect(wrapper.get('[data-testid="rooms-empty"]').text()).toBe('Heute sind keine Räume belegt.');
    });

    it('tells an unreadable room apart from an empty day: no data at all is "nicht verfügbar"', () => {
        const wrapper = render(makeSlide({ blocks: [roomsBlock()] }), { rooms: [] });
        expect(wrapper.get('[data-testid="rooms-unreadable"]').text()).toBe('Raumbelegung nicht verfügbar');
        expect(wrapper.find('[data-testid="rooms-empty"]').exists()).toBe(false);
    });

    it('shows the door sign of the first room', () => {
        const wrapper = render(makeSlide({ blocks: [roomsBlock({ layout: 'door' })] }), { rooms });
        expect(wrapper.get('[data-testid="door-name"]').text()).toBe('Saal');
        expect(wrapper.get('[data-testid="door-current"]').text()).toBe('Gottesdienst');
        expect(wrapper.get('[data-testid="door-state"]').text()).toContain('bis 11:30');
        expect(wrapper.get('[data-testid="door-next"]').text()).toContain('Chor');
    });

    it('reports one page for the door sign and at least one for the overview, for the rotation', () => {
        const pages: Record<string, number> = {};
        render(makeSlide({ blocks: [roomsBlock()] }), { rooms, pages });
        expect(pages.r).toBe(1);
    });
});

describe('the social media block (Plan.md 80)', () => {
    const social = (extra: Record<string, unknown> = {}) =>
        ({ id: 'so', type: 'social', x: 0, y: 0, width: 900, height: 360, links: [{ url: 'instagram.com/wirsindcgks' }, { url: 'https://www.youtube.com/@Gemeinde', label: 'Unser Kanal' }, { url: '  ' }, { url: 'gemeinde.de/kontakt' }], style, ...extra }) as Block;
    const draw = (extra?: Record<string, unknown>) => render(makeSlide({ blocks: [social(extra)] }));

    it('draws a line per link with its mark and name, skipping an empty address, a label winning over the name', () => {
        const view = draw();
        expect(view.findAll('[data-testid="social-row"]')).toHaveLength(3);
        expect(view.findAll('[data-testid="social-name"]').map((n) => n.text())).toEqual(['wirsindcgks', 'Unser Kanal', 'gemeinde.de/kontakt']);
        expect(view.find('[data-testid="social-mark-instagram"]').exists()).toBe(true);
        expect(view.find('[data-testid="social-mark-youtube"]').exists()).toBe(true);
        expect(view.find('[data-testid="social-mark-website"]').exists()).toBe(true);
    });

    it('puts the mark on a tile in the brand colour, Instagram with a gradient of its own per block, unless the colours are off', () => {
        const view = draw();
        expect(view.findAll('.social-tile')).toHaveLength(3);
        expect(view.find('linearGradient').exists()).toBe(true);
        expect(draw({ brandColors: false }).find('.social-tile').exists()).toBe(false);
        const two = render(makeSlide({ blocks: [social(), social({ id: 'so2' })] }));
        const ids = two.findAll('linearGradient').map((g) => g.attributes('id'));
        expect(ids).toHaveLength(2);
        expect(new Set(ids).size).toBe(2);
        expect(ids.every((id) => id!.includes('so'))).toBe(true);
    });

    it('arranges the lines in a column or in a row', () => {
        expect(draw().find('.social-lines--row').exists()).toBe(false);
        expect(draw({ layout: 'row' }).find('.social-lines--row').exists()).toBe(true);
    });

    it('shows a calm placeholder without a link, and with only empty addresses', () => {
        for (const links of [[], [{ url: ' ' }]]) {
            const view = draw({ links });
            expect(view.find('.placeholder').exists()).toBe(true);
            expect(view.find('[data-testid="social-row"]').exists()).toBe(false);
        }
    });
});

describe('rendering people (Plan.md 112)', () => {
    const peopleBlock = (overrides: Partial<Extract<Block, { type: 'people' }>> = {}): Block => ({
        id: 'p1',
        type: 'people',
        x: 0,
        y: 0,
        width: 1600,
        height: 800,
        roleIds: [],
        fieldKeys: ['2'],
        sort: 'last-name',
        showImage: true,
        layout: 'card',
        columns: 3,
        rows: 2,
        style,
        ...overrides,
    });
    const person = (first: string, last: string, extra: Partial<PeopleGroup['people'][number]> = {}) => ({
        firstName: first,
        lastName: last,
        name: `${first} ${last}`,
        imageUrl: null,
        roleId: 5,
        fields: { '2': 'Pastorin', '5': '12' },
        ...extra,
    });
    const group = (...people: PeopleGroup['people']): PeopleGroup => ({ groupId: 40, standard: true, denied: false, people, roles: [{ id: 5, name: 'Teilnehmer' }], fields: [] });

    it('shows a card per person with the name and the chosen fields only', () => {
        const wrapper = render(makeSlide({ blocks: [peopleBlock()] }), { people: [group(person('Anna', 'Berg'), person('Ben', 'Adler'))] });
        expect(wrapper.findAll('[data-testid="person-card"]')).toHaveLength(2);
        expect(wrapper.findAll('[data-testid="person-name"]').map((n) => n.text())).toEqual(['Ben Adler', 'Anna Berg']);
        const text = wrapper.get('[data-testid="people-cards"]').text();
        expect(text).toContain('Pastorin');
        expect(text).not.toContain('12');
    });

    it('shows the entries in their order, the role on the card too, and the same order in the list (schema 1.56)', () => {
        const anna = person('Anna', 'Berg', { personFields: { city: 'Kassel' } });
        const read: PeopleGroup = { ...group(anna), personFieldKeys: ['city'] };
        const entries = [{ key: 'person:city' }, { key: 'role' }, { key: 'member:2' }];
        const card = render(makeSlide({ blocks: [peopleBlock({ entries, fieldKeys: ['2'], personFieldKeys: ['city'] })] }), { people: [read] });
        expect(card.findAll('[data-testid="person-field"]').map((f) => f.text())).toEqual(['Kassel', 'Teilnehmer', 'Pastorin']);
        const list = render(makeSlide({ blocks: [peopleBlock({ entries, fieldKeys: ['2'], personFieldKeys: ['city'], layout: 'list' })] }), { people: [read] });
        expect(list.get('[data-testid="person-meta"]').text()).toBe('Kassel · Teilnehmer · Pastorin');
        const noRole = render(makeSlide({ blocks: [peopleBlock({ entries: [{ key: 'member:2' }], layout: 'list' })] }), { people: [read] });
        expect(noRole.get('[data-testid="person-meta"]').text()).toBe('Pastorin');
    });

    it('shows pinned entries at the right: beside the row in the list, in the name\'s line on a card (schema 1.57, Plan.md 131 B)', () => {
        const anna = person('Anna', 'Berg', { personFields: { city: 'Kassel' } });
        const read: PeopleGroup = { ...group(anna), personFieldKeys: ['city'] };
        const entries = [{ key: 'person:city', right: true as const }, { key: 'role' }, { key: 'member:2', right: true as const }];
        const patch = { entries, fieldKeys: ['2'], personFieldKeys: ['city' as const] };
        const list = render(makeSlide({ blocks: [peopleBlock({ ...patch, layout: 'list' })] }), { people: [read] });
        expect(list.get('[data-testid="person-aside"]').text()).toBe('Kassel · Pastorin');
        expect(list.get('[data-testid="person-meta"]').text()).toBe('Teilnehmer');
        const card = render(makeSlide({ blocks: [peopleBlock(patch)] }), { people: [read] });
        expect(card.get('.card-head [data-testid="person-aside"]').text()).toBe('Kassel · Pastorin');
        expect(card.get('.card-head [data-testid="person-name"]').text()).toBe('Anna Berg');
        expect(card.findAll('[data-testid="person-field"]').map((f) => f.text())).toEqual(['Teilnehmer']);
        for (const layout of ['list', 'card'] as const) {
            const plain = render(makeSlide({ blocks: [peopleBlock({ entries: [{ key: 'member:2' }], fieldKeys: ['2'], layout })] }), { people: [read] });
            expect(plain.find('[data-testid="person-aside"]').exists()).toBe(false);
        }
    });

    it('shows the person fields after the member fields, only those the group was read for – a withdrawn one is gone (schema 1.54)', () => {
        const anna = person('Anna', 'Berg', { personFields: { email: 'anna@example.org', city: 'Kassel' } });
        const read: PeopleGroup = { ...group(anna), personFieldKeys: ['email', 'city'] };
        const block = peopleBlock({ personFieldKeys: ['city', 'email'] });
        const fields = render(makeSlide({ blocks: [block] }), { people: [read] }).findAll('[data-testid="person-field"]').map((f) => f.text());
        expect(fields).toEqual(['Pastorin', 'Kassel', 'anna@example.org']);
        // The administrator withdrew the e-mail: the next read no longer holds it, the block still names it.
        const withdrawn: PeopleGroup = { ...group(person('Anna', 'Berg', { personFields: { city: 'Kassel' } })), personFieldKeys: ['city'] };
        expect(render(makeSlide({ blocks: [block] }), { people: [withdrawn] }).findAll('[data-testid="person-field"]').map((f) => f.text())).toEqual(['Pastorin', 'Kassel']);
        // Not read for this group at all (no release): nothing, however the block is set.
        expect(render(makeSlide({ blocks: [block] }), { people: [group(anna)] }).findAll('[data-testid="person-field"]').map((f) => f.text())).toEqual(['Pastorin']);
    });

    it('shows a comment field formatted on the card and in one line in the list, a date and time in the instance time zone', () => {
        const people: PeopleGroup = {
            ...group(person('Anna', 'Berg', { fields: { '2': '**Sprechzeit** Di', '7': '2026-11-24T18:30:00Z' } })),
            fields: [{ key: '2', name: 'Kommentar', format: 'markdown' }, { key: '7', name: 'Zeit', format: 'datetime' }],
        };
        const block = peopleBlock({ fieldKeys: ['2', '7'] });
        const card = render(makeSlide({ blocks: [block] }), { people: [people] });
        expect(card.get('[data-testid="people-cards"] strong').text()).toBe('Sprechzeit');
        expect(card.findAll('[data-testid="person-field"]').map((f) => f.text())).toEqual(['Sprechzeit Di', '24.11.2026, 19:30']);
        const list = render(makeSlide({ blocks: [peopleBlock({ fieldKeys: ['2', '7'], layout: 'list' })] }), { people: [people] });
        expect(list.get('[data-testid="person-meta"]').text()).toBe('Teilnehmer · Sprechzeit Di · 24.11.2026, 19:30');
        expect(list.text()).not.toContain('**');
    });

    it('sets a comment field as blocks on the card: list, quote and table instead of one line each (Plan.md 130)', () => {
        const note = '1. eins\n2. zwei\n\n> Zitat\n\n| a | b |\n| --- | --- |\n| 1 | 2 |';
        const people: PeopleGroup = { ...group(person('Anna', 'Berg', { fields: { '2': note } })), fields: [{ key: '2', name: 'Steckbrief', format: 'markdown' }] };
        const card = render(makeSlide({ blocks: [peopleBlock()] }), { people: [people] });
        const field = card.get('[data-testid="person-field"]');
        expect(field.findAll('ol li')).toHaveLength(2);
        expect(field.find('blockquote').text()).toBe('Zitat');
        expect(field.findAll('table td').map((td) => td.text())).toEqual(['1', '2']);
    });

    it('shows a comment field of the person formatted on the card and in one line in the list (Plan.md 115)', () => {
        const people: PeopleGroup = { ...group(person('Anna', 'Berg', { personFields: { note: '**Sprechzeit** Di' } })), personFieldKeys: ['note'], personFieldFormats: { note: 'markdown' } };
        const entries = [{ key: 'person:note' }];
        const card = render(makeSlide({ blocks: [peopleBlock({ entries, personFieldKeys: ['note'] })] }), { people: [people] });
        expect(card.get('[data-testid="people-cards"] strong').text()).toBe('Sprechzeit');
        const list = render(makeSlide({ blocks: [peopleBlock({ entries, personFieldKeys: ['note'], layout: 'list' })] }), { people: [people] });
        expect(list.get('[data-testid="person-meta"]').text()).toContain('Sprechzeit Di');
        expect(list.text()).not.toContain('**');
    });

    it('shows the name after the pattern on card and in the list, an empty nickname without brackets (schema 1.60, #280)', () => {
        const read: PeopleGroup = { ...group(person('Valentin', 'Mustermann', { personFields: { nickname: 'Timo' } }), person('Anna', 'Berg')), personFieldKeys: ['nickname'] };
        const card = render(makeSlide({ blocks: [peopleBlock({ nameFormat: '{nickname} ({firstName}) {lastName}' })] }), { people: [{ ...read, people: [read.people[0]!] }] });
        expect(card.findAll('[data-testid="person-name"]').map((n) => n.text())).toEqual(['Timo (Valentin) Mustermann']);
        const list = render(makeSlide({ blocks: [peopleBlock({ nameFormat: '{firstName} ({nickname}) {lastName}', layout: 'list' })] }), { people: [read] });
        expect(list.findAll('[data-testid="person-name"]').map((n) => n.text())).toEqual(['Anna Berg', 'Valentin (Timo) Mustermann']);
    });

    it('shows a field a block from before names by its name – mapped to the id of the group', () => {
        const people: PeopleGroup = { ...group(person('Anna', 'Berg')), fields: [{ key: '2', name: 'Funktion' }, { key: '5', name: 'Büro' }] };
        const wrapper = render(makeSlide({ blocks: [peopleBlock({ fieldKeys: ['Funktion'] })] }), { people: [people] });
        expect(wrapper.get('[data-testid="people-cards"]').text()).toContain('Pastorin');
    });

    it('shows the picture of the card, or the initial; none at all when the picture is switched off', () => {
        const withPicture = person('Anna', 'Berg', { imageUrl: 'https://x.example/images/abc' });
        const on = render(makeSlide({ blocks: [peopleBlock()] }), { people: [group(withPicture, person('Ben', 'Adler'))] });
        expect(on.findAll('[data-testid="person-image"]')).toHaveLength(1);
        expect(on.get('[data-testid="person-card"] .card-initial').text()).toBe('B');
        const off = render(makeSlide({ blocks: [peopleBlock({ showImage: false })] }), { people: [group(withPicture)] });
        expect(off.find('[data-testid="person-image"]').exists()).toBe(false);
        expect(off.find('.card-initial').exists()).toBe(false);
    });

    it('shows the picture as a circle or, since 1.58, as a square – on cards and in the list, the initial too', () => {
        const people = { people: [group(person('Anna', 'Berg', { imageUrl: 'https://x.example/images/abc' }), person('Ben', 'Adler'))] };
        for (const layout of ['card', 'list'] as const) {
            const round = render(makeSlide({ blocks: [peopleBlock({ layout })] }), people);
            expect(round.find('.people--square').exists()).toBe(false);
            const square = render(makeSlide({ blocks: [peopleBlock({ layout, imageShape: 'square' })] }), people);
            expect(square.find('.people--square').exists()).toBe(true);
            expect(square.findAll('[data-testid="person-image"]')).toHaveLength(1);
        }
        // The big letter's size sits inside, so the square's corners keep the block's font size.
        const card = render(makeSlide({ blocks: [peopleBlock({ imageShape: 'square' })] }), people);
        expect(card.get('.card-initial').attributes('style') ?? '').not.toContain('font-size');
        expect(card.get('.card-initial > span').attributes('style')).toContain('font-size');
    });

    it('turns pages of columns × rows cards and reports the page count to the rotation', () => {
        const many = Array.from({ length: 5 }, (_, i) => person('P', String(i)));
        const context = { people: [group(...many)], pages: {} as Record<string, number> };
        const wrapper = render(makeSlide({ blocks: [peopleBlock({ columns: 2, rows: 1 })] }), context);
        expect(wrapper.findAll('[data-testid="person-card"]')).toHaveLength(2);
        expect(wrapper.find('[data-testid="people-pager"]').exists()).toBe(true);
        expect(context.pages).toEqual({ p1: 3 });
    });

    it('shows one row a person with picture, name, role and fields as a list (schema 1.55)', () => {
        const many = Array.from({ length: 5 }, (_, i) => person('P', String(i), { fields: { '2': 'Pastorin' } }));
        const context = { people: [group(...many)], pages: {} as Record<string, number> };
        const wrapper = render(makeSlide({ blocks: [peopleBlock({ layout: 'list', columns: 2, rows: 1 })] }), context);
        expect(wrapper.find('[data-testid="person-card"]').exists()).toBe(false);
        expect(wrapper.findAll('[data-testid="person-row"]')).toHaveLength(5);
        expect(wrapper.get('[data-testid="person-row"]').text()).toContain('Pastorin');
        const noImage = render(makeSlide({ blocks: [peopleBlock({ layout: 'list', showImage: false })] }), context);
        expect(noImage.find('.row-avatar').exists()).toBe(false);
    });

    it('says the same calm things in the list as on cards', () => {
        const wrapper = render(makeSlide({ blocks: [peopleBlock({ layout: 'list' })] }), { people: [group()] });
        expect(wrapper.find('[data-testid="person-row"]').exists()).toBe(false);
        expect(wrapper.get('[data-testid="people-empty"]').text()).toBe('Keine Personen');
    });

    it('shows only the chosen roles', () => {
        const wrapper = render(makeSlide({ blocks: [peopleBlock({ roleIds: [6] })] }), { people: [group(person('Anna', 'Berg'))] });
        expect(wrapper.find('[data-testid="person-card"]').exists()).toBe(false);
        expect(wrapper.get('[data-testid="people-empty"]').text()).toBe('Keine Personen');
    });

    it('says what is wrong instead of "no people": group not set up, not released, device not allowed to read it', () => {
        const none = render(makeSlide({ blocks: [peopleBlock()] }), { people: [] });
        expect(none.get('[data-testid="people-empty"]').text()).toContain('Noch keine Gruppe gewählt');
        const denied = render(makeSlide({ blocks: [peopleBlock()] }), { people: [{ groupId: 40, standard: true, denied: true, people: [], roles: [], fields: [] }] });
        expect(denied.get('[data-testid="people-empty"]').text()).toContain('Recht');
        const unreleased = render(makeSlide({ blocks: [peopleBlock({ sourceGroupId: 51 })] }), { people: [group(person('Anna', 'Berg')), unreleasedPeople(51)] });
        expect(unreleased.get('[data-testid="people-empty"]').text()).toBe('Gruppe ist nicht für Bildschirme freigegeben');
        // Not loaded yet: calm, no claim at all.
        expect(render(makeSlide({ blocks: [peopleBlock()] })).get('[data-testid="people-empty"]').text()).toBe('');
    });

    it('shows the people of the group the block names, and the standard group for a block that names none', () => {
        const other: PeopleGroup = { groupId: 51, denied: false, people: [person('Carla', 'Dorn')], roles: [], fields: [] };
        const groups = [group(person('Anna', 'Berg')), other];
        const named = render(makeSlide({ blocks: [peopleBlock({ sourceGroupId: 51 })] }), { people: groups });
        expect(named.findAll('[data-testid="person-name"]').map((n) => n.text())).toEqual(['Carla Dorn']);
        const standard = render(makeSlide({ blocks: [peopleBlock()] }), { people: groups });
        expect(standard.findAll('[data-testid="person-name"]').map((n) => n.text())).toEqual(['Anna Berg']);
    });

    it('draws the picture as a round profile picture and no accent bar on the card', () => {
        const wrapper = render(makeSlide({ blocks: [peopleBlock()] }), { people: [group(person('Anna', 'Berg', { imageUrl: 'https://x.example/images/abc' }), person('Ben', 'Adler'))] });
        expect(wrapper.find('.card-bar').exists()).toBe(false);
        for (const picture of wrapper.findAll('.card-image')) {
            const style = picture.attributes('style') ?? '';
            const [, width, height] = /width: (\d+)px; height: (\d+)px/.exec(style) ?? [];
            expect(width).toBe(height);
            expect(Number(width)).toBeGreaterThan(0);
        }
    });
});

describe('the agenda block (schema 1.61, Plan.md 118)', () => {
    const NOW = new Date('2026-10-04T08:00:00Z');
    const agenda = (extra: Record<string, unknown> = {}) =>
        ({ id: 'a', type: 'agenda', x: 0, y: 0, width: 1500, height: 500, calendarIds: [2], showCountdown: true, showDelay: true, showNext: true, showNote: false, showResponsible: false, showSong: true, showSignal: true, style, ...extra }) as Block;
    const draw = (block: Block, overrides: Partial<StageContext> = {}) => render(makeSlide({ blocks: [block] }), { now: NOW, ...overrides });

    it('shows nothing without agenda data', () => {
        expect(draw(agenda()).find('[data-testid="agenda"]').exists()).toBe(false);
    });

    it('says that no event is on and names the next one, with or without an agenda, the clock only on request (Plan.md 123, 154)', () => {
        expect(draw(agenda()).find('[data-testid="agenda-empty"]').exists()).toBe(false);
        // The list did not load: nothing is claimed about other events.
        const unknown = draw(agenda(), { agenda: { events: [], positions: {} }, timeZone: 'UTC' });
        expect(unknown.get('[data-testid="agenda-empty-state"]').text()).toBe('Gerade läuft kein Ablauf');
        expect(unknown.find('[data-testid="agenda-empty-next"]').exists()).toBe(false);
        const none = draw(agenda(), { agenda: { events: [], positions: {}, upcoming: [] }, timeZone: 'UTC' });
        // A clock often hangs above the stage TV (user, 2026-11-11): off unless switched on.
        expect(none.find('[data-testid="agenda-empty-clock"]').exists()).toBe(false);
        const clock = draw(agenda({ showClock: true }), { agenda: { events: [], positions: {} }, timeZone: 'UTC' });
        expect(clock.get('[data-testid="agenda-empty-clock"]').text()).toBe('08:00');
        expect(none.get('[data-testid="agenda-empty-next"]').text()).toBe('Auch in den nächsten acht Wochen steht keines an');
        expect(none.get('[data-testid="agenda-empty-state"]').text()).toBe('Aktuell kein Event geplant');
        const event = (calendarId: number, start: string, title: string) => ({ calendarId, startMs: Date.parse(start), endMs: Date.parse(start) + 3_600_000, title });
        const upcoming = [
            event(2, '2026-10-04T05:00:00Z', 'Schon vorbei'),
            event(9, '2026-10-05T08:00:00Z', 'Fremd'),
            event(2, '2026-10-11T08:00:00Z', 'Gottesdienst'),
            event(2, '2026-10-18T08:00:00Z', 'Später'),
        ];
        const next = draw(agenda(), { agenda: { events: [], positions: {}, upcoming }, timeZone: 'UTC' });
        expect(next.get('[data-testid="agenda-empty-state"]').text()).toBe('Aktuell kein Event geplant');
        expect(next.get('[data-testid="agenda-empty-next"]').text()).toBe('Nächstes Event amSo, 11.10. · 08:00Gottesdienst');
        // One is on, only without an agenda: "kein Event" would be wrong.
        const on = draw(agenda(), { agenda: { events: [], positions: {}, upcoming: [event(2, '2026-10-04T07:30:00Z', 'Taufe'), ...upcoming] }, timeZone: 'UTC' });
        expect(on.get('[data-testid="agenda-empty-state"]').text()).toBe('Gerade läuft kein Ablauf');
        expect(on.get('[data-testid="agenda-empty-next"]').text()).toContain('So, 11.10.');
        expect(draw(agenda(), { agenda: sampleAgenda(NOW.getTime(), [2]) }).find('[data-testid="agenda-empty"]').exists()).toBe(false);
    });

    it('puts the empty view of the cards on their surface, dark tiles white on black whatever "Schrift" says', () => {
        const nothing = { agenda: { events: [], positions: {}, upcoming: [] } };
        const empty = (extra: Record<string, unknown>) => draw(agenda({ showClock: true, style: { ...style, color: '#000000' }, ...extra }), nothing).get('[data-testid="agenda-empty"]');
        const dark = empty({ layout: 'card', dark: true });
        expect(dark.classes()).toContain('empty--card');
        expect((dark.element as HTMLElement).style.color).toMatch(/^(#fff|rgb\(255, 255, 255\))$/);
        expect((dark.element as HTMLElement).style.getPropertyValue('--isd-card')).toBe('#000');
        // The clock too: the accent of a light design can be dark.
        expect((dark.get('[data-testid="agenda-empty-clock"]').element as HTMLElement).style.color).toBe('');
        const card = empty({ layout: 'card' });
        expect(card.classes()).toContain('empty--card');
        expect((card.element as HTMLElement).style.getPropertyValue('--isd-card')).toBe('');
        expect((card.get('[data-testid="agenda-empty-clock"]').element as HTMLElement).style.color).not.toBe('');
        // The other view has no tiles: a "dark" left over from the cards does nothing.
        const plain = empty({ dark: true });
        expect(plain.classes()).not.toContain('empty--card');
        expect((plain.get('[data-testid="agenda-empty-clock"]').element as HTMLElement).style.color).not.toBe('');
        expect((plain.element as HTMLElement).style.color).toMatch(/^(#000000|rgb\(0, 0, 0\))$/);
    });

    it('shows the current and the next point, the countdown in the circle and the delay in red', () => {
        const wrapper = draw(agenda(), { agenda: sampleAgenda(NOW.getTime(), [2]) });
        expect(wrapper.get('[data-testid="agenda-now-label"]').text()).toBe('Jetzt');
        expect(wrapper.get('[data-testid="agenda-now"]').text()).toBe('Begrüßung');
        expect(wrapper.get('[data-testid="agenda-next-label"]').text()).toBe('Dann');
        expect(wrapper.get('[data-testid="agenda-next"]').text()).toBe('Predigt');
        // Switched two minutes ago, five minutes long: three minutes left; planned three minutes earlier.
        expect(wrapper.get('[data-testid="agenda-circle"]').text()).toBe('3Minuten');
        // Three of five minutes left: the ring is three fifths full.
        expect(wrapper.get('[data-testid="agenda-ring"]').attributes('stroke-dasharray')).toBe('60 100');
        expect(wrapper.get('[data-testid="agenda-delay"]').text()).toBe('−3 Min.');
        expect(wrapper.get('[data-testid="agenda-delay"]').classes()).toContain('delay--late');
    });

    it('leaves out the countdown and the delay as the block says, and takes only the events of its calendars', () => {
        const feed = sampleAgenda(NOW.getTime(), [2]);
        const wrapper = draw(agenda({ showCountdown: false, showDelay: false }), { agenda: feed });
        expect(wrapper.find('[data-testid="agenda-circle"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="agenda-delay"]').exists()).toBe(false);
        expect(draw(agenda({ calendarIds: [5] }), { agenda: feed }).find('[data-testid="agenda"]').exists()).toBe(false);
    });

    it('announces the first point as "Gleich" before the start', () => {
        const feed = sampleAgenda(NOW.getTime(), [2]);
        const event = { ...feed.events[0]!, startMs: NOW.getTime() + 600_000, endMs: NOW.getTime() + 3_600_000 };
        const wrapper = draw(agenda(), { agenda: { events: [event], positions: {} } });
        expect(wrapper.get('[data-testid="agenda-now-label"]').text()).toBe('Gleich');
        expect(wrapper.get('[data-testid="agenda-now"]').text()).toBe('Countdown');
        expect(wrapper.find('[data-testid="agenda-circle"]').exists()).toBe(false);
    });

    describe('in its own look (Stück 3)', () => {
        const card = (extra: Record<string, unknown> = {}) => agenda({ layout: 'card', showNext: true, ...extra });
        const feed = () => sampleAgenda(NOW.getTime(), [2]);

        it('draws the card with the planned time on the tile, the service badge, the title and "Dann"', () => {
            const wrapper = draw(card(), { agenda: feed() });
            expect(wrapper.find('[data-testid="agenda"]').exists()).toBe(false);
            expect(wrapper.find('[data-testid="agenda-card"]').exists()).toBe(true);
            expect(wrapper.get('[data-testid="agenda-now-label"]').text()).toBe('Jetzt');
            expect(wrapper.get('[data-testid="agenda-now"]').text()).toBe('Begrüßung');
            expect(wrapper.get('[data-testid="agenda-service"]').text()).toBe('Leitung');
            // Planned five minutes before the switch two minutes ago, three minutes before 08:00 UTC; shown in the stage's zone.
            expect(wrapper.get('[data-testid="agenda-tile"]').text()).toMatch(/^\d\d:\d\dUhr$/);
            expect(wrapper.get('[data-testid="agenda-next"]').text()).toBe('Predigt');
            expect(wrapper.get('[data-testid="agenda-next-time"]').text()).toMatch(/^\d\d:\d\d$/);
            expect(wrapper.get('[data-testid="agenda-countdown"]').text()).toBe('3:00');
            expect(wrapper.find('[data-testid="agenda-ring"]').exists()).toBe(false);
            expect(wrapper.get('[data-testid="agenda-delay"]').text()).toBe('−3 Min.');
            expect(wrapper.get('[data-testid="agenda-delay"]').classes()).toContain('delay--late');
        });

        it('shows the time left as the ring when the block says so', () => {
            const wrapper = draw(card({ countdownStyle: 'ring' }), { agenda: feed() });
            expect(wrapper.get('[data-testid="agenda-countdown"]').text()).toBe('3Minuten');
            expect(wrapper.get('[data-testid="agenda-ring"]').attributes('stroke-dasharray')).toBe('60 100');
            expect(draw(card({ showCountdown: false }), { agenda: feed() }).find('[data-testid="agenda-countdown"]').exists()).toBe(false);
        });

        it('frames "Jetzt" green, yellow and red with the time left, and not before the start or when switched off', () => {
            const state = (extra: Record<string, unknown>, later = 0) => draw(card(extra), { agenda: feed(), now: new Date(NOW.getTime() + later) }).find('[data-testid="agenda-signal"]').attributes('data-state');
            expect(state({})).toBe('ok');
            // 3 minutes left at the start: 2 minutes later one minute is left – yellow from one minute.
            expect(state({}, 120_000)).toBe('warn');
            expect(state({ warnMinutes: 5 })).toBe('warn');
            expect(state({}, 240_000)).toBe('over');
            expect(draw(card({ showSignal: false }), { agenda: feed() }).find('[data-testid="agenda-signal"]').exists()).toBe(false);
            const f = feed();
            const event = { ...f.events[0]!, startMs: NOW.getTime() + 600_000, endMs: NOW.getTime() + 3_600_000 };
            expect(draw(card(), { agenda: { events: [event], positions: {} } }).find('[data-testid="agenda-signal"]').exists()).toBe(false);
        });

        it('turns the digits red once the time is over', () => {
            const wrapper = draw(card(), { agenda: feed(), now: new Date(NOW.getTime() + 240_000) });
            expect(wrapper.get('[data-testid="agenda-countdown"]').text()).toBe('−1:00');
            expect(wrapper.get('[data-testid="agenda-countdown"]').classes()).toContain('digits--over');
        });

        it('describes "Dann" as a card with service, people and length, or as a bar in a narrow block', () => {
            const wrapper = draw(card({ showResponsible: true }), { agenda: feed() });
            expect(wrapper.get('[data-testid="agenda-next-service"]').text()).toBe('Predigt');
            expect(wrapper.get('[data-testid="agenda-next-responsible"]').text()).toBe('Max Beispiel');
            expect(wrapper.get('[data-testid="agenda-next-duration"]').text()).toBe('30 Min.');
            expect(draw(card(), { agenda: feed() }).find('[data-testid="agenda-next-responsible"]').exists()).toBe(false);
            const narrow = draw(card({ width: 600, height: 500 }), { agenda: feed() });
            expect(narrow.get('[data-testid="agenda-next"]').text()).toBe('Predigt');
            expect(narrow.find('[data-testid="agenda-next-service"]').exists()).toBe(false);
            expect(narrow.get('[data-testid="agenda-card"]').classes()).toContain('agenda-card--narrow');
        });

        it('draws dark tiles – black cards, white text – over the design when the block says so (schema 1.62)', () => {
            const style = draw(card({ dark: true }), { agenda: feed() }).get('[data-testid="agenda-card"]').attributes('style') ?? '';
            expect(style).toContain('color: rgb(255, 255, 255)');
            expect(style).toContain('--isd-card: #000');
            expect(draw(card(), { agenda: feed() }).get('[data-testid="agenda-card"]').attributes('style') ?? '').not.toContain('--isd-card');
        });

        it('shows the position "3 von 5" on the tile, or no tile', () => {
            const position = draw(card({ tile: 'position' }), { agenda: feed() });
            expect(position.get('[data-testid="agenda-tile"]').text()).toBe('3von 5');
            expect(position.find('[data-testid="agenda-next-time"]').exists()).toBe(false);
            const none = draw(card({ tile: 'none' }), { agenda: feed() });
            expect(none.find('[data-testid="agenda-tile"]').exists()).toBe(false);
        });

        it('names a song "Lied" when it has no service', () => {
            const f = feed();
            const wrapper = draw(card(), { agenda: { ...f, positions: Object.fromEntries(Object.entries(f.positions).map(([id, p]) => [id, { ...p!, index: 2 }])) } });
            expect(wrapper.get('[data-testid="agenda-now"]').text()).toBe('Halleluja');
            expect(wrapper.get('[data-testid="agenda-service"]').text()).toBe('Lied');
        });

        it('shows key and tempo of a song in "Jetzt" and "Dann" unless switched off (schema 1.63, Plan.md 121 A)', () => {
            const f = feed();
            const at = (index: number) => ({ ...f, positions: Object.fromEntries(Object.entries(f.positions).map(([id, p]) => [id, { ...p!, index }])) });
            const now = draw(card(), { agenda: at(2) });
            expect(now.get('[data-testid="agenda-song"]').text()).toBe('C · 120 BPM');
            expect(now.find('[data-testid="agenda-next-song"]').exists()).toBe(false);
            const before = draw(card(), { agenda: at(1) });
            expect(before.find('[data-testid="agenda-song"]').exists()).toBe(false);
            expect(before.get('[data-testid="agenda-next-song"]').text()).toBe('C · 120 BPM');
            const off = draw(card({ showSong: false }), { agenda: at(2) });
            expect(off.find('[data-testid="agenda-song"]').exists()).toBe(false);
            expect(draw(card({ showSong: false }), { agenda: at(1) }).find('[data-testid="agenda-next-song"]').exists()).toBe(false);
        });

        it('shows the note and the people only when switched on', () => {
            expect(draw(card(), { agenda: feed() }).find('[data-testid="agenda-note"]').exists()).toBe(false);
            expect(draw(card(), { agenda: feed() }).find('[data-testid="agenda-responsible"]').exists()).toBe(false);
            const wrapper = draw(card({ showNote: true, showResponsible: true }), { agenda: feed() });
            expect(wrapper.get('[data-testid="agenda-note"]').text()).toBe('Gemeindefest am Sonntag ankündigen');
            expect(wrapper.get('[data-testid="agenda-responsible"]').text()).toBe('Anna Beispiel');
        });

        it('announces the first point as "Gleich" without pills before the start', () => {
            const f = feed();
            const event = { ...f.events[0]!, startMs: NOW.getTime() + 600_000, endMs: NOW.getTime() + 3_600_000 };
            const wrapper = draw(card(), { agenda: { events: [event], positions: {} } });
            expect(wrapper.get('[data-testid="agenda-now-label"]').text()).toBe('Gleich');
            expect(wrapper.get('[data-testid="agenda-now"]').text()).toBe('Countdown');
            expect(wrapper.find('[data-testid="agenda-countdown"]').exists()).toBe(false);
            expect(wrapper.find('[data-testid="agenda-delay"]').exists()).toBe(false);
        });

        it('leaves "Dann" out in both looks when the block says so', () => {
            expect(draw(card({ showNext: false }), { agenda: feed() }).find('[data-testid="agenda-next-card"]').exists()).toBe(false);
            const classic = draw(agenda({ showNext: false }), { agenda: feed() });
            expect(classic.find('[data-testid="agenda-next"]').exists()).toBe(false);
            expect(classic.get('[data-testid="agenda-now"]').text()).toBe('Begrüßung');
        });
    });
});

describe('the block "Liedblatt" (schema 1.63, Plan.md 121 B)', () => {
    const NOW = new Date('2026-10-04T08:00:00Z');
    const songsheet = (extra: Record<string, unknown> = {}) =>
        ({ id: 's', type: 'songsheet', x: 0, y: 0, width: 1500, height: 900, calendarIds: [2], showChords: true, style, ...extra }) as Block;
    const draw = (block: Block, overrides: Partial<StageContext> = {}) => render(makeSlide({ blocks: [block] }), { now: NOW, ...overrides });
    /** The example, with the position moved to a point of the example (index into the live list: 5 = the song after "Predigt"). */
    const feed = (index?: number, sheet = true) => {
        const base = sampleAgenda(NOW.getTime(), [2]);
        const event = base.events[0]!;
        const items = event.items.map((item) => (sheet || !item.sheet ? item : { ...item, sheet: undefined }));
        const positions = index === undefined ? base.positions : { [event.eventId]: { ...base.positions[event.eventId]!, index } };
        return { events: [{ ...event, items }], positions };
    };

    it('shows nothing without agenda data', () => {
        expect(draw(songsheet()).find('[data-testid="songsheet"]').exists()).toBe(false);
    });

    it('reports the event it follows for the position of the screen, and takes it back once it is gone (Plan.md 124 D)', async () => {
        const songsheetEvents: Record<string, number> = {};
        const wrapper = draw(songsheet(), { agenda: feed(), songsheetEvents });
        expect(songsheetEvents).toEqual({ s: feed().events[0]!.eventId });
        wrapper.unmount();
        expect(songsheetEvents).toEqual({});
        // The rehearsal has no event of the agenda.
        draw(songsheet({ source: 'rehearsal' }), { agenda: feed(), songsheetEvents });
        expect(songsheetEvents).toEqual({});
    });

    it('draws a faint note without text where there is no event today, and nothing where the agenda has no song left (Plan.md 123)', () => {
        expect(draw(songsheet()).find('[data-testid="songsheet-empty"]').exists()).toBe(false);
        const note = draw(songsheet(), { agenda: { events: [], positions: {} } }).get('[data-testid="songsheet-empty"]');
        expect(note.find('svg').exists()).toBe(true);
        expect(note.text()).toBe('');
        const last = feed().events[0]!.items.length - 1;
        const over = draw(songsheet(), { agenda: feed(last) });
        expect(over.find('[data-testid="songsheet-empty"]').exists()).toBe(false);
        expect(over.find('[data-testid="songsheet"]').exists()).toBe(false);
    });

    it('lets the next song wait while the running point has more than the set minutes left (user, 2026-11-11)', () => {
        // In the example "Begrüßung" has three minutes left.
        const waiting = draw(songsheet({ nextLeadMinutes: 1 }), { agenda: feed() });
        expect(waiting.find('[data-testid="songsheet"]').exists()).toBe(false);
        expect(waiting.find('[data-testid="songsheet-empty"]').exists()).toBe(false);
        expect(draw(songsheet({ nextLeadMinutes: 5 }), { agenda: feed() }).get('[data-testid="songsheet-next"]').text()).toBe('Als Nächstes');
    });

    it('in the designer shows the example song, marked "Beispiel", where it would show nothing; a real song with text wins (user, 2026-11-13)', () => {
        const songExample = sampleSong();
        const last = feed().events[0]!.items.length - 1;
        const empty: [Block, Partial<StageContext>][] = [
            [songsheet(), {}],
            [songsheet(), { agenda: { events: [], positions: {} } }],
            [songsheet(), { agenda: feed(last) }],
            [songsheet({ nextLeadMinutes: 1 }), { agenda: feed() }],
            [songsheet(), { agenda: feed(undefined, false) }],
        ];
        for (const [block, context] of empty) {
            const wrapper = draw(block, { ...context, songExample });
            expect(wrapper.get('[data-testid="songsheet-example"]').text()).toBe('Beispiel');
            expect(wrapper.find('[data-testid="songsheet-next"]').exists()).toBe(false);
            expect(wrapper.get('[data-testid="songsheet-title"]').text()).toBe('Segenslied');
            expect(wrapper.get('[data-testid="songsheet-text"]').text()).toContain('Gott segne');
        }
        const real = draw(songsheet(), { agenda: feed(), songExample });
        expect(real.find('[data-testid="songsheet-example"]').exists()).toBe(false);
        expect(real.get('[data-testid="songsheet-next"]').text()).toBe('Als Nächstes');
    });

    it('with the source "Probe" shows the QR code only once the choice was read and none stands; a choice shows its song (user, 2026-11-13)', () => {
        const rehearsal = songsheet({ source: 'rehearsal' });
        const unread = draw(rehearsal, { agenda: { events: [], positions: {} } });
        expect(unread.find('[data-testid="songsheet-rehearsal-empty"]').exists()).toBe(false);
        expect(unread.find('[data-testid="songsheet-empty"]').exists()).toBe(false);
        expect(draw(rehearsal, { rehearsal: null }).find('[data-testid="songsheet-rehearsal-empty"]').exists()).toBe(true);
        const doc = { kind: 'rehearsal' as const, songId: 1, arrangementId: 2, section: 1, at: new Date().toISOString() };
        const chosen = draw(rehearsal, { rehearsal: { doc, item: sampleSong() } });
        expect(chosen.find('[data-testid="songsheet-rehearsal-empty"]').exists()).toBe(false);
        expect(chosen.get('[data-testid="songsheet-part"]').text()).toContain('Refrain');
    });

    it('shows as many lines as set, never fewer than the phone steps by (Plan.md 159)', () => {
        const item = { ...sampleSong(), sheet: { sections: [{ label: 'Strophe', lines: ['eins', 'zwei', 'drei', 'vier'].map((text) => ({ chords: [], text })) }] } };
        const part = (place: Record<string, unknown>, context: Partial<StageContext> = {}) => {
            const doc = { kind: 'rehearsal' as const, songId: 1, arrangementId: 2, section: 0, at: new Date().toISOString(), ...place };
            return draw(songsheet({ source: 'rehearsal', sectionLines: 2 }), { rehearsal: { doc, item }, ...context }).get('[data-testid="songsheet-part"]').text();
        };
        expect(part({ lines: 2 })).toBe('Strophe (1/2)einszwei');
        expect(part({ lines: 2, line: 2 })).toBe('Strophe (2/2)dreivier');
        // A choice without `lines` comes from a phone that steps by four.
        expect(part({})).toBe('Stropheeinszweidreivier');
        expect(part({ lines: 2 }, { steerable: false })).toBe('Stropheeinszweidreivier');
    });

    it('measures every part for the automatic and the fixed size, so that neither changes from part to part, and marks the QR code (schema 1.77, Plan.md 153)', () => {
        const parts = (extra: Record<string, unknown>) => draw(songsheet(extra), { agenda: feed() }).findAll('.sizer .section').length;
        expect(parts({})).toBeGreaterThan(1);
        expect(parts({ sizing: 'fixed' })).toBe(parts({}));
        const empty = (extra: Record<string, unknown>) => draw(songsheet({ source: 'rehearsal', ...extra }), { rehearsal: null }).get('[data-testid="songsheet-rehearsal-empty"]').classes();
        expect(empty({})).not.toContain('rehearsal-empty--fixed');
        expect(empty({ sizing: 'fixed' })).toContain('rehearsal-empty--fixed');
    });

    it('shows part 1 of the next song under "Als Nächstes" without a choice, with chords, a faint start of part 2 and the footer', () => {
        const wrapper = draw(songsheet(), { agenda: feed() });
        expect(wrapper.get('[data-testid="songsheet-next"]').text()).toBe('Als Nächstes');
        expect(wrapper.findAll('[data-testid="songsheet-part"]')).toHaveLength(1);
        expect(wrapper.get('[data-testid="songsheet-part"]').text()).toContain('Strophe 1');
        expect(wrapper.get('[data-testid="songsheet-text"]').text()).not.toContain('Refrain');
        expect(wrapper.get('[data-testid="songsheet-preview"]').text()).toContain('Refrain');
        expect(wrapper.findAll('[data-testid="songsheet-chord"]').length).toBeGreaterThan(3);
        expect(wrapper.get('[data-testid="songsheet-footer"]').text()).toContain('CCLI-Lizenznummer');
    });

    it('shows the whole text in columns under "Als Nächstes" with "Nach Zeit blättern", with chords, sections and the footer', () => {
        const wrapper = draw(songsheet({ pageByTime: true }), { agenda: feed() });
        expect(wrapper.get('[data-testid="songsheet-next"]').text()).toBe('Als Nächstes');
        expect(wrapper.get('[data-testid="songsheet-title"]').text()).toBe('Segenslied');
        expect(wrapper.get('[data-testid="songsheet-meta"]').text()).toBe('C · 96 BPM');
        expect(wrapper.findAll('[data-testid="songsheet-label"]').map((l) => l.text())).toEqual(['Strophe 1', 'Refrain', 'Strophe 2']);
        expect(wrapper.findAll('[data-testid="songsheet-chord"]').length).toBeGreaterThan(10);
        expect(wrapper.get('[data-testid="songsheet-text"]').text()).toContain('Gott segne');
        expect(wrapper.get('[data-testid="songsheet-footer"]').text()).toContain('CCLI-Lizenznummer');
    });

    it('shows the running song without "Als Nächstes"', () => {
        const wrapper = draw(songsheet(), { agenda: feed(4) });
        expect(wrapper.get('[data-testid="songsheet-part"]').text()).toContain('Strophe 1');
        expect(wrapper.get('[data-testid="songsheet-title"]').text()).toBe('Segenslied');
        expect(wrapper.find('[data-testid="songsheet-next"]').exists()).toBe(false);
    });

    it('draws the text only, without the lines of bars and chords, when the chords are off', () => {
        const wrapper = draw(songsheet({ showChords: false }), { agenda: feed() });
        expect(wrapper.find('[data-testid="songsheet-chord"]').exists()).toBe(false);
        expect(wrapper.get('[data-testid="songsheet-text"]').text()).toContain('Gott segne dich auf allen Wegen');
        expect(wrapper.get('[data-testid="songsheet-text"]').text()).not.toContain('|');
    });

    it('keeps the head and says so where the song has no text', () => {
        const wrapper = draw(songsheet(), { agenda: feed(undefined, false) });
        expect(wrapper.get('[data-testid="songsheet-title"]').text()).toBe('Segenslied');
        expect(wrapper.get('[data-testid="songsheet-none"]').text()).toBe('Kein Liedtext hinterlegt');
        expect(wrapper.find('[data-testid="songsheet-text"]').exists()).toBe(false);
    });

    it('says that there is only a PDF where it holds no text (Plan.md 121 D)', () => {
        const agenda = feed(undefined, false);
        for (const item of agenda.events.flatMap((event) => event.items)) if (item.song) item.pdfOnly = true;
        expect(draw(songsheet(), { agenda }).get('[data-testid="songsheet-none"]').text()).toBe('Nur PDF ohne lesbaren Text hinterlegt');
    });

    it('stays empty when no song is left, and takes only the events of its calendars', () => {
        expect(draw(songsheet(), { agenda: feed(6) }).find('[data-testid="songsheet"]').exists()).toBe(false);
        expect(draw(songsheet({ calendarIds: [5] }), { agenda: feed() }).find('[data-testid="songsheet"]').exists()).toBe(false);
    });

    describe('with a part chosen by the musicians (Plan.md 121 E)', () => {
        /** The song is index 5 of the example; the choice is newer than the last switch of the live agenda. */
        const chosen = (section: number, extra: Record<string, unknown> = {}) => {
            const agenda = feed();
            const event = agenda.events[0]!;
            const control = { eventId: event.eventId, itemIndex: 4, arrangementId: event.items[4]!.arrangementId, section, at: NOW.toISOString(), ...extra };
            return { ...agenda, controls: { [event.eventId]: control } };
        };

        it('shows only the chosen part, with a faint start of the next, and no "Als Nächstes"', () => {
            const wrapper = draw(songsheet(), { agenda: chosen(1) });
            expect(wrapper.find('[data-testid="songsheet-next"]').exists()).toBe(false);
            expect(wrapper.get('[data-testid="songsheet-title"]').text()).toBe('Segenslied');
            expect(wrapper.findAll('[data-testid="songsheet-part"]')).toHaveLength(1);
            expect(wrapper.get('[data-testid="songsheet-part"]').text()).toContain('Refrain');
            expect(wrapper.get('[data-testid="songsheet-text"]').text()).not.toContain('Strophe 1');
            expect(wrapper.get('[data-testid="songsheet-preview"]').text()).toContain('Strophe 2');
            expect(wrapper.get('[data-testid="songsheet-preview"]').find('[data-testid="songsheet-chord"]').exists()).toBe(false);
        });

        it('has no preview after the last part', () => {
            const wrapper = draw(songsheet(), { agenda: chosen(2) });
            expect(wrapper.get('[data-testid="songsheet-part"]').text()).toContain('Strophe 2');
            expect(wrapper.find('[data-testid="songsheet-preview"]').exists()).toBe(false);
        });

        it('shows part 1 without a choice, or with one that no longer holds, and the columns with "Nach Zeit blättern"', () => {
            for (const agenda of [feed(), chosen(1, { itemIndex: 5 })]) {
                const wrapper = draw(songsheet(), { agenda });
                expect(wrapper.get('[data-testid="songsheet-part"]').text()).toContain('Strophe 1');
                expect(wrapper.get('[data-testid="songsheet-next"]').text()).toBe('Als Nächstes');
                const columns = draw(songsheet({ pageByTime: true }), { agenda });
                expect(columns.find('[data-testid="songsheet-part"]').exists()).toBe(false);
                expect(columns.find('[data-testid="songsheet-preview"]').exists()).toBe(false);
                expect(columns.findAll('[data-testid="songsheet-label"]')).toHaveLength(3);
                expect(columns.get('[data-testid="songsheet-next"]').text()).toBe('Als Nächstes');
            }
        });
    });
});
