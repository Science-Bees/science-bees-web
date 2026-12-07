import { useEffect, useRef, useState } from 'react';

const TURNSTILE_SCRIPT_URL =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let turnstileScriptPromise;

function loadTurnstileScript() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (turnstileScriptPromise) return turnstileScriptPromise;

  turnstileScriptPromise = new Promise((resolve, reject) => {
    let script = document.querySelector('script[data-turnstile-api]');
    if (!script) {
      script = document.createElement('script');
      script.src = TURNSTILE_SCRIPT_URL;
      script.async = true;
      script.defer = true;
      script.referrerPolicy = 'strict-origin-when-cross-origin';
      script.dataset.turnstileApi = 'true';
    }

    const handleLoad = () => {
      if (window.turnstile) {
        resolve(window.turnstile);
      } else {
        turnstileScriptPromise = undefined;
        reject(new Error('Cloudflare Turnstile did not initialize.'));
      }
    };
    const handleError = () => {
      script.remove();
      turnstileScriptPromise = undefined;
      reject(new Error('Cloudflare Turnstile could not be loaded.'));
    };

    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });
    if (!script.isConnected) document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

export default function TurnstileWidget({ onVerify, resetKey = 0 }) {
  const siteKey = (import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onVerifyRef = useRef(onVerify);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    onVerifyRef.current = onVerify;
  }, [onVerify]);

  useEffect(() => {
    if (!siteKey) {
      onVerifyRef.current?.('');
      return undefined;
    }

    let disposed = false;
    loadTurnstileScript()
      .then((turnstile) => {
        if (disposed || !containerRef.current) return;
        const widgetId = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          size: 'invisible',
          appearance: 'interaction-only',
          callback: (token) => onVerifyRef.current?.(token),
          'expired-callback': () => {
            onVerifyRef.current?.('');
            if (widgetIdRef.current) {
              window.turnstile?.reset(widgetIdRef.current);
            }
          },
          'error-callback': () => onVerifyRef.current?.(''),
        });
        widgetIdRef.current = widgetId;
      })
      .catch(() => {
        if (disposed) return;
        setLoadError(true);
        onVerifyRef.current?.('');
      });

    return () => {
      disposed = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [siteKey]);

  useEffect(() => {
    if (widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
    }
  }, [resetKey]);

  if (!siteKey) return null;

  return (
    <>
      <div ref={containerRef} />
      {loadError && (
        <p className="portal-form-error" role="status">
          Bot verification could not load. Check your connection and refresh the page.
        </p>
      )}
    </>
  );
}
