import { useEffect, useState } from 'react';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { googleWebClientId } from '../config/platform';
import { useI18n } from '../i18n/useI18n';
import { authApi } from '../services/authService';

export default function GoogleSignIn({ onSuccess, onError }) {
  const { t, language } = useI18n();
  const [clientId, setClientId] = useState(googleWebClientId || null);
  const [scriptFailed, setScriptFailed] = useState(false);

  useEffect(() => {
    if (googleWebClientId) return;

    const controller = new AbortController();
    authApi.googleClientId(controller.signal)
      .then(id => {
        if (!controller.signal.aborted) setClientId(id);
      })
      .catch(() => {
        if (!controller.signal.aborted) setClientId('');
      });
    return () => controller.abort();
  }, []);

  return (
    <div className="flex flex-col items-center gap-2.5 border-t border-white/10 pt-4">
      {clientId && !scriptFailed ? (
        <GoogleOAuthProvider
          key={language}
          clientId={clientId}
          locale={language}
          onScriptLoadError={() => setScriptFailed(true)}
        >
          <GoogleLogin
            onSuccess={onSuccess}
            onError={onError}
            text="signin_with"
            width="220"
          />
        </GoogleOAuthProvider>
      ) : (
        <div className="text-center" aria-live="polite">
          <button type="button" disabled className="min-h-10 rounded border border-white/10 px-4 text-sm font-bold text-slate-400">
            {t('Đăng nhập với Google')}
          </button>
          <p className="mt-2 text-xs text-slate-400">
            {t(clientId === null ? 'Đang tải đăng nhập Google…' : 'Đăng nhập Google hiện không khả dụng.')}
          </p>
        </div>
      )}
    </div>
  );
}
