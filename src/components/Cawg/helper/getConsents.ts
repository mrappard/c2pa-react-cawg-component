type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const objects = (v: unknown): Obj[] => (Array.isArray(v) ? v : [v]).filter(isObj);
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : undefined);

/** What checking a consent found. Made by the app's verifier, never read from the file. */
export interface ConsentCheck {
  /**
   * `valid`: everything was confirmed. `unconfirmed`: nothing is wrong, but not everything could be confirmed.
   * `withdrawn`: its registry says so. `invalid`: it doesn't hold for this file.
   */
  status: 'valid' | 'unconfirmed' | 'withdrawn' | 'invalid';
  /** Who signed, if someone trusted says so. */
  signer?: string | null;
  /** The name an unconfirmed certificate gives. */
  claimedSigner?: string | null;
  vouchedBy?: string | null;
  checks: { outcome: 'ok' | 'warning' | 'bad' | 'withdrawn'; text: string }[];
}

// Keyed by the credential object itself: a field in it could be forged by whoever made the file.
const checks = new WeakMap<object, ConsentCheck>();

/** Gives the result of checking a credential in a `cawg.consent` assertion, for the cards and text boxes to show. */
export function setConsentCheck(credential: object, check: ConsentCheck): void {
  checks.set(credential, check);
}

export const CONSENT_STATUS_LABELS: Record<ConsentCheck['status'], string> = {
  valid: 'Valid consent',
  unconfirmed: 'Not fully confirmed',
  withdrawn: 'Consent withdrawn',
  invalid: 'Not valid',
};

/** One person's consent in a `cawg.consent` assertion, as the file states it, and what checking it found. */
export interface CawgConsent {
  /** What was consented to, in the words the person was shown. */
  statement?: string;
  /** The person's name: confirmed only if `check.signer` is set. */
  name?: string;
  /** How the person showed who they are, if the credential says. */
  signedWith?: string;
  subject?: string;
  requestedBy?: string;
  terms: { label: string; value: string }[];
  signedOn?: string;
  validUntil?: string;
  /** The public record that says whether the consent still stands. */
  record?: string;
  /** Missing if the consent was not checked. */
  check?: ConsentCheck;
}

const SIGNED_WITH: Record<string, string> = { x509: 'CAWG certificate', credential: 'Identity card' };

/** `aiTraining` → `AI training`, `permittedUses` → `Permitted uses`. */
function termLabel(key: string): string {
  const words = key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return (words.charAt(0).toUpperCase() + words.slice(1)).replace(/^Ai\b/, 'AI');
}

const termValue = (value: unknown) =>
  Array.isArray(value) ? value.map(String).join(', ') : isObj(value) ? JSON.stringify(value) : String(value);

function assertionsLabelled(assertions: Obj | null | undefined, label: string): Obj[] {
  return Object.entries(assertions ?? {})
    .filter(([key]) => key === label || (key.startsWith(`${label}__`) && /^\d+$/.test(key.slice(label.length + 2))))
    .flatMap(([, data]) => objects(data));
}

function toConsent(credential: Obj): CawgConsent {
  const subject = objects(credential.credentialSubject)[0] ?? {};
  const check = checks.get(credential);
  const consent = isObj(subject.consent) ? subject.consent : {};
  const proofs = objects(credential.proof);
  // The person who consents signs last; whoever asked signs first.
  const last = proofs[proofs.length - 1];
  const signer = isObj(last?.signerIdentity) ? last.signerIdentity : undefined;
  const card = isObj(signer?.credential) ? objects(signer.credential.credentialSubject)[0] : undefined;
  const issuer = isObj(credential.issuer) ? str(credential.issuer.id) : str(credential.issuer);
  const subjectId = str(subject.id);
  const type = str(signer?.type);
  return {
    statement: str(consent.statement),
    name:
      str(check?.signer) ??
      str(check?.claimedSigner) ??
      ([str(card?.given_name), str(card?.family_name)].filter(Boolean).join(' ') || undefined),
    signedWith: type && (SIGNED_WITH[type] ?? type),
    subject: subjectId,
    // Someone who licenses their own work is both.
    requestedBy: issuer === subjectId ? undefined : issuer,
    terms: Object.entries(consent)
      .filter(([key]) => key !== 'statement' && key !== 'contract')
      .map(([key, value]) => ({ label: termLabel(key), value: termValue(value) })),
    signedOn: str(last?.created),
    validUntil: str(credential.validUntil),
    record: isObj(subject.consentRecord) ? str(subject.consentRecord.id) : undefined,
    check,
  };
}

/** The consents in a manifest's `cawg.consent` assertions. */
export function getConsents(assertions: Obj | null | undefined): CawgConsent[] {
  return assertionsLabelled(assertions, 'cawg.consent')
    .flatMap(data => objects(data.credentials))
    .map(toConsent);
}

/** The registry entries in a manifest's `cawg.registry` assertions. The draft allows only `https` URLs. */
export function getRegistryLinks(assertions: Obj | null | undefined): string[] {
  const urls = assertionsLabelled(assertions, 'cawg.registry')
    .flatMap(data => objects(data.registries))
    .map(entry => str(entry.url))
    .filter((url): url is string => url !== undefined && /^https:\/\/[a-z0-9]/i.test(url));
  return [...new Set(urls)];
}
