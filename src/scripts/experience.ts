/**
 * Máquina de estados de la experiencia:
 *
 *   loading → falling → waiting → opening → inside → outro → map
 *
 * - falling : la caja cae del camión (video mudo, autoplay)
 * - waiting : el video se congela con la caja cerrada y aparece "tocá la caja"
 * - opening : el usuario toca; se abre la caja con audio y la cámara se "zambulle" adentro
 * - inside  : transición terminada, las ratas bailan (una sola vez)
 * - outro   : terminó el video: glitch, se "apaga la tele" y vuelve la imagen
 * - map     : pantalla 2, el avión vuela de Córdoba a Buenos Aires
 */

import { startFlight } from './map';
import { glitchSfx, tvOffSfx, tvOnSfx, unlockSfx } from './sfx';

// Tiempos (segundos) dentro de /videos/caja.mp4 — ver README.
const HOLD_AT = 4.45; // la caja aterrizó y está quieta; justo antes de que entre la mano
const WARP_AT = 5.3; // las solapas ya se abren: empieza el zambullido hacia adentro
const WARP_MS = 650; // duración del zoom hacia la caja
const FLASH_MS = 380; // duración del fogonazo que tapa el corte entre videos
const GLITCH_MS = 950; // el video termina y la imagen se rompe
const TVOFF_MS = 750; // colapso a línea → punto
const BLACK_MS = 650; // pantalla apagada antes de volver

type Phase = 'loading' | 'falling' | 'waiting' | 'opening' | 'inside' | 'outro' | 'map';

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function once(el: EventTarget, type: string, timeout: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      el.removeEventListener(type, done);
      clearTimeout(t);
      resolve();
    };
    const t = setTimeout(done, timeout);
    el.addEventListener(type, done);
  });
}

export function startExperience(root: HTMLElement): void {
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const stage = $<HTMLElement>('.stage');
  const caja = $<HTMLVideoElement>('#caja');
  const ratas = $<HTMLVideoElement>('#ratas');
  const hotspot = $<HTMLButtonElement>('#hotspot');
  const loader = $<HTMLElement>('#loader');

  let phase: Phase = 'loading';
  const setPhase = (p: Phase) => {
    phase = p;
    root.dataset.phase = p;
  };
  setPhase('loading');

  caja.src = '/videos/caja.mp4';
  ratas.src = '/videos/ratas.mp4';
  caja.load();

  /** Congela el video exactamente cuando la caja queda quieta. */
  const watchHold = () => {
    if (phase !== 'falling') return;
    if (caja.currentTime >= HOLD_AT) {
      caja.pause();
      enterWaiting();
      return;
    }
    requestAnimationFrame(watchHold);
  };

  const enterWaiting = () => {
    if (phase === 'waiting') return;
    setPhase('waiting');
  };

  const begin = async () => {
    await once(caja, 'canplay', 4000);
    loader.classList.add('hide');
    ratas.preload = 'auto';
    ratas.load();

    setPhase('falling');
    try {
      await caja.play(); // muted + playsinline → autoplay permitido
      requestAnimationFrame(watchHold);
    } catch {
      // Autoplay bloqueado (ej. ahorro de batería en iOS): saltamos directo a la caja quieta.
      caja.currentTime = HOLD_AT;
      await once(caja, 'seeked', 1500);
      enterWaiting();
    }
  };

  const open = async () => {
    if (phase !== 'waiting') return;
    setPhase('opening');
    navigator.vibrate?.(25);
    unlockSfx();

    // Desbloquea el audio de las ratas dentro del gesto del usuario (iOS lo exige por elemento).
    ratas.muted = false;
    ratas.play().then(
      () => {
        ratas.pause();
        ratas.currentTime = 0;
      },
      () => {},
    );

    caja.muted = false;
    caja.volume = 1;
    caja.play().catch(() => {});

    // Esperar a que la caja se esté abriendo para zambullirnos.
    await new Promise<void>((resolve) => {
      const tick = () => {
        if (caja.currentTime >= WARP_AT || caja.ended) return resolve();
        requestAnimationFrame(tick);
      };
      tick();
    });

    // 1) zoom hacia el interior de la caja
    stage.classList.add('warp');
    navigator.vibrate?.([15, 40, 25]);
    await wait(WARP_MS);

    // 2) fogonazo que tapa el corte y entra el mundo de las ratas
    root.classList.add('flash');
    await wait(FLASH_MS * 0.45);
    ratas.currentTime = 0;
    ratas.muted = false;
    try {
      await ratas.play();
    } catch {
      ratas.muted = true; // el navegador no dejó con sonido: mejor imagen que silencio y nada
      await ratas.play().catch(() => {});
    }
    root.classList.add('inside');
    caja.pause();
    await wait(FLASH_MS * 0.55);
    root.classList.remove('flash');
    setPhase('inside');
  };

  /** Terminó el video: glitch → se apaga la tele → vuelve la imagen con la pantalla 2. */
  const outro = async () => {
    if (phase !== 'inside') return;
    setPhase('outro');
    root.classList.add('glitch');
    glitchSfx(GLITCH_MS / 1000);
    navigator.vibrate?.([30, 30, 30, 30, 60]);
    await wait(GLITCH_MS);

    root.classList.add('tvoff');
    tvOffSfx();
    await wait(TVOFF_MS);

    ratas.pause();
    root.classList.add('blackout');
    await wait(BLACK_MS);

    root.classList.add('map', 'tvon');
    tvOnSfx();
    startFlight(root);
    setPhase('map');
    await wait(1200);
    root.classList.remove('tvon');
  };

  ratas.addEventListener('ended', () => void outro());
  hotspot.addEventListener('click', open);

  // Si el usuario cambia de pestaña/app, pausamos para no gastar batería ni sonido.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      caja.pause();
      ratas.pause();
    } else if (phase === 'inside' && !ratas.ended) {
      ratas.play().catch(() => {});
    } else if (phase === 'falling') {
      caja.play().catch(() => {});
      requestAnimationFrame(watchHold);
    } else if (phase === 'opening' && !caja.ended) {
      caja.play().catch(() => {});
    }
  });

  void begin();
}
