import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import type { GoogleAuthSession, OAuthConfig } from '@/types/vault';

WebBrowser.maybeCompleteAuthSession();

export const GOOGLE_DISCOVERY: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
  userInfoEndpoint: 'https://openidconnect.googleapis.com/v1/userinfo',
};

/**
 * Only requests drive.file so the app only accesses the "Family Health Records"
 * folder and files created or opened by this app — keeping user privacy tight.
 */
export const GOOGLE_DRIVE_SCOPES = [
  'openid',
  'profile',
  'email',
  'https://www.googleapis.com/auth/drive.file',
];

export function resolveClientId(config: OAuthConfig): string {
  if (Platform.OS === 'android') {
    return config.androidClientId.trim() || config.webClientId.trim();
  }
  if (Platform.OS === 'ios') {
    return config.iosClientId.trim() || config.webClientId.trim();
  }
  return config.webClientId.trim();
}

export function buildGoogleRedirectUri(): string {
  return AuthSession.makeRedirectUri({
    scheme: 'familyhealthvault',
    path: 'oauth2redirect',
  });
}

export async function fetchGoogleUserProfile(accessToken: string): Promise<{
  email: string;
  name: string;
  picture?: string;
}> {
  const response = await fetch(
    'https://openidconnect.googleapis.com/v1/userinfo',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!response.ok) {
    throw new Error(`Could not load Google account profile (${response.status}).`);
  }
  const data = (await response.json()) as {
    email?: string;
    name?: string;
    picture?: string;
  };
  return {
    email: data.email ?? 'Google User',
    name: data.name ?? data.email ?? 'Google User',
    picture: data.picture,
  };
}

export async function signInWithGoogleOAuth(
  config: OAuthConfig
): Promise<GoogleAuthSession> {
  const clientId = resolveClientId(config);
  if (!clientId) {
    throw new Error(
      'Google OAuth Client ID is not set yet. Add your Android or Web Client ID in Settings.'
    );
  }

  const redirectUri = buildGoogleRedirectUri();
  const request = new AuthSession.AuthRequest({
    clientId,
    scopes: GOOGLE_DRIVE_SCOPES,
    redirectUri,
    responseType: AuthSession.ResponseType.Code,
    usePKCE: true,
    extraParams: {
      access_type: 'offline',
      prompt: 'consent select_account',
    },
  });

  const result = await request.promptAsync(GOOGLE_DISCOVERY);
  if (result.type !== 'success') {
    if (result.type === 'cancel' || result.type === 'dismiss') {
      throw new Error('Google sign-in was cancelled.');
    }
    throw new Error(
      result.type === 'error'
        ? result.error?.message || 'Google sign-in failed.'
        : 'Google sign-in did not complete.'
    );
  }

  const code = result.params.code;
  if (!code) {
    throw new Error('Google did not return an authorization code.');
  }

  const tokenResult = await AuthSession.exchangeCodeAsync(
    {
      clientId,
      code,
      redirectUri,
      extraParams: request.codeVerifier
        ? { code_verifier: request.codeVerifier }
        : undefined,
    },
    GOOGLE_DISCOVERY
  );

  const profile = await fetchGoogleUserProfile(tokenResult.accessToken);
  const expiresInSeconds = tokenResult.expiresIn ?? 3600;

  return {
    accessToken: tokenResult.accessToken,
    refreshToken: tokenResult.refreshToken ?? undefined,
    expiresAt: Date.now() + expiresInSeconds * 1000 - 60_000,
    email: profile.email,
    name: profile.name,
    picture: profile.picture,
  };
}

export async function refreshGoogleSession(
  session: GoogleAuthSession,
  config: OAuthConfig
): Promise<GoogleAuthSession> {
  const clientId = resolveClientId(config);
  if (!clientId || !session.refreshToken) {
    throw new Error('Google session expired. Please sign in again.');
  }

  const refreshed = await AuthSession.refreshAsync(
    {
      clientId,
      refreshToken: session.refreshToken,
    },
    GOOGLE_DISCOVERY
  );

  const expiresInSeconds = refreshed.expiresIn ?? 3600;
  return {
    ...session,
    accessToken: refreshed.accessToken,
    refreshToken: refreshed.refreshToken ?? session.refreshToken,
    expiresAt: Date.now() + expiresInSeconds * 1000 - 60_000,
  };
}
