import type { GeoPoint } from '../types';

export interface GeoOptions {
  targetAccuracyM?: number;
  timeoutMs?: number;
}

function toPoint(coords: GeolocationCoordinates): GeoPoint | null {
  if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) return null;
  const accuracy = Number.isFinite(coords.accuracy) && coords.accuracy > 0 ? coords.accuracy : 9999;
  return { lat: coords.latitude, lng: coords.longitude, accuracy };
}

function fallbackCoarsePosition(): Promise<GeoPoint> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const pt = toPoint(coords);
        if (pt) resolve(pt);
        else reject(new Error('location_unavailable'));
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) reject(new Error('location_denied'));
        else if (err.code === err.TIMEOUT) reject(new Error('location_timeout'));
        else reject(new Error('location_unavailable'));
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 30000 },
    );
  });
}

// Deteksi posisi perangkat memakai watchPosition agar GPS sempat mengunci akurasi terbaik,
// dengan fallback jaringan bila GPS hardware tidak tersedia.
export async function getPosition(options: GeoOptions = {}): Promise<GeoPoint> {
  if (!('geolocation' in navigator)) {
    throw new Error('location_unsupported');
  }

  const targetAccuracyM = options.targetAccuracyM ?? 65;
  const timeoutMs = options.timeoutMs ?? 12000;

  if ('permissions' in navigator && typeof navigator.permissions.query === 'function') {
    try {
      const status = await navigator.permissions.query({ name: 'geolocation' });
      if (status.state === 'denied') throw new Error('location_denied');
    } catch (err) {
      if (err instanceof Error && err.message === 'location_denied') throw err;
    }
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let best: GeoPoint | null = null;
    let fixCount = 0;
    const startedAt = Date.now();
    let watchId: number | null = null;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      if (timerId !== null) clearTimeout(timerId);
    };

    const finish = (point: GeoPoint) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(point);
    };

    const failWithFallback = (code?: number) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (best) {
        resolve(best);
        return;
      }
      if (code === 1) {
        reject(new Error('location_denied'));
        return;
      }
      fallbackCoarsePosition().then(resolve).catch(reject);
    };

    timerId = setTimeout(() => {
      failWithFallback(3);
    }, timeoutMs);

    watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const pt = toPoint(coords);
        if (!pt) return;
        fixCount += 1;
        if (!best || pt.accuracy < best.accuracy) best = pt;

        const elapsed = Date.now() - startedAt;
        if (best.accuracy <= targetAccuracyM || (best.accuracy <= 100 && (elapsed >= 2200 || fixCount >= 3))) {
          finish(best);
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          if (settled) return;
          settled = true;
          cleanup();
          reject(new Error('location_denied'));
          return;
        }
        failWithFallback(err.code);
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 5000 },
    );
  });
}
