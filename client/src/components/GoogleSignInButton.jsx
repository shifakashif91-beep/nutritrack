import { useEffect, useRef } from 'react';
import { Button } from './ui/Button';

export function GoogleSignInButton({ onSuccess, onError, label = 'Continue with Google' }) {
  const containerRef = useRef(null);
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!clientId || !containerRef.current) return;

    const initGoogle = () => {
      if (!window.google?.accounts?.id || !containerRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response?.credential) {
            onSuccess(response.credential);
          } else {
            onError?.('Google sign-in did not return a credential.');
          }
        },
      });
      containerRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'filled_black',
        size: 'large',
        width: 360,
        text: 'continue_with',
        shape: 'pill',
      });
    };

    if (window.google?.accounts?.id) {
      initGoogle();
      return;
    }

    const existing = document.getElementById('google-gsi-script');
    if (existing) {
      existing.addEventListener('load', initGoogle);
      return () => existing.removeEventListener('load', initGoogle);
    }

    const script = document.createElement('script');
    script.id = 'google-gsi-script';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGoogle;
    document.head.appendChild(script);
  }, [clientId, onSuccess, onError]);

  if (!clientId) {
    return (
      <Button
        type="button"
        variant="secondary"
        className="w-full py-2.5"
        onClick={() =>
          onError?.('Google sign-in is not configured yet. Add VITE_GOOGLE_CLIENT_ID and GOOGLE_CLIENT_ID.')
        }
      >
        {label}
      </Button>
    );
  }

  return <div ref={containerRef} className="flex justify-center" />;
}
