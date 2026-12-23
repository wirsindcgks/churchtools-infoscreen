import { onBeforeUnmount, ref, type Ref } from 'vue';

/** From an iPad mini upright on: room for the tiles and the text of the song side by side (Plan.md 148). A phone lying on its side is too low. */
export const WIDE_QUERY = '(min-width: 744px) and (min-height: 600px)';

export function useWide(): Ref<boolean> {
    const query = window.matchMedia?.(WIDE_QUERY);
    const wide = ref(query?.matches ?? false);
    const follow = () => (wide.value = query!.matches);
    query?.addEventListener('change', follow);
    onBeforeUnmount(() => query?.removeEventListener('change', follow));
    return wide;
}
