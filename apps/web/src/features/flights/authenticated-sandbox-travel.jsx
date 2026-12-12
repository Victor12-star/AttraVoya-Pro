'use client';

import { useEffect, useRef, useState } from 'react';

import { SavedSandboxItinerary } from './saved-sandbox-itinerary.jsx';
import { SandboxTravelFlow } from './sandbox-travel-flow.jsx';

// Host supplies the current session on demand. Never put tokens in component
// state, query strings, errors or cache keys. Routes exist only in the test host.
export function AuthenticatedSandboxTravel({
  sessionScope,
  getSession,
  query,
  now,
  locale = 'en',
  stayQuery = /** @type {object | undefined} */ (undefined),
  tripId = /** @type {string | undefined} */ (undefined),
  stays = /** @type {unknown[]} */ ([]),
}) {
  if (
    typeof sessionScope !== 'string' ||
    !sessionScope ||
    typeof getSession !== 'function' ||
    !query
  ) {
    return null;
  }
  const key = JSON.stringify([sessionScope, query, tripId, stayQuery]);
  return (
    <SessionFlow
      key={key}
      scope={sessionScope}
      getSession={getSession}
      query={query}
      now={now}
      locale={locale}
      stayQuery={stayQuery}
      tripId={tripId}
      stays={stays}
    />
  );
}

function SessionFlow({ scope, getSession, query, now, locale, tripId, stays, stayQuery }) {
  const sv = locale === 'sv';
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState(null);
  const [status, setStatus] = useState('idle');
  const active = useRef(new Set());
  useEffect(() => {
    const requests = active.current;
    return () => {
      for (const request of requests) request.abort();
      requests.clear();
    };
  }, []);

  function expired() {
    for (const request of active.current) request.abort();
    setSearch(null);
    setStatus('expired');
    throw new Error('Session unavailable');
  }
  async function post(action, payload, service = 'flights') {
    const controller = new AbortController();
    active.current.add(controller);
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const canceled = new Promise((_, reject) =>
        controller.signal.addEventListener('abort', () => reject(new Error('Request canceled')), {
          once: true,
        }),
      );
      const session = await Promise.race([getSession(), canceled]);
      controller.signal.throwIfAborted();
      if (
        session?.scope !== scope ||
        typeof session.accessToken !== 'string' ||
        !session.accessToken.trim()
      ) {
        return expired();
      }
      const response = await fetch(`/api/sandbox/${service}/${action}`, {
        method: 'POST',
        credentials: 'omit',
        mode: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (response.status === 401 || response.status === 403) return expired();
      if (!response.ok) throw new Error('Review unavailable');
      const result = await response.json();
      controller.signal.throwIfAborted();
      if (result?.mode !== 'TEST' || result.bookable !== false) {
        throw new Error('Invalid sandbox result');
      }
      return result;
    } finally {
      clearTimeout(timer);
      active.current.delete(controller);
    }
  }
  async function start() {
    setStatus('loading');
    try {
      const result = await post('search', query);
      setSearch(result);
      setStatus('ready');
    } catch {
      setStatus((previous) => (previous === 'expired' ? previous : 'failed'));
    }
  }
  if (status === 'expired') {
    return (
      <p role="alert">{sv ? 'Logga in igen för att fortsätta.' : 'Sign in again to continue.'}</p>
    );
  }
  const drafts = tripId ? (
    <SavedSandboxItinerary
      key={revision}
      sv={sv}
      request={(payload) => post('itinerary/drafts', { ...payload, tripId })}
    />
  ) : null;
  if (search) {
    return (
      <>
        {drafts}
        <SandboxTravelFlow
          search={search}
          sessionScope={scope}
          now={now}
          locale={locale}
          stays={stays}
          stayQuery={stayQuery}
          saveItinerary={
            tripId
              ? async (payload) => {
                  const result = await post('itinerary', payload);
                  setRevision((value) => value + 1);
                  return result;
                }
              : undefined
          }
          requestStay={(action, payload) => post(action, payload, 'stays')}
          reviewFlight={({ reference }) => post('review', { reference, tripId })}
          validateDraft={(payload) => post('passengers/validate', payload)}
        />
      </>
    );
  }
  return (
    <>
      {drafts}
      <button type="button" disabled={status === 'loading'} onClick={start}>
        {sv ? 'Sök testflyg' : 'Search test flights'}
      </button>
      {status === 'failed' && (
        <p role="alert">{sv ? 'Sökningen misslyckades.' : 'Flight search failed.'}</p>
      )}
    </>
  );
}
