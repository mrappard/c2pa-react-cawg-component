import { Manifest } from 'c2pa-react-component-types';
import { shortenDid } from '../helper/getCawgCredentials';
import { CONSENT_STATUS_LABELS, getConsents, getRegistryLinks, type ConsentCheck } from '../helper/getConsents';

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

const STATUS_CLASSES: Record<ConsentCheck['status'], string> = {
  valid: 'cawg-trust-badge cawg-trust-verified',
  unconfirmed: 'cawg-trust-badge cawg-trust-pending',
  withdrawn: 'cawg-trust-badge cawg-trust-unverified',
  invalid: 'cawg-trust-badge cawg-trust-unverified',
};
const MARKS = { ok: '✓', warning: '?', bad: '✗', withdrawn: '✗' };

const isHttps = (url: string) => url.startsWith('https://');

/** The `cawg.consent` and `cawg.registry` sections of a CAWG card. Renders nothing without them. */
export function ConsentAndRegistries({ manifest }: { manifest: Manifest }) {
  const consents = getConsents(manifest.assertions);
  const registries = getRegistryLinks(manifest.assertions);

  return (
    <>
      {consents.length > 0 && (
        <>
          <div className="cawg-divider" />
          <div className="cawg-section-title">Consent</div>
          <div className="cawg-identity-list">
            {consents.map((consent, i) => (
              <div key={i} className="cawg-identity-item">
                <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                  <div className="cawg-identity-name">{consent.statement ?? 'Consent'}</div>
                  {(consent.name || consent.subject) && (
                    <div className="cawg-identity-provider">
                      {consent.name ?? shortenDid(consent.subject!)}
                      {consent.name && !consent.check?.signer && ' (name not confirmed)'}
                    </div>
                  )}
                  {consent.terms.map(({ label, value }) => (
                    <div key={label} className="cawg-identity-meta">{label}: {value}</div>
                  ))}
                  {consent.signedOn && (
                    <div className="cawg-identity-meta">
                      Signed {formatDate(consent.signedOn)}{consent.signedWith && ` · ${consent.signedWith}`}
                    </div>
                  )}
                  {consent.validUntil && <div className="cawg-identity-meta">Valid until {formatDate(consent.validUntil)}</div>}
                  {consent.record && isHttps(consent.record) && (
                    <a href={consent.record} target="_blank" rel="noopener noreferrer" className="cawg-identity-link">
                      {consent.record}
                    </a>
                  )}
                  {consent.check && (
                    <>
                      <span className={STATUS_CLASSES[consent.check.status]}>{CONSENT_STATUS_LABELS[consent.check.status]}</span>
                      {consent.check.checks.map(({ outcome, text }, n) => (
                        <div key={n} className="cawg-identity-meta">{MARKS[outcome]} {text}</div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
          {consents.some(consent => !consent.check) && (
            <div className="cawg-identity-meta">
              {consents.some(consent => consent.check) ? 'Where no result is shown, the' : 'The'} consent is as stated in the file. Its
              signatures, and whether it was withdrawn, were not checked.
            </div>
          )}
        </>
      )}

      {registries.length > 0 && (
        <>
          <div className="cawg-divider" />
          <div className="cawg-section-title">Registry Entries</div>
          <div className="cawg-identity-list">
            {registries.map(url => (
              <div key={url} className="cawg-identity-item">
                <a href={url} target="_blank" rel="noopener noreferrer" className="cawg-identity-link" style={{ overflowWrap: 'anywhere' }}>
                  {url}
                </a>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
