import { useEffect, useRef } from 'react';

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;
const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

// CAPTCHA opsional: tidak tampil bila VITE_TURNSTILE_SITE_KEY kosong.
export default function Turnstile({ onToken }: { onToken: (token: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!SITE_KEY) return undefined;
    let cancelled = false;
    let widgetId: string | undefined;

    const render = () => {
      const api = window.turnstile;
      if (cancelled || !api || !ref.current) return;
      widgetId = api.render(ref.current, {
        sitekey: SITE_KEY,
        callback: onToken,
        'expired-callback': () => {
          onToken('');
        },
        'error-callback': () => {
          onToken('');
        },
      });
    };

    if (window.turnstile) {
      render();
    } else {
      let script = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
      if (!script) {
        script = document.createElement('script');
        script.src = SRC;
        script.async = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', render, { once: true });
    }

    return () => {
      cancelled = true;
      if (widgetId !== undefined) window.turnstile?.remove(widgetId);
    };
  }, [onToken]);

  return SITE_KEY ? <div ref={ref} /> : null;
}
