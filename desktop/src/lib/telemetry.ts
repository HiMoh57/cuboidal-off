import posthog from 'posthog-js';
import * as Sentry from '@sentry/react';

const metaEnv = (import.meta as any).env || {};
const posthogKey = metaEnv.VITE_POSTHOG_KEY || 'phc_rwYd68zVNWVKNDHjCoX3PNAmEcUV8kmaLK6DB8oeqSCU';
const posthogHost = metaEnv.VITE_POSTHOG_HOST || 'https://us.i.posthog.com';
const sentryDsn = metaEnv.VITE_SENTRY_DSN || 'https://8765f3f6e30bbbdb02471b3f0eb01931@o4512151427350528.ingest.us.sentry.io/4512249613451264';

// Helper to determine active view in Electron
function getInitialViewPath(): { name: string; path: string } {
  try {
    const search = window.location.search;
    const params = new URLSearchParams(search);
    const view = params.get('view') || 'dock';
    if (view === 'dashboard') {
      return { name: 'Companion Dashboard', path: '/dashboard' };
    }
    return { name: 'Obsidian Pill Dock', path: '/dock' };
  } catch {
    return { name: 'Desktop App', path: '/' };
  }
}

// Track explicit pageview with valid web URL properties for PostHog Web Analytics and DAU/WAU dashboards
export function trackPageView(pageName: string, path: string = '') {
  try {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const syntheticUrl = `https://app.cuboidal.ai${cleanPath}`;

    posthog.capture('$pageview', {
      $current_url: syntheticUrl,
      $host: 'app.cuboidal.ai',
      $pathname: cleanPath,
      title: `Cuboidal — ${pageName}`,
      page_name: pageName,
    });
  } catch (e) {
    console.error('[Telemetry] Error capturing pageview:', e);
  }
}

// Initialize PostHog
if (posthogKey) {
  posthog.init(posthogKey, {
    api_host: posthogHost,
    autocapture: false,
    capture_pageview: false, // Explicitly controlled via trackPageView to supply valid synthetic domain in Electron
    capture_pageleave: true,
    persistence: 'localStorage',
    loaded: (ph) => {
      // Register global properties attached to every single event
      ph.register({
        $host: 'app.cuboidal.ai',
        platform: 'windows',
        app_name: 'Cuboidal Desktop',
        app_version: '1.0.4',
      });

      // Fire initial $pageview as soon as PostHog client is loaded
      const initial = getInitialViewPath();
      trackPageView(initial.name, initial.path);
    },
  });
}

// Initialize Sentry
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    release: 'cuboidal-desktop@1.0.4',
    integrations: [],
    tracesSampleRate: 1.0,
  });
}

export function trackEvent(eventName: string, properties?: Record<string, any>) {
  try {
    posthog.capture(eventName, {
      $host: 'app.cuboidal.ai',
      ...properties,
    });
  } catch (e) {
    console.error('[Telemetry] Error capturing event:', e);
  }
}

export { posthog, Sentry };
