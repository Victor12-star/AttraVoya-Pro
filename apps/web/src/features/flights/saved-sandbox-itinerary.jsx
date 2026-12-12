'use client';

import { useState } from 'react';
import { z } from 'zod';

import styles from './travel-sandbox-results.module.css';

const items = z
  .array(
    z.object({
      id: z.string(),
      category: z.enum(['FLIGHT', 'ACCOMMODATION']),
      title: z.string(),
      date: z.iso.date().optional(),
      version: z.iso.datetime(),
      note: z.string(),
      amount: z.string().nullable(),
      currency: z.string().nullable(),
    }),
  )
  .max(50);

export function SavedSandboxItinerary({ request, sv }) {
  const [rows, setRows] = useState(/** @type {z.infer<typeof items>|null} */ (null));
  const [status, setStatus] = useState('idle');
  const [confirm, setConfirm] = useState('');
  /** @param {string} action
   * @param {z.infer<typeof items>[number] | null} [row]
   * @param {string} [note]
   */
  async function run(action, row = null, note = undefined) {
    if (status === 'loading') return;
    setStatus('loading');
    setConfirm('');
    try {
      const result = await request(
        row ? { action, itemId: row.id, version: row.version, note } : { action },
      );
      setRows(items.parse(result.items));
      setStatus('ready');
    } catch {
      setRows(null);
      setStatus('failed');
    }
  }
  return (
    <section className={styles.card}>
      <h2>{sv ? 'Sparade reseutkast' : 'Saved itinerary drafts'}</h2>
      <p>{sv ? 'Uppskattade priser. Inga bokningar.' : 'Saved estimates only. No reservations.'}</p>
      <button type="button" disabled={status === 'loading'} onClick={() => run('list')}>
        {sv ? 'Hämta utkast' : 'Load saved drafts'}
      </button>
      {status === 'failed' && (
        <p role="alert">
          {sv ? 'Hämta utkasten igen.' : 'Reload the drafts to check for changes.'}
        </p>
      )}
      {rows?.length === 0 && <p role="status">{sv ? 'Inga utkast.' : 'No saved drafts.'}</p>}
      {rows?.map((row) => (
        <fieldset
          key={row.id + row.version}
          disabled={status === 'loading'}
          className={styles.group}
        >
          <legend>{row.title}</legend>
          <p>
            {row.date} ·{' '}
            {row.amount
              ? [row.amount, row.currency].join(' ')
              : sv
                ? 'Pris saknas'
                : 'Price unavailable'}
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              run('note', row, String(new FormData(event.currentTarget).get('note') ?? ''));
            }}
          >
            <label>
              {sv ? 'Reseanteckning' : 'Trip note'}
              <input name="note" maxLength={250} defaultValue={row.note} />
            </label>
            <button type="submit">{sv ? 'Spara anteckning' : 'Save note'}</button>
          </form>
          {confirm === row.id ? (
            <>
              <p>{sv ? 'Ta bort detta utkast?' : 'Remove this draft from your itinerary?'}</p>
              <button type="button" onClick={() => run('remove', row)}>
                {sv ? 'Bekräfta borttagning' : 'Confirm removal'}
              </button>
              <button type="button" onClick={() => setConfirm('')}>
                {sv ? 'Avbryt' : 'Cancel'}
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirm(row.id)}>
              {sv ? 'Ta bort utkast' : 'Remove draft'}
            </button>
          )}
        </fieldset>
      ))}
    </section>
  );
}
