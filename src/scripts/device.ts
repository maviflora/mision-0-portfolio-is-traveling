/**
 * Decide si el dispositivo puede vivir la experiencia.
 *
 * - PROD: tiene que ser un celular de verdad (se mira el user agent). Tablets y PC quedan afuera.
 * - DEV : alcanza con el modo mobile de las DevTools (viewport angosto) o un UA de celular,
 *         así se puede trabajar desde la PC sin sufrir.
 */
const PHONE_UA = /Android.+Mobile|iPhone|iPod|Windows Phone|BlackBerry|Opera Mini|IEMobile/i;

function isRealPhone(): boolean {
  const uaData = (navigator as Navigator & { userAgentData?: { mobile: boolean } }).userAgentData;
  if (uaData && typeof uaData.mobile === 'boolean') {
    // Chromium: `mobile` es true también en tablets Android, así que se cruza con el UA.
    return uaData.mobile && PHONE_UA.test(navigator.userAgent);
  }
  return PHONE_UA.test(navigator.userAgent);
}

function isMobileViewport(): boolean {
  return window.matchMedia('(max-width: 820px)').matches;
}

export function canRunExperience(): boolean {
  if (import.meta.env.DEV) return isRealPhone() || isMobileViewport();
  return isRealPhone();
}

/** En dev, el gate se re-evalúa al redimensionar (activar/desactivar modo mobile sin recargar). */
export function watchDevice(onChange: (allowed: boolean) => void): void {
  onChange(canRunExperience());
  if (import.meta.env.DEV) {
    window.addEventListener('resize', () => onChange(canRunExperience()));
  }
}
