// Petites aides pour fabriquer des écrans.
type Enfant = Node | string | null | undefined | false;
/** el('button.gros', { onclick: … }, 'Texte') : crée un élément, avec ses classes, ses réglages et son contenu. */
export function h<K extends HTMLElement = HTMLElement>(def: string, o: Record<string, unknown> = {}, ...dans: Enfant[]): K {
  const [t, ...c] = def.split('.'), e = document.createElement(t || 'div') as unknown as K; if (c.length) e.className = c.join(' ');
  for (const [k, v] of Object.entries(o)) { if (v === undefined || v === null) continue; if (k.startsWith('on')) (e as unknown as Record<string, unknown>)[k] = v; else if (k === 'style') e.setAttribute('style', String(v)); else if (k in e && k !== 'list') (e as unknown as Record<string, unknown>)[k] = v; else e.setAttribute(k, String(v)); }
  for (const x of dans) if (x) e.append(x); return e;
}
/** Un écran posé par-dessus le jeu : il prend le clavier et les doigts, le monde continue derrière. */
export type Ecran = { ferme(): void; maj?(dt: number): void; /** Il cache tout : inutile de dessiner le monde. */ opaque?: boolean };
/** Bouton qui répond dès que le doigt se lève : juste après un grand geste, le navigateur avale parfois le premier clic. */
export function vite<K extends HTMLElement = HTMLButtonElement>(def: string, fait: () => void, ...dans: Enfant[]): K {
  const b = h<K>(def, { onclick: (e: MouseEvent) => { if (!e.detail) fait(); } }, ...dans); let d: [number, number] | null = null; b.addEventListener('pointerdown', (e) => { d = [e.clientX, e.clientY]; }); b.addEventListener('pointerup', (e) => { if (d && Math.hypot(e.clientX - d[0], e.clientY - d[1]) < 14 && !(b as unknown as HTMLButtonElement).disabled) fait(); d = null; }); b.addEventListener('pointercancel', () => { d = null; }); return b;
}
