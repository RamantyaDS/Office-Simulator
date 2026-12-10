// Keys held (walking the boss) and the on-screen stick of a phone; one-shot keys registered by the UI.
export const held = new Set<string>();
export const stick = { x: 0, y: 0 };
const actions = new Map<string, () => void>();
export const onKey = (k: string, f: () => void) => actions.set(k, f);

const typing = (e: KeyboardEvent) => ['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName);
export function bindKeys() {
  addEventListener('keydown', (e) => {
    if (typing(e)) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (!held.has(k)) actions.get(k)?.();
    held.add(k);
  });
  addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  addEventListener('blur', () => held.clear());
}
export const axis = (neg: string[], pos: string[]) => (pos.some((k) => held.has(k)) ? 1 : 0) - (neg.some((k) => held.has(k)) ? 1 : 0);
export const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
