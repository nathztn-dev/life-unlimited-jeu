// Le téléphone (T) : messages, contacts et appels, appareil photo et galerie, carte, taxi, banque, météo, agenda.
// On marche et on regarde autour de soi pendant qu'il est ouvert, comme dans GTA : molette ou flèches pour choisir, clic pour ouvrir, clic droit pour revenir.
import { DESTINATIONS, type Loin } from '../data/destinations';
import type { Climat } from './meteo';
import * as THREE from 'three';
import type { Game } from '../game';
import type { Npc } from '../entities/npc';
import { eur } from '../data/articles';
import { heure, HORAIRES, MATIERES, JOURS } from '../data/lessons';
import { type P2, surRue } from '../data/routes';
import { METIERS } from './jobs';

export type Message = { /** Habitant (id) ou nom du service. */ de: string; /** Minute de jeu. */ t: number; txt: string; lu?: boolean; /** Repère de la carte (voir carte.ts). */ but?: string };
type Ecran = 'accueil' | 'messages' | 'fil' | 'contacts' | 'contact' | 'appel' | 'photo' | 'galerie' | 'image' | 'taxi' | 'voyages' | 'banque' | 'meteo' | 'agenda' | 'missions';
type Ligne = { h: string; cls?: string; fait?: () => void };
const V = THREE.Vector3, PHOTOS = 'life-unlimited-photos', MAX = 12, pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const APPLIS: [Ecran | 'carte', string, string, string][] = [
  ['missions', 'Missions', '#e0861e', 'M12 3a9 9 0 1 0 .02 0zM12 7a5 5 0 1 1-.02 0zM12 10.500a1.500 1.500 0 1 0 .02 0z'],
  ['messages', 'Messages', '#35b35a', 'M12 4c5 0 9 3.100 9 7s-4 7-9 7c-1 0-2-.1-2.900-.4L4.500 20l1-3.500C3.900 15.200 3 13.200 3 11c0-3.900 4-7 9-7z'], ['contacts', 'Contacts', '#7d8790', 'M12 4a4 4 0 1 0 .02 0zM4.500 20c0-4.400 3-6.800 7.500-6.800s7.500 2.400 7.500 6.800z'], ['photo', 'Photo', '#3a4148', 'M8.500 5 7.200 7H4.500C3.700 7 3 7.700 3 8.500v9c0 .8.7 1.500 1.500 1.500h15c.8 0 1.500-.7 1.500-1.500v-9c0-.8-.7-1.500-1.500-1.500h-2.700L15.500 5zM12 9a4 4 0 1 1-.02 0z'],
  ['galerie', 'Galerie', '#c9577f', 'M4 5h16v14H4zm2 11.500h12l-4-5.500-3 3.800-2-2.300zM8 7.500a1.500 1.500 0 1 0 .02 0z'], ['carte', 'Carte', '#4a8fd0', 'M12 2.500a6.800 6.800 0 0 0-6.800 6.800c0 5 6.800 12.200 6.800 12.200s6.800-7.200 6.800-12.200A6.800 6.800 0 0 0 12 2.500zm0 4.200a2.600 2.600 0 1 1-.02 0z'], ['taxi', 'Taxi', '#e0a81e', 'M9.500 3h5v2h2c.8 0 1.400.4 1.700 1.200L20 11c.6.400 1 1 1 1.800V18h-3v-1.600H6V18H3v-5.200c0-.8.4-1.400 1-1.800l1.800-4.800C6.100 5.400 6.700 5 7.500 5h2zM6.600 10.200h10.800l-1.200-3H7.800z'],
  ['voyages', 'Voyages', '#1f8fb0', 'M3 9.500C3 6 7 3.500 12 3.500S21 6 21 9.500H3zM11 10.500h2V18c0 1.700 2.500 1.700 2.500 0h2c0 4.300-6.500 4.300-6.500 0zM5 20.500c2-1 4-1 6 0v1H5z'], ['banque', 'Banque', '#2b8f86', 'M12 3 3 7.800V10h18V7.800zM5 11.500h2.600V17H5zm5.700 0h2.600V17h-2.600zm5.700 0H19V17h-2.600zM3 18.500h18V21H3z'], ['meteo', 'Météo', '#3f7fd6', 'M8 4.500a4 4 0 0 1 3.900 3.200A5.500 5.500 0 0 0 7 12.500a4 4 0 0 1 1-8zM9 20a4 4 0 0 1-.3-8 4.800 4.800 0 0 1 9.200 1.300A3.400 3.400 0 0 1 17.500 20z'], ['agenda', 'Agenda', '#d0573f', 'M7 3h2v2h6V3h2v2h3v15H4V5h3zM6 10v8h12v-8z'],
];
const svg = (d: string) => `<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${d}"/></svg>`;
export const teinte = (id: string) => `hsl(${[...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7)} 38% 46%)`;
const DETTES: Record<string, string> = { superette: 'Supérette du Marché', boulangerie: 'La Mie Dorée', mode: 'Fil & Coton', restaurant: 'Le Tilleul' };
/** Où le taxi te dépose, quand la rue la plus proche n'est pas le bon côté. */
const DEPOSE: Record<string, [number, number]> = { maison: [7.2, 20.6], ecole: [127.6, 26], boulangerie: [96.5, 34.8], superette: [98, 34.8], mode: [91.5, 34.8], restaurant: [90, 34.8], consigne: [94, 31.4], parc: [4.5, 32.2], emploi: [-30, 31.4], cabinet: [-37.5, 31.4], aeroport: [12.6, 20.7] };

export class Telephone {
  data = { msgs: [] as Message[], ops: [] as { t: number; txt: string; e: number }[], /** Déjà envoyé : clé → jour. */ dit: {} as Record<string, number>, /** Rendez-vous notés : personne → minute de jeu. */ prevus: {} as Record<string, number> };
  ouvert = false; private ecran: Ecran = 'accueil'; private arg = ''; private sel = 0; private pile: [Ecran, string, number][] = []; private el: HTMLElement; private vue: HTMLElement; private L: Ligne[] = []; private cle = ''; private photos: string[] = []; private objet: THREE.Group; private secT = 0; private vie = 0; private selfie = false; private focale = 55; private flash = 0;
  private appel: { n: Npc | null; nom: string; t: number; etat: 'sonne' | 'parle' | 'fini'; txt: string } | null = null; private rdv = new Map<string, { fin: number; dit: boolean }>(); private pose = false;
  constructor(private g: Game) {
    const d = document.createElement('div'); d.className = 'tel'; g.hud.root.append(d); this.el = d; this.vue = document.createElement('div'); this.vue.className = 'objectif'; this.vue.innerHTML = '<i></i><i></i><i></i><i></i><b></b>'; g.hud.root.append(this.vue); try { this.photos = JSON.parse(localStorage.getItem(PHOTOS) ?? '[]'); } catch { /* pas de photos */ }
    this.objet = new THREE.Group(); const c = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.15, 0.009), g.assets.plain('#15171a', 0.25, 0.4, true)), e = new THREE.Mesh(new THREE.PlaneGeometry(0.064, 0.138), new THREE.MeshBasicMaterial({ color: '#9fc4e8', toneMapped: false })); e.position.z = -0.0052; e.rotation.y = Math.PI; this.objet.add(c, e); this.objet.visible = false; g.view.scene.add(this.objet);
  }
  get objets(): THREE.Object3D[] { return [this.objet]; }
  /** Appareil photo ouvert : la vue change. */ get vise() { return this.ouvert && this.ecran === 'photo'; }
  private npc(id: string) { return this.g.npcs.get(id) ?? null; }
  private nom(de: string) { return this.npc(de)?.p.name ?? de; }
  get nonLus() { return this.data.msgs.filter((m) => !m.lu).length; }

  // ---------- Ouvrir, fermer, choisir ----------
  /** Ouvre directement l'appareil photo ; le fermer range le téléphone. */
  appareil() { this.ouvre(); if (!this.ouvert) return; this.va('photo'); this.pile = []; }
  bascule() { if (this.ouvert) this.ferme(); else this.ouvre(); }
  /** Ouvre directement les missions (touche J). */ missions() { this.ouvre(); if (this.ouvert) this.va('missions'); }
  ouvre() { const g = this.g, p = g.player; if (this.ouvert || p.view || g.house.bath.on || p.state === 'lie' || g.partie.enManche) return; this.ouvert = true; g.input.fleches = false; this.ecran = 'accueil'; this.arg = ''; this.sel = this.nonLus ? 0 : this.sel % APPLIS.length; this.pile = []; this.cle = ''; this.el.classList.add('on'); g.sound.tone(620, 0.05, 0.03, 'sine', 900); }
  ferme() { if (!this.ouvert) return; if (this.vise) this.quittePhoto(); this.ouvert = false; this.g.input.fleches = true; this.appel = null; this.el.classList.remove('on'); this.g.sound.tone(900, 0.05, 0.03, 'sine', 600); this.range(); }
  private va(e: Ecran, arg = '') { this.pile.push([this.ecran, this.arg, this.sel]); this.ecran = e; this.arg = arg; this.sel = 0; this.cle = ''; if (e === 'photo') this.entrePhoto(); }
  private retour() { this.g.sound.tone(700, 0.03, 0.02); if (this.vise) this.quittePhoto(); this.appel = null; const k = this.pile.pop(); if (!k) { this.ferme(); return; } [this.ecran, this.arg, this.sel] = k; this.cle = ''; }
  /** La flèche du haut (retour) et la barre du bas (accueil, puis ranger). */
  navigue(k: string) { if (k === 'retour') { this.retour(); return; } if (this.ecran === 'accueil') { this.ferme(); return; } if (this.vise) this.quittePhoto(); this.appel = null; this.pile = []; this.ecran = 'accueil'; this.arg = ''; this.sel = 0; this.cle = ''; this.g.sound.tone(700, 0.03, 0.02); }
  /** Écran tactile : on touche une ligne ou une appli. */
  touche(i: number) { const l = this.L.filter((k) => k.fait)[i]; if (!l) return; this.sel = i; this.g.sound.tone(1100, 0.04, 0.03, 'sine', 1400); this.cle = ''; l.fait!(); }
  controls() {
    const g = this.g, I = g.input, grille = this.ecran === 'accueil' || this.ecran === 'galerie', w = Math.sign(I.wheel); if (I.hit('KeyT')) { this.ferme(); return; } if (this.vise) { this.commandePhoto(w); return; } I.wheel = 0;
    let d = w; if (I.hit('ArrowDown')) d += grille ? 3 : 1; if (I.hit('ArrowUp')) d -= grille ? 3 : 1; if (grille) { if (I.hit('ArrowRight')) d++; if (I.hit('ArrowLeft')) d--; } else if (I.hit('ArrowLeft')) { this.retour(); return; }
    const n = this.L.filter((l) => l.fait).length; if (d && n) { this.sel = THREE.MathUtils.clamp(this.sel + d, 0, n - 1); g.sound.tone(1500, 0.025, 0.018); } if (I.hit('Mouse2') || I.hit('Backspace')) { this.retour(); return; }
    if (I.hit('Mouse0') || I.hit('Enter') || (I.hit('ArrowRight') && !grille)) { const l = this.L.filter((k) => k.fait)[this.sel]; if (l) { g.sound.tone(1100, 0.04, 0.03, 'sine', 1400); this.cle = ''; l.fait!(); } }
  }

  // ---------- À chaque image ----------
  update(dt: number) {
    const g = this.g; this.flash = Math.max(0, this.flash - dt); this.vue.style.setProperty('--f', String(Math.min(1, this.flash * 4))); if ((this.secT += dt) > 1) { this.secT = 0; this.veille(); } if (this.appel) this.sonne(dt);
    if (!this.ouvert) return; const p = g.player; if (p.view && !this.vise) { this.ferme(); return; } this.tient(); this.dessine();
  }
  /** Le personnage tient le téléphone devant lui. */
  private tient() {
    const p = this.g.player, on = !p.ride && !p.held && !p.nage && (p.state === 'free' || p.state === 'sit') && !this.vise && (!p.gestures || this.pose); if (!on) { this.range(); return; }
    if (!this.pose) { this.pose = true; p.gestures = () => { const f = p.facing, H = p.char.look.height, a = new V(Math.sin(f), 0, Math.cos(f)), r = new V(-a.z, 0, a.x); p.char.reach.r = p.pos.clone().addScaledVector(a, 0.3).addScaledVector(r, 0.07).add(new V(0, (p.state === 'sit' ? 0.86 : 1.2) * H, 0)); }; }
    const h = new V().setFromMatrixPosition(p.char.bones['Bip01_R_Hand'].matrixWorld), f = p.facing; this.objet.visible = p.char.root.visible; this.objet.position.set(h.x + Math.sin(f) * 0.045, h.y + 0.075, h.z + Math.cos(f) * 0.045); this.objet.rotation.set(0.55, f, 0, 'YXZ');
  }
  private range() { if (this.pose) { this.pose = false; const p = this.g.player; p.gestures = null; p.char.reach.r = null; } this.objet.visible = false; }

  // ---------- Écran ----------
  private dessine() {
    const g = this.g, m = Math.floor(g.clock.minutes), cle = [this.ecran, this.arg, m, g.money, this.data.msgs.length, this.nonLus, this.photos.length, this.appel?.etat, this.appel?.txt].join(); if (cle !== this.cle) { this.cle = cle; this.page(); }
    let i = 0; for (const e of this.el.querySelectorAll<HTMLElement>('[data-i]')) { const s = i++ === this.sel; if (s !== e.classList.contains('sel')) { e.classList.toggle('sel', s); if (s && !this.g.input.tactile) e.scrollIntoView({ block: 'nearest' }); } }
  }
  private lu = '';
  private page() {
    const g = this.g, [titre, L] = this.contenu(); this.L = L; const n = L.filter((l) => l.fait).length; this.sel = Math.min(this.sel, Math.max(0, n - 1)); const haut = `<div class="barre"><b>${g.clock.label}</b><i class="ile"></i><span>${g.clock.dayName.slice(0, 3)}.<i class="pile"></i></span></div>`;
    const lu = this.ecran + this.arg, neuf = lu !== this.lu, haut0 = lu === this.lu ? this.el.querySelector('.corps')?.scrollTop ?? 0 : 0; this.lu = lu;
    const corps = this.ecran === 'accueil' ? `<div class="applis">${L.map((l) => `<div data-i class="appli">${l.h}</div>`).join('')}</div>` : `<div class="tete"><button data-nav="retour" aria-label="Retour">‹</button><h4>${esc(titre)}</h4></div><div class="corps ${this.ecran}">${L.map((l) => `<div ${l.fait ? 'data-i' : ''} class="${l.cls ?? 'li'}">${l.h}</div>`).join('')}</div>`; this.el.innerHTML = `<div class="ecran ${this.ecran}${neuf ? ' entre' : ''}">${haut}${corps}<button data-nav="barre" class="maison" aria-label="Accueil"><i></i></button></div><p class="aide">${[['Molette', ''], ['Clic', 'ouvrir'], ['Clic droit', 'retour']].map(([a, b]) => g.hud.touche(a) + b).join(' ')}</p>`;
    const f = this.el.querySelector('.corps.fil'); if (f) f.scrollTop = 1e6; if (haut0 && g.input.tactile) this.el.querySelector('.corps')!.scrollTop = haut0;
  }
  private rond(id: string, nom: string) { return `<i class="rond" style="background:${teinte(id)}">${esc(nom[0])}</i>`; }
  private quand(t: number) { const j = Math.floor(t / 1440), d = this.g.clock.day - 1 - j; return d <= 0 ? heure(Math.floor((t % 1440) / 5) / 12).replace(' h', ':').replace(/:$/, ':00').replace(': ', ':') : d === 1 ? 'hier' : `il y a ${d} j`; }
  private contenu(): [string, Ligne[]] {
    const g = this.g, li = (a: string, b = '', c = '') => `${a}<span>${b}</span>${c ? `<em>${c}</em>` : ''}`, vide = (t: string): Ligne => ({ h: esc(t), cls: 'vide' });
    switch (this.ecran) {
      case 'accueil': return ['', APPLIS.map(([id, nom, c, d]) => ({ h: `<i style="background:${c}">${svg(d)}</i>${nom}${id === 'messages' && this.nonLus ? `<u>${this.nonLus}</u>` : ''}`, fait: () => { if (id === 'carte') { this.ferme(); g.ouvreCarte(); } else this.va(id); } }))];
      case 'messages': { const vus = new Map<string, Message>(); for (const m of this.data.msgs) vus.set(m.de, m); const L = [...vus.values()].sort((a, b) => b.t - a.t); return ['Messages', L.length ? L.map((m) => ({ h: li(this.rond(m.de, this.nom(m.de)), `<b>${esc(this.nom(m.de))}</b><small>${esc(m.txt)}</small>`, this.quand(m.t)), cls: m.lu ? 'li' : 'li neuf', fait: () => this.va('fil', m.de) })) : [vide('Pas encore de message.')]]; }
      case 'fil': { const L = this.data.msgs.filter((m) => m.de === this.arg), but = [...L].reverse().find((m) => m.but)?.but; for (const m of L) m.lu = true; const R: Ligne[] = L.slice(-12).map((m) => ({ h: esc(m.txt) + `<em>${this.quand(m.t)}</em>`, cls: 'bulle' })); if (but) R.push({ h: 'Itinéraire GPS', cls: 'bouton', fait: () => this.gps(but) }); if (this.npc(this.arg)) R.push({ h: 'Appeler', cls: 'bouton', fait: () => this.appelle(this.arg) }); return [this.nom(this.arg), R]; }
      case 'contacts': { const L = g.npcs.list.filter((n) => this.connu(n)).sort((a, b) => a.p.name.localeCompare(b.p.name)); return ['Contacts', [...this.principaux().map((n) => ({ h: `Rejoindre ${esc(n.p.name)}`, cls: 'bouton', fait: () => this.rejoins(n) })), ...L.map((n) => ({ h: li(this.rond(n.p.id, n.p.name), `<b>${esc(n.p.name)}</b><small>${this.lien(n)}</small>`), fait: () => this.va('contact', n.p.id) })), vide('Parle aux habitants : ils te donneront leur numéro.')]]; }
      case 'contact': { const n = this.npc(this.arg)!; return ['', [{ h: `${this.rond(n.p.id, n.p.name)}<b>${esc(n.p.name)}</b><small>${this.lien(n)}</small>`, cls: 'fiche' }, { h: 'Appeler', cls: 'bouton', fait: () => this.appelle(n.p.id) }, { h: 'Proposer de se voir', cls: 'bouton', fait: () => this.appelle(n.p.id, true) }, { h: 'Rejoindre (GPS)', cls: 'bouton', fait: () => this.rejoins(n) }, ...(g.destins.souvenir(n.p.id) ? [{ h: 'Relire votre histoire', cls: 'bouton', fait: () => { this.ferme(); g.destins.souvenir(n.p.id)?.(); } }] : [])]]; }
      case 'appel': { const a = this.appel; return ['', [{ h: `${this.rond(a?.n?.p.id ?? '', a?.nom ?? '?')}<b>${esc(a?.nom ?? '')}</b><small>${!a || a.etat === 'fini' ? 'Appel terminé' : a.etat === 'sonne' ? 'Ça sonne…' : 'En ligne'}</small><p>${esc(a?.txt ?? '')}</p>`, cls: 'fiche' }, { h: a?.etat === 'fini' ? 'Fermer' : 'Raccrocher', cls: 'bouton rouge', fait: () => this.retour() }]]; }
      case 'galerie': return [`Galerie (${this.photos.length} sur ${MAX})`, this.photos.length ? this.photos.map((s, i) => ({ h: `<img src="${s}" alt="">`, cls: 'photo', fait: () => this.va('image', String(i)) })) : [vide('Aucune photo. Ouvre Photo pour en prendre une.')]];
      case 'image': { const s = this.photos[+this.arg]; return ['', s ? [{ h: `<img src="${s}" alt="">`, cls: 'grande' }, { h: 'Enregistrer sur l’ordinateur', cls: 'bouton', fait: () => { const a = document.createElement('a'); a.href = s; a.download = 'life-unlimited-photo.jpg'; a.click(); } }, { h: 'Supprimer', cls: 'bouton rouge', fait: () => { this.photos.splice(+this.arg, 1); this.gardePhotos(); this.retour(); } }] : [vide('Photo supprimée.')]]; }
      case 'taxi': { if (g.loin) return ['Taxi', [vide('Pas de taxi ici.')]]; const L = this.courses(); return ['Taxi : où vas-tu ?', L.map(([nom, , prix, , fait]) => ({ h: li('', `<b>${esc(nom)}</b>`, eur(prix)), fait }))]; }
      case 'voyages': { if (g.loin) return ['Voyages', [vide('Profite de ton séjour !'), { h: 'Rentrer en ville', cls: 'bouton', fait: () => { this.ferme(); void g.voyage(); } }]]; return ['Voyages', [...Object.entries(DESTINATIONS).map(([id, d]) => ({ h: li('', `<b>${esc(d.nom)}</b><small>${esc(d.sous)}</small>`, eur(d.prix)), fait: () => { if (id === 'ile') { this.gps('aeroport'); g.hud.toast('L’avion pour l’île part de l’aéroport : la navette s’arrête en face de chez toi.'); return; } if (g.money < d.prix) { g.hud.toast(`Il te manque ${eur(d.prix - g.money)}.`); return; } this.ferme(); void g.pars(id as Loin); } })), vide('Tout est compris : trajet, logement et matériel.')]]; }
      case 'banque': { const D = Object.entries(g.shops.data.ardoise).filter(([, e]) => e > 0); return ['Banque', [{ h: `<small>Sur ton compte</small><b>${eur(g.money)}</b>`, cls: 'solde' }, ...D.map(([s, e]) => ({ h: `Régler ${eur(e)}, ${esc(DETTES[s] ?? s)}`, cls: 'bouton', fait: () => this.regle(s, e) })), ...(this.data.ops.length ? this.data.ops.slice(-14).reverse().map((o) => ({ h: li('', `<b>${esc(o.txt)}</b><small>${this.quand(o.t)}</small>`, `<strong class="${o.e > 0 ? 'plus' : ''}">${o.e > 0 ? '+' : '−'} ${eur(Math.abs(o.e))}</strong>`) })) : [vide('Aucune opération pour l’instant.')])]]; }
      case 'meteo': return [g.la ? 'Météo : ' + DESTINATIONS[g.carte.lieu as Loin]!.nom : g.loin ? 'Air Lagon : l’île' : 'Météo', this.meteo()];
      case 'agenda': return ['Agenda', this.agenda()];
      case 'missions': return ['Missions du jour', [...g.defis.liste().map((d) => ({ h: li('', `<b>${d.fait ? '✅ ' : ''}${esc(d.nom)}</b><small>${d.prix}</small>`, d.bouton ?? ''), ...(d.bouton ? { fait: () => { this.ferme(); d.va(); } } : {}) })), vide(`Les 3 faites : ${g.defis.prime} de plus.`)]];
      default: return ['', []];
    }
  }
  private lien(n: Npc) { const r = n.mem.relation; return this.g.couple.est(n.p.id) ? 'En couple avec toi' : n.mem.stole.length ? 'Fâché·e : tu lui as pris quelque chose' : r < -20 ? 'Ne t’aime pas trop' : r < 12 ? 'Connaissance' : r < 40 ? 'Bon contact' : r < 70 ? 'Ami·e' : 'Meilleur·e ami·e'; }
  private connu(n: Npc) { return n.mem.talks > 0 || n.p.id === 'karim'; }
  private gps(id: string) { const g = this.g, r = g.carte.reperes().find((k) => k.id === id); if (!r) { g.hud.toast(g.loin ? 'Trop loin d’ici.' : 'Introuvable pour l’instant.'); return; } g.carte.vers({ x: r.x, z: r.z, nom: r.nom, id }); this.ferme(); }

  // ---------- Messages ----------
  /** Reçoit un message : le téléphone sonne et une bulle s'affiche. */
  recoit(de: string, txt: string, but?: string) { this.data.msgs.push({ de, t: this.g.clock.minutes, txt, but }); if (this.data.msgs.length > 60) this.data.msgs.shift(); if (!(this.ouvert && this.ecran === 'fil' && this.arg === de)) this.g.hud.notif(this.nom(de), txt, teinte(de)); this.g.sound.tone(1318, 0.11, 0.05, 'sine'); this.g.sound.tone(1760, 0.16, 0.045, 'sine', 1760, 0.1); this.g.input.vibre(0.1, 0.6, 160); }
  une(k: string, toujours = false) { const d = this.g.clock.day; if (toujours ? this.data.dit[k] : this.data.dit[k] === d) return false; this.data.dit[k] = d; return true; }
  /** Une fois par seconde : ce qui mérite un message, et les rendez-vous. */
  private veille() {
    const g = this.g, h = g.clock.hour, d = g.clock.day, p = g.player; if (g.mode !== 'play' || g.focus) return; this.vie++;
    for (const [id, r] of this.rdv) { const n = this.npc(id); if (!n || g.clock.minutes > r.fin || (!r.dit && n.mem.relation < -15)) { g.jobs.guests.delete(id); this.rdv.delete(id); continue; } if (!r.dit && n.act === 'sit' && n.place.startsWith('banc')) { r.dit = true; this.recoit(id, pick(['Je suis au parc, sur le banc. T’es où ?', 'Voilà, j’y suis. Je t’attends sur le banc.']), 'ami-' + id); g.carte.amis.add(id); } }
    // Un rendez-vous noté : rappel une demi-heure avant, avec l'itinéraire, et la personne se met en route
    for (const [id, t] of Object.entries(this.data.prevus)) { if (g.clock.minutes < t - 30) continue; delete this.data.prevus[id]; const n = this.npc(id); if (!n || g.clock.minutes > t + 120 || !this.invite(id, t + 150)) continue; this.recoit(id, `On se voit toujours à ${heure(Math.floor(((t / 60) % 24) * 2) / 2)} ? J’y vais, au parc.`, 'parc'); g.carte.vers({ x: 4.5, z: 38, nom: `Rendez-vous avec ${n.p.name}`, id: 'parc' }); return; }
    if (g.loin || p.state === 'lie' || this.vie < 14) return;
    if (this.une('bienvenue', true)) { this.recoit('karim', 'Yo, c’est Karim, ton voisin ! J’ai eu ton numéro par Léna. Si t’as besoin d’un truc, tu m’appelles.'); return; }
    if (this.une('bienvenue-ecole', true)) { this.recoit('École des Tilleuls', 'Bienvenue au cours pour adultes ! À 19 ans, il n’est jamais trop tard pour reprendre sa seconde. Dans ta classe, tout le monde l’a ratée une fois.', 'ecole'); return; }
    const j = (d - 1) % 7, C = HORAIRES.filter((k) => k[0] === j && h > k[1] - 0.65 && h < k[1] - 0.15)[0]; if (C && (g.school.data.inscrit || C[1] < 9) && this.une('cours' + C[1])) { this.recoit('École des Tilleuls', `Cours de ${MATIERES[C[2]].nom.toLowerCase()} à ${heure(C[1])}.`, 'ecole'); return; }
    if (h > 9.4 && h < 20) for (const [s, e] of Object.entries(g.shops.data.ardoise)) if (e > 0 && this.une('dette-' + s)) { this.recoit(DETTES[s] ?? s, `Il reste ${eur(e)} à régler chez nous. Tu peux passer, ou payer depuis ton appli Banque.`, s); return; }
    if (h > 8.7 && h < 11 && !g.jobs.data.paies.some((k) => k.m === 'livreur' && k.jour > d - 3) && !g.jobs.on && d % 2 === 0 && this.une('colis')) { this.recoit('Consigne à colis', '3 colis à livrer aujourd’hui, 8 € par colis remis en main propre. La fourgonnette est sur la place.', 'consigne'); return; }
    if (g.money >= 290 && !g.vol.data.billet && this.une('ile', true)) { this.recoit('Air Lagon', 'Tu as de quoi partir : 290 € l’aller-retour pour l’île. La navette de l’aéroport s’arrête en face de chez toi.', 'aeroport'); return; }
    if (h > 14.5 && h < 21 && this.vie % 20 === 0) { const L = g.npcs.list.filter((n) => n.mem.relation > 10 && !n.hidden && !n.life?.inside && !this.rdv.has(n.p.id) && (n.place === 'parler' || n.place.startsWith('banc')) && n.pos.distanceTo(p.pos) > 25); const n = L.length ? pick(L) : null; if (n && this.une('ami')) { g.carte.amis.add(n.p.id); this.recoit(n.p.id, pick(['T’es dans le coin ? Passe, on est dehors.', 'Tu fais quoi ? Viens, je suis posé·e dehors.', 'Hé, viens discuter deux minutes si t’as rien à faire.']), 'ami-' + n.p.id); } }
  }

  // ---------- Appels ----------
  /** Installe la personne sur un banc du parc jusqu'à `fin`. */
  private invite(id: string, fin: number) { const g = this.g, pris = new Set(g.npcs.list.map((k) => k.place)), b = [2, 3, 0, 1].map((k) => 'banc' + k).find((k) => !pris.has(k)); if (!b) return false; g.jobs.guests.set(id, b); this.rdv.set(id, { fin, dit: false }); g.carte.amis.add(id); return true; }
  /** Léna ou Noah, sauf celui que tu incarnes. */ private principaux() { return this.g.npcs.list.filter((n) => n.p.jumeau && this.g.look.avatar !== n.p.look.avatar && !this.g.destins.absente(n.p.id)); }
  /** GPS jusqu'à la personne, où qu'elle soit. */
  private rejoins(n: Npc) {
    const g = this.g; if (g.loin) { g.hud.toast('Trop loin d’ici.'); return; }
    if (!n.hidden) { g.carte.amis.add(n.p.id); this.gps('ami-' + n.p.id); return; }
    const chez = n.p.home && n.life ? g.homes.of(n.p.home).gate.c : null; g.carte.vers(chez ? { x: chez.x, z: chez.z, nom: `Chez ${n.p.name}` } : { x: 4.5, z: 38, nom: 'Le parc', id: 'parc' }); g.hud.toast(chez ? `${n.p.name} est à la maison.` : `${n.p.name} n’est pas dehors. Propose-lui de se voir.`); this.ferme();
  }
  private appelle(id: string, rdv = false) { const n = this.npc(id)!; this.va('appel', rdv ? 'rdv' : ''); this.appel = { n, nom: n.p.name, t: 0, etat: 'sonne', txt: '' }; }
  private sonne(dt: number) {
    const a = this.appel!, g = this.g, was = a.t; a.t += dt; if (a.etat === 'sonne') { if (Math.floor(was / 1.5) !== Math.floor(a.t / 1.5) || was === 0) { g.sound.tone(440, 0.55, 0.035); } if (a.t > 3.1) this.decroche(a); } else if (a.etat === 'parle' && a.t > 0) { a.etat = 'fini'; this.cle = ''; }
  }
  private decroche(a: NonNullable<Telephone['appel']>) {
    const g = this.g, n = a.n!, h = g.clock.hour, m = n.mem, rdv = this.arg === 'rdv'; let txt: string; const dort = !!n.life?.asleep || h < 6.5 || h > 23.2, boulot = n.act === 'work' || n.place === 'travail' || n.place.startsWith('poste');
    // Léna et Noah décrochent toujours
    const proche = !!n.p.jumeau; if (!proche && (dort || (m.relation < -30 && Math.random() < 0.7))) { a.etat = 'fini'; a.txt = 'Pas de réponse.'; this.cle = ''; g.sound.tone(480, 0.25, 0.04, 'square'); return; }
    if (m.stole.length) txt = 'Toi ? Rends-moi ce que tu m’as pris, après on parlera.'; else if (g.la) txt = pick([`Attends, t’es ${DESTINATIONS[g.carte.lieu as Loin]!.loin} ?! La chance !`, 'Je t’entends mal… Envoie des photos !']); else if (g.loin) txt = pick(['Attends, t’es sur l’île ?! La chance ! Ramène du soleil.', 'Je t’entends mal… c’est la mer derrière toi ?']); else if (rdv) {
      if (proche && (boulot || dort || h < 8 || h > 20.5)) { // pas maintenant : on note une heure
        const q = h < 9 ? 10 : h < 17 ? 18 : 34, t = g.clock.minutes + (q - h) * 60; this.data.prevus[n.p.id] = Math.round(t); txt = `${dort ? 'Mmh… tu me réveilles. ' : h < 8 || h > 20.5 ? 'Il est tard. ' : 'Là je bosse. '}On dit ${q === 34 ? 'demain à 10 h' : 'à ' + q + ' h'} au parc ? Je te le rappelle.`; g.save();
      } else if (boulot) txt = 'Là je bosse, je peux pas. Rappelle-moi plus tard.'; else if (h < 8 || h > 20.5) txt = 'À cette heure-ci ? Non, demain plutôt.'; else if (m.relation < -5 && !proche) txt = 'Euh… non, pas aujourd’hui.'; else { const pris = new Set(g.npcs.list.map((k) => k.place)), b = [2, 3, 0, 1].map((k) => 'banc' + k).find((k) => !pris.has(k)); if (!b || (!n.p.life && !proche)) txt = 'Je suis coincé·e là, une autre fois !'; else { g.jobs.guests.set(n.p.id, b); this.rdv.set(n.p.id, { fin: g.clock.minutes + 150, dit: false }); g.carte.amis.add(n.p.id); g.carte.vers({ x: 4.5, z: 38, nom: 'Le parc', id: 'parc' }); txt = pick(['Ça marche, je pars maintenant. À tout de suite au parc !', 'Grave, j’arrive ! On se rejoint au parc.']); } } }
    else if (dort) txt = 'Mmh… je dormais. C’est toi ? Dis-moi.'; else { const ou = boulot ? 'Je suis au boulot' : n.life?.inside || n.place === 'maison' ? 'Je suis à la maison' : n.place.startsWith('banc') || n.place === 'parler' ? 'Je suis dehors, au calme' : n.place === 'jardin' ? 'Je suis dans mon jardin' : 'Je me balade en ville'; txt = `${pick(m.relation > 30 ? ['Ah, c’est toi !', 'Hé, ça va ?', 'Tiens, je pensais à toi !'] : ['Allô ?', 'Oui, allô ?'])} ${ou}${boulot ? ', on se parle après ?' : pick([', passe si tu veux.', ', et toi, tu fais quoi ?', '. Tu voulais quoi ?'])}`; if (!n.hidden) g.carte.amis.add(n.p.id); if (g.clock.minutes - m.lastTalk > 45) { m.lastTalk = g.clock.minutes; n.feel(3); g.needs.add('social', 9); } }
    a.etat = 'parle'; a.txt = txt; a.t = -(1.6 + txt.length * 0.05); this.cle = ''; g.voix.avec(n.p.id); if (!g.voix.parle({ id: n.p.id, pitch: n.p.pitch, femme: g.parole.qui(n).femme }, txt, 0)) g.sound.voice(n.p.pitch, Math.min(9, Math.ceil(txt.length / 6)));
  }

  // ---------- Appareil photo ----------
  private entrePhoto() { const g = this.g, p = g.player; if (p.ride || p.state === 'lie' || p.nage) { g.hud.toast(p.ride ? 'Descends pour prendre une photo.' : 'Pas maintenant.'); this.retour(); return; } this.range(); this.selfie = false; this.focale = 55; this.el.classList.add('cache'); g.hud.root.classList.add('cadrage'); p.view = (dt, cam) => this.camera(dt, cam); }
  private quittePhoto() { const p = this.g.player; p.view = null; p.cap = null; p.focale = null; p.char.reach.r = null; p.char.lookAt = null; this.el.classList.remove('cache'); this.g.hud.root.classList.remove('cadrage'); }
  private camera(dt: number, cam: THREE.PerspectiveCamera) {
    const p = this.g.player, H = p.char.look.height, tete = p.char.headPos(), dir = p.camDir(), plat = new V(dir.x, 0, dir.z).normalize(); if (tete.distanceTo(p.pos) > 3) tete.copy(p.pos).setY(p.pos.y + 1.6 * H);
    if (this.selfie) { p.cap = p.camYaw; const r = new V(plat.z, 0, -plat.x), at = tete.clone().addScaledVector(dir, -0.62).add(new V(0, 0.03, 0)).addScaledVector(r, 0.1), vers = at.clone().sub(tete).normalize(), mur = this.g.physics.sweep(tete, vers, 0.64, 0.05); at.copy(tete).addScaledVector(vers, Math.max(0.3, mur)); cam.position.copy(at); p.char.reach.r = at.clone().addScaledVector(r, -0.12).add(new V(0, -0.1, 0)).addScaledVector(plat, 0.05); p.char.lookAt = at; }
    else { p.cap = p.camYaw + Math.PI; p.char.reach.r = null; p.char.lookAt = null; cam.position.set(p.pos.x + plat.x * 0.26, tete.y + 0.05, p.pos.z + plat.z * 0.26); }
    cam.rotation.set(-p.camPitch, p.camYaw, 0, 'YXZ'); if (Math.abs(cam.fov - this.focale) > 0.05) { cam.fov += (this.focale - cam.fov) * (1 - Math.exp(-dt * 9)); cam.updateProjectionMatrix(); }
  }
  private commandePhoto(w: number) {
    const g = this.g, I = g.input; I.wheel = 0; if (w) this.focale = THREE.MathUtils.clamp(this.focale + w * 5, this.selfie ? 45 : 14, 75); if (I.hit('ArrowUp')) this.focale = Math.max(this.selfie ? 45 : 14, this.focale - 6); if (I.hit('ArrowDown')) this.focale = Math.min(75, this.focale + 6);
    if (I.hit('KeyR') || I.hit('KeyE')) { this.selfie = !this.selfie; this.focale = this.selfie ? 62 : 55; g.sound.click(); } if (I.hit('Mouse2') || I.hit('Backspace')) { this.retour(); return; } if (I.hit('Mouse0') || I.hit('Enter')) this.prend();
    g.hud.setAim(false); g.hud.setKeys([['Clic', 'Photo'], ['Molette', 'Zoom'], ['R', this.selfie ? 'Vue normale' : 'Selfie'], ['Clic droit', 'Fermer']]);
  }
  private prend() {
    const g = this.g, src = g.view.canvas; g.player.updateCamera(0.016); g.view.render(0.016); const c = document.createElement('canvas'), W = 640, H = 360; c.width = W; c.height = H; const k = Math.max(W / src.width, H / src.height), w = src.width * k, h = src.height * k; c.getContext('2d')!.drawImage(src, (W - w) / 2, (H - h) / 2, w, h); this.photos.unshift(c.toDataURL('image/jpeg', 0.76)); this.photos.length = Math.min(MAX, this.photos.length); this.gardePhotos(); this.flash = 0.45; g.sound.declic(); if (!this.selfie) g.la?.photo(g.view.camera, this.photos[0]); if (!this.selfie && !g.loin) { const n = g.npcs.list.filter((k) => !k.hidden && k.char.root.visible && k.pos.distanceTo(g.player.pos) < 7 && k.greet <= 0 && k.sees(g.player.pos, 7)).sort((x, y) => x.pos.distanceTo(g.player.pos) - y.pos.distanceTo(g.player.pos))[0]; if (n) setTimeout(() => { if (!n.hidden) n.dis([g.parole.dit(n, 'photo')], 3); }, 700); } g.input.vibre(0.1, 0.5, 90); g.needs.add('plaisir', 1); g.defis.note('photo'); g.hud.hint('Photo rangée dans la galerie du téléphone.');
  }
  /** Garde dans la galerie ce qu'on voit à l'écran. */
  garde() { this.selfie = false; this.prend(); }
  private gardePhotos() { for (;;) try { localStorage.setItem(PHOTOS, JSON.stringify(this.photos)); return; } catch { if (!this.photos.length) return; this.photos.pop(); } }

  // ---------- Taxi, banque, météo, agenda ----------
  private courses(): [string, P2, number, number, () => void][] {
    const g = this.g, p = g.player.pos, but = g.carte.but, R = g.carte.reperes().filter((r) => r.id in DEPOSE), L: [string, P2][] = [...(but && !(but.id && but.id in DEPOSE) ? [[but.nom === 'Point' ? 'Ton point sur la carte' : but.nom, this.trottoir([but.x, but.z])] as [string, P2]] : []), ...R.map((r) => [r.nom, DEPOSE[r.id]] as [string, P2])];
    return L.map(([nom, q]) => { const d = Math.hypot(q[0] - p.x, q[1] - p.z), prix = Math.round((3 + d * 0.022) * 10) / 10; return [nom, q, prix, d, () => this.taxi(nom, q, prix)] as [string, P2, number, number, () => void]; }).filter((k) => k[3] > 14);
  }
  /** Bord de la rue la plus proche d'un point. */
  private trottoir([x, z]: P2): P2 { const [, q, d] = surRue([x, z]); if (d < 0.5) return [q[0], q[1] - 5.2]; const k = 5.3 / d; return [q[0] + (x - q[0]) * k, q[1] + (z - q[1]) * k]; }
  private taxi(nom: string, q: P2, prix: number) {
    const g = this.g, p = g.player; if (g.money < prix) { g.hud.toast(`Il te manque ${eur(prix - g.money)} pour cette course.`); return; } if (g.police.actif) { g.hud.toast('Aucun taxi ne s’arrêtera avec la police derrière toi.'); return; } if (g.jobs.on && g.jobs.on !== 'livreur') { g.hud.toast('Termine ton service d’abord.'); return; } this.ferme();
    void g.passe('En taxi…', () => { if (g.cars.mine) g.cars.leave(true); p.stand(); p.warp(new V(q[0], (g.physics.groundY(q[0], q[1], 1.2) ?? -0.15) + 0.03, q[1]), 0); g.shops.pay(prix, 'Taxi'); g.skip(4); p.char.play('idle_breathe_01', 0); }, `Course vers « ${nom} » : ${eur(prix)}.`);
  }
  private regle(s: string, e: number) { const g = this.g; if (g.money < e) { g.hud.toast(`Il te manque ${eur(e - g.money)}.`); return; } g.shops.regle(s); g.shops.pay(e, DETTES[s] ?? s); this.recoit(DETTES[s] ?? s, 'Paiement bien reçu. Merci, on n’en parle plus.'); g.save(); }
  note(txt: string, e: number) { this.data.ops.push({ t: this.g.clock.minutes, txt, e }); if (this.data.ops.length > 40) this.data.ops.shift(); }
  private meteo(): Ligne[] {
    const g = this.g, m0 = g.clock.minutes, ile: Climat = g.la ? (g.carte.lieu as 'mont' | 'jungle') : !!g.loin, dessin = (h: number, c: number) => (h < 6.4 || h > 20.4 ? '<path d="M15 3.500a8.500 8.500 0 1 0 6 13A7 7 0 0 1 15 3.500z" fill="#cfd8ea"/>' : c > 0.5 ? '<path d="M8 19a4.500 4.500 0 0 1-.3-9 5.500 5.500 0 0 1 10.600 1.500A3.800 3.800 0 0 1 17.500 19z" fill="#dfe6ec"/>' : `<circle cx="${c > 0.34 ? 15 : 12}" cy="${c > 0.34 ? 8.500 : 12}" r="${c > 0.34 ? 4.500 : 6}" fill="#ffc94d"/>${c > 0.34 ? '<path d="M7.500 20a4 4 0 0 1-.2-8 5 5 0 0 1 9.600 1.300A3.400 3.400 0 0 1 16.200 20z" fill="#dfe6ec"/>' : ''}`);
    const d0 = g.clock.day, M = g.meteo, ciel: Record<string, number> = { soleil: 0.1, nuages: 0.42, couvert: 0.7, pluie: 0.8, orage: 0.9 }, goutte = '<path d="M8 20l-1.500 3M13 20l-1.500 3M18 20l-1.500 3" stroke="#6fb4ff" stroke-width="1.600"/>';
    const img = (h: number, t: string) => dessin(h, ciel[t]) + (t === 'pluie' || t === 'orage' ? goutte : '');
    const h0 = g.clock.hour, t0 = M.maintenant(d0, h0, ile);
    const heures = Array.from({ length: 4 }, (_, i) => { const m = (Math.floor(m0 / 180) + i + 1) * 180, d = Math.floor(m / 1440) + 1, h = (m / 60) % 24; return { h: `<span>${heure(Math.round(h) % 24)}</span><svg viewBox="0 0 24 24">${img(h, M.maintenant(d, h, ile))}</svg><em>${M.degres(d, h, ile)}°</em>`, cls: 'li prev' }; });
    const jours = Array.from({ length: 5 }, (_, i) => { const d = d0 + i + 1, j = M.jour(d, ile); return { h: `<span>${JOURS[(d - 1) % 7]}</span><svg viewBox="0 0 24 24">${img(12, j.temps)}</svg><em>${j.tmin}° / ${j.tmax}°</em>`, cls: 'li prev' }; });
    return [{ h: `<svg viewBox="0 0 24 24">${img(h0, t0)}</svg><b>${M.degres(d0, h0, ile)}°</b><small>${M.nom(t0, ile)} · ${M.jour(d0, ile).tmin}° à ${M.jour(d0, ile).tmax}°</small>`, cls: 'temps' }, ...heures, { h: 'Les prochains jours', cls: 'inter' }, ...jours];
  }
  private agenda(): Ligne[] {
    const g = this.g, d = g.clock.day, j = (d - 1) % 7, L: Ligne[] = [{ h: 'Aujourd’hui', cls: 'inter' }], C = HORAIRES.filter((k) => k[0] === j); for (const [, t, m] of C) L.push({ h: `<i class="trait" style="background:${MATIERES[m].couleur}"></i><span><b>${MATIERES[m].nom}</b><small>${heure(t)}${g.clock.hour > t + 1.4 ? ', passé' : ''}</small></span>`, fait: () => this.gps('ecole') }); if (!C.length) L.push({ h: 'Pas de cours.', cls: 'vide' });
    L.push({ h: 'Travail', cls: 'inter' }); for (const [m, k] of Object.entries(METIERS)) L.push({ h: `<i class="trait" style="background:#c98a2e"></i><span><b>${k.nom}</b><small>${k.lieu}${g.jobs.fait(m as keyof typeof METIERS) ? ', déjà fait aujourd’hui' : ''}</small></span>`, fait: () => this.gps({ boulanger: 'boulangerie', caisse: 'superette', livreur: 'consigne' }[m as 'livreur']) });
    const n = g.school.moyenne; if (n !== null) L.push({ h: 'École', cls: 'inter' }, { h: `Moyenne générale : ${String(n).replace('.', ',')} sur 20`, cls: 'vide' }); if (g.school.bulletin) L.push({ h: `Mon bulletin${g.school.bulletin.lu ? '' : ' (nouveau)'}`, cls: 'bouton', fait: () => { this.ferme(); g.school.lisBulletin(); } }); return L;
  }
  load(d?: Partial<Telephone['data']>) { if (d) Object.assign(this.data, d); }
  static oublie() { try { localStorage.removeItem(PHOTOS); } catch { /* rien */ } }
}
