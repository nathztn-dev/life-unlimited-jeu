#!/bin/sh
# sh plats_peche.sh <dossier des .glb préparés par « node preparer.mjs … peche.json »> : refait les cinq plats de poisson grillé.
O=$1; T=../../public/models/table; for n in sar bar saury; do node profil.mjs $O/$n.glb $O/${n}_p.glb 6000 1024; done; node profil.mjs $O/barbier.glb $O/barbier_p.glb 9000 1024
node plat_peche.mjs $T/grille_long.glb $O/saury_p.glb 0.31 0.036; node plat_peche.mjs $T/grille_sar.glb $O/sar_p.glb 0.27 0.07 grille; node plat_peche.mjs $T/grille_barbier.glb $O/barbier_p.glb 0.27 0.05 grille; node plat_peche.mjs $T/grille_bar.glb $O/bar_p.glb 0.3 0.06 grille; node plat_peche.mjs $T/grille_thon.glb pave 0.15 0.026 grille
