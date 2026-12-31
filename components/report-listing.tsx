'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Flag } from 'lucide-react';
import { track } from '@/lib/track';
import type { ReportReason } from '@/lib/listing-reports';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const REASONS: ReportReason[] = ['wrong-location', 'donation-only', 'closed', 'duplicate', 'incorrect-hours', 'other'];
const FIELD = 'min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2 text-base text-foreground';

/** With `label` the control says what it does. Without it, it is a flag for tight rows. */
export function ReportListing({ storeId, storeName, label }: { storeId: string; storeName: string; label?: string }) {
  const t = useTranslations('reports');
  const id = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>('wrong-location');
  const [details, setDetails] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');
  const retry = useRef<{ payload: string; requestId: string } | null>(null);
  const detailsRequired = reason === 'other';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'sending') return;
    const payload = JSON.stringify({ storeId, reason, details: details.trim() });
    setStatus('sending');
    setError('');
    try {
      // Retry the same id after a timeout: the server may already have saved it.
      if (retry.current?.payload !== payload) retry.current = { payload, requestId: crypto.randomUUID() };
      const response = await fetch('/api/reports', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...JSON.parse(payload), requestId: retry.current.requestId }),
        signal: AbortSignal.timeout(45000),
      });
      const body = await response.json().catch(() => null) as { id?: string; status?: string; error?: string } | null;
      if (response.status !== 201 || body?.status !== 'pending' || !body.id) {
        setError(response.status === 429 ? t('rateLimited') : response.status === 400 ? t('checkDetails') : t('failed'));
        setStatus('error');
        return;
      }
      track('Report sent');
      setStatus('success');
    } catch {
      setError(t('failed'));
      setStatus('error');
    }
  }

  return (
    <div className="relative min-w-0 text-sm data-[open=true]:basis-full" data-report-listing data-open={open} onClick={event => event.stopPropagation()}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-form`}
        aria-label={label ? `${label}: ${storeName}` : t('buttonFor', { store: storeName })}
        title={label ? undefined : t('buttonFor', { store: storeName })}
        className={cn("press inline-flex min-h-11 items-center gap-2 rounded-lg text-muted-foreground hover:text-foreground", label ? "text-start text-sm" : "w-11 justify-center")}
        onClick={() => setOpen(value => !value)}
      >
        <Flag className="size-3.5 shrink-0" aria-hidden />
        {label && <span className="underline decoration-border underline-offset-4">{label}</span>}
      </button>
      {open && (
        <div id={`${id}-form`} className="surface mt-2 p-3 sm:p-4">
          {status === 'success' ? (
            <p role="status" className="leading-relaxed">{t('success')}</p>
          ) : (
            <form onSubmit={submit} className="space-y-3" aria-label={t('formFor', { store: storeName })}>
              <p className="text-sm leading-relaxed text-muted-foreground">{t('intro')}</p>
              <div>
                <label htmlFor={`${id}-reason`} className="mb-1 block font-medium">{t('reason')}</label>
                <select id={`${id}-reason`} value={reason} disabled={status === 'sending'} className={FIELD} onChange={event => setReason(event.target.value as ReportReason)}>
                  {REASONS.map(value => <option key={value} value={value}>{t(`reasons.${value}`)}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor={`${id}-details`} className="mb-1 block font-medium">{t(detailsRequired ? 'detailsRequired' : 'details')}</label>
                <textarea
                  id={`${id}-details`} rows={4} value={details} maxLength={1500} minLength={detailsRequired ? 10 : undefined} required={detailsRequired}
                  disabled={status === 'sending'} aria-describedby={`${id}-privacy`} className={`${FIELD} resize-y`}
                  placeholder={t('detailsHint')}
                  onChange={event => setDetails(event.target.value)}
                />
                <p id={`${id}-privacy`} className="mt-1 text-[0.8125rem] leading-relaxed text-muted-foreground">{t('privacy')}</p>
              </div>
              {status === 'error' && <p role="alert" className="text-sm leading-relaxed text-destructive">{error}</p>}
              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={status === 'sending'} className={buttonVariants()}>{t(status === 'sending' ? 'sending' : 'submit')}</button>
                <button type="button" className={buttonVariants({ variant: 'ghost' })} onClick={() => setOpen(false)}>{t('cancel')}</button>
              </div>
              <p className="sr-only" role="status">{status === 'sending' ? t('sending') : ''}</p>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
