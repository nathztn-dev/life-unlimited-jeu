import './ui/style.css';
import { Game } from './game';
import { prepareImages, TACTILE } from './core/mobile';

if (TACTILE) prepareImages();
const game = new Game(document.getElementById('game') as HTMLCanvasElement);
// Accès depuis la console du navigateur (F12) pour bidouiller : essaie « jeu.clock.minutes += 60 ».
Object.assign(window, { jeu: game });
game.start().catch((e: Error) => {
  console.error(e);
  game.menu?.progress('Le jeu n’a pas pu démarrer : ' + e.message);
});
