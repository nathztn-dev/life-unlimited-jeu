// Ce que le voyage doit savoir d'un aéroport, en ville ou sur l'île.
import type * as THREE from 'three';
import type { Zone } from '../entities/voyageur';
import type { Kit, Volet } from './kit';
import type { Carrousel } from './bagages';

/** Place d'un agent ou point d'arrêt : x, z, orientation. */
export type Place = [number, number, number];
export type Trajet = [number, number][];
export interface Aerogare {
  build(): void; groupe: THREE.Group; carrousel: Carrousel; led: THREE.MeshStandardMaterial; portillon: Volet; barriere: Volet | null; affiche: string; poids: { redraw: () => void };
  bac: { root: THREE.Group; plein: THREE.Group }; /** Le bac va de a vers b sous les rayons X. */ tapisBac: [[number, number], [number, number]]; /** Portique : on est passé quand z franchit cette ligne. */ portique: { x: number; z: number; sens: number };
  /** Valise : balance, puis trajet du tapis. */ balance: [number, number, number]; soute: Trajet;
  agents: { billets: Place; guichet: Place; entree: Place; portique: Place; police: Place; porte: Place; douane: Place; arrivees: Place }; /** Navette. */ bus: [number, number]; arret: Place;
  /** Trajets de la guide pour chaque étape. */ routes: Record<string, Trajet>;
  /** Trajet des voyageurs qui se promènent, et file d'attente. */ promenades: Trajet[]; files: Place[]; /** Ceux qui attendent leur valise. */ attente: Place[]; k: Kit; m: Kit; sieges: { p: THREE.Vector3; face: number }[]; zones: Zone[];
  zone(x: number, z: number): Zone; lieu(x: number, z: number): string; ouvrePorte(v: boolean): void; update(dt: number, gens: THREE.Vector3[]): void; detail(z: Zone): void;
}
