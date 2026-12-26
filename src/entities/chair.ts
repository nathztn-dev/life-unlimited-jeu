// Éclairage de la peau, partagé par le corps, les parties nues et les cheveux.
import * as THREE from 'three';

/** Lumière adoucie : elle s'enroule un peu autour des formes (peau, cheveux) et l'ombre garde une couleur chaude au lieu de virer au bleu-noir. */
export const doux = (s: { fragmentShader: string }, tour: string, ombre: string, reflet: string) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance *', `vec3 tour = vec3(${tour}); reflectedLight.directDiffuse += clamp((dot(geometryNormal, directLight.direction) + tour) / (1. + tour), 0., 1.) * directLight.color *`)).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= vec3(${ombre}); reflectedLight.indirectSpecular *= ${reflet}; reflectedLight.directSpecular *= ${reflet};`); };
export const chair = (s: { fragmentShader: string }) => doux(s, '.22, .17, .14', '1.5, 1.38, 1.27', '.35');
