import { watchDevice } from './device';
import { startExperience } from './experience';
import { startFlight } from './map';

const app = document.getElementById('app')!;
let started = false;

watchDevice((allowed) => {
  app.dataset.device = allowed ? 'mobile' : 'blocked';
  // Los videos solo se descargan/arrancan si el dispositivo pasa el gate.
  if (allowed && !started) {
    started = true;
    // Atajo de desarrollo: /#mapa salta directo a la pantalla 2 (/#mapa-entregado la muestra ya aterrizada).
    if (import.meta.env.DEV && location.hash.startsWith('#mapa')) {
      app.classList.add('map');
      startFlight(app);
      return;
    }
    startExperience(app);
  }
});
