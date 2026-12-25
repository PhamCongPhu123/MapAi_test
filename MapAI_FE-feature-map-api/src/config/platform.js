import { Capacitor } from '@capacitor/core';

export const isNative = Capacitor.isNativePlatform();
export const hasCloudApi = !(isNative || import.meta.env.VITE_BUILD_TARGET === 'mobile')
  || Boolean(import.meta.env.VITE_API_BASE_URL?.trim());
// Google Identity Services is a browser SDK, not a native WebView sign-in flow.
export const supportsGoogleWebLogin = !isNative && import.meta.env.VITE_BUILD_TARGET !== 'mobile';
export const googleWebClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || '';
export const canUseGoogleWebLogin = supportsGoogleWebLogin && Boolean(googleWebClientId);
