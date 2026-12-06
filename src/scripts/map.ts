/**
 * Pantalla 2: el avión (con Gaucho asomado) sigue una ruta punteada bien vueltera
 * de Córdoba a Buenos Aires.
 */
import { ROUTE_POINTS } from './route';

const PLANE_SCALE = 0.48;
const FLIGHT_MS = 22000;

// Cómo se acomoda el dibujo (448×695) dentro del mapa (390×844).
const K = 0.78;
const X0 = 44 - 45 * K;
const Y0 = 205 - 43 * K;
const place = ([x, y]: [number, number]) => ({ x: X0 + x * K, y: Y0 + y * K });

// Fecha en que "aterriza" el portfolio. Antes de eso el avión sigue en camino.
const DELIVERY = new Date(2026, 11, 12); // 12 de Diciembre de 2026
const DELIVERY_LABEL = 'Fecha de entrega: 12 de Diciembre';
const EN_CAMINO = 0.7; // hasta qué punto de la ruta llega antes de la fecha

function isDelivered(): boolean {
  // Atajo de desarrollo: /#mapa-entregado simula que ya es 12 de Diciembre.
  if (import.meta.env.DEV && location.hash === '#mapa-entregado') return true;
  return new Date() >= DELIVERY;
}

const easeInOut = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);
const wrap180 = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

export function startFlight(root: HTMLElement): void {
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;

  const pts = ROUTE_POINTS.map(place);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const route = $<SVGPathElement>('#route');
  const ghost = $<SVGPathElement>('#route-ghost');
  const reveal = $<SVGPathElement>('#trail-reveal');
  for (const p of [route, ghost, reveal]) p.setAttribute('d', d);

  const total = reveal.getTotalLength();
  reveal.style.strokeDasharray = `${total}`;
  reveal.style.strokeDashoffset = `${total}`;

  const start = pts[0];
  const end = pts[pts.length - 1];
  $('#pin-origin').setAttribute('transform', `translate(${start.x} ${start.y})`);
  $('#pin-dest').setAttribute('transform', `translate(${end.x} ${end.y})`);

  const plane = $<SVGGElement>('#plane');
  const head = $<SVGGElement>('#head');
  const cv = $<SVGGElement>('#cv');
  const status = $<HTMLElement>('#status');
  const dest = $<SVGGElement>('#pin-dest');

  const delivered = isDelivered();
  const reach = delivered ? 1 : EN_CAMINO;
  if (!delivered) status.textContent = DELIVERY_LABEL;

  // Orientación suavizada: el avión no cabecea con cada pixel de la ruta.
  let ang = 0;
  let flip = 1; // 1 = panza abajo, -1 = espejado (cuando va hacia la izquierda)
  let flipTarget = 1;
  let primed = false;
  let lastT = 0;

  const pose = (len: number, bob: number, dt: number) => {
    const p = reveal.getPointAtLength(len);
    const a = reveal.getPointAtLength(Math.max(0, len - 14));
    const b = reveal.getPointAtLength(Math.min(total, len + 14));
    let target = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

    // Aterrizaje: en el último tramo se nivela y se corre al costado del pin para no taparlo.
    const k = delivered ? easeInOut(Math.min(1, Math.max(0, (len / total - 0.93) / 0.07))) : 0;
    target += wrap180(-6 - target) * k;
    const px = p.x - 50 * k;
    const py = p.y + 14 * k;

    if (!primed) {
      ang = target;
      primed = true;
    } else {
      ang += wrap180(target - ang) * Math.min(1, dt / 120);
    }

    // Nunca patas para arriba: si va hacia la izquierda, hace un "giro de barril" (espejo vertical).
    const c = Math.cos((ang * Math.PI) / 180);
    if (c < -0.25) flipTarget = -1;
    else if (c > 0.25) flipTarget = 1;
    flip += (flipTarget - flip) * Math.min(1, dt / 110);

    plane.setAttribute(
      'transform',
      `translate(${px.toFixed(2)} ${(py + bob).toFixed(2)}) rotate(${ang.toFixed(2)}) scale(${PLANE_SCALE} ${(PLANE_SCALE * flip).toFixed(3)})`,
    );
  };

  /**
   * Gaucho y su CV viven dentro del avión (que gira y se espeja), así que se les aplica la
   * transformación inversa alrededor de la ventanilla: siempre derechos y sin verse al revés.
   */
  const upright = (extra: number, dy: number) =>
    `translate(108 58) scale(1 ${flip.toFixed(3)}) rotate(${(-ang + extra).toFixed(2)}) translate(-108 -58) translate(0 ${dy.toFixed(2)})`;

  const peek = (t: number) => {
    const rise = 1 - easeInOut(Math.min(1, Math.max(0, (t - 700) / 900)));
    const wiggle = Math.sin(t / 380) * 1.6;
    head.setAttribute('transform', upright(0, rise * 26 + wiggle));
    cv.setAttribute('transform', upright(Math.sin(t / 520) * 3, rise * 34));
    cv.style.opacity = String(1 - rise);
  };

  const t0 = performance.now() + 900; // pausa corta antes del despegue
  const frame = (now: number) => {
    const dt = lastT ? Math.min(64, now - lastT) : 16;
    lastT = now;
    const t = now - t0;

    if (t < 0) {
      pose(0, 0, dt);
      peek(0);
      return requestAnimationFrame(frame);
    }
    const p = Math.min(1, t / FLIGHT_MS);
    const len = easeInOut(p) * total * reach;
    const bob = Math.sin(t / 260) * 1.6 * (1 - p * 0.5);
    pose(len, bob, dt);
    peek(t);
    reveal.style.strokeDashoffset = `${total - len}`;

    if (!delivered) {
      // Todavía no es la fecha: sigue en camino, sin aterrizar.
    } else if (p < 1) {
      status.textContent = p < 0.06 ? 'Despegando…' : 'En vuelo…';
    } else if (!root.classList.contains('landed')) {
      root.classList.add('landed');
      status.textContent = '¡Aterrizó en Buenos Aires!';
      dest.classList.add('pop');
      navigator.vibrate?.([20, 50, 20]);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
