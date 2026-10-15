import posthog from 'posthog-js';
import * as Sentry from '@sentry/react';

const metaEnv = (import.meta as any).env || {};
const posthogKey = metaEnv.VITE_POSTHOG_KEY || 'phc_rwYd68zVNWVKNDHjCoX3PNAmEcUV8kmaLK6DB8oeqSCU';
const posthogHost = metaEnv.VITE_POSTHOG_HOST || 'https://us.i.posthog.com';
const sentryDsn = metaEnv.VITE_SENTRY_DSN || 'https://8765f3f6e30bbbdb02471b3f0eb01931@o4512151427350528.ingest.us.sentry.io/4512249613451264';

// Initialize PostHog
if (posthogKey) {
  posthog.init(posthogKey, {
    api_host: posthogHost,
    autocapture: false,
    capture_pageview: true,
    capture_pageleave: true,
    persistence: 'localStorage',
  });
}

// Initialize Sentry
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    integrations: [],
    tracesSampleRate: 1.0,
  });
}

export function trackEvent(eventName: string, properties?: Record<string, any>) {
  try {
    posthog.capture(eventName, properties);
  } catch (e) {
    console.error('[Telemetry] Error capturing event:', e);
  }
}

export { posthog, Sentry };
