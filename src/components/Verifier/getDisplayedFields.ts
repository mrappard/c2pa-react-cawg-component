import type { ManifestEntry, VerificationOutcome } from 'c2pa-react-component-types';
import { getBestUserName, type VerifiedIdentitiesObject } from '../Cawg/helper/getBestUserName';
import { CONSENT_STATUS_LABELS, getConsents, getRegistryLinks } from '../Cawg/helper/getConsents';
import { DELEGATION_STATUS_LABELS, getDelegation, nameIsProven, nameStatus, PERSON_LABELS, unprovenLabel } from '../Cawg/helper/getDelegation';
import { getSignerPayload, type TrustRegistryEntry } from '../Cawg/helper/getSignerPayload';
import { IDENTITY_TYPE_LABELS, ROLE_LABELS, SIG_TYPE_LABELS, TRAINING_LABELS, USE_LABELS } from '../Cawg/helper/labels';

export interface DisplayedField {
  label: string;
  value: string;
}

export interface DisplayedGroup {
  /** The manifest's label in the store. */
  id: string;
  title: string;
  /** What c2pa-react-component shows for this manifest. */
  c2pa: DisplayedField[];
  /** What this package's CAWG view shows for it. */
  cawg: DisplayedField[];
  /** Registries to ask; their answers arrive later, so they are not in `cawg`. */
  trustRegistries: TrustRegistryEntry[];
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' ? v : undefined);

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(formatValue).filter(Boolean).join(', ');
  if (isObj(value)) {
    return Object.entries(value)
      .filter(([key]) => !key.startsWith('@'))
      .map(([key, v]) => `${key}: ${formatValue(v)}`)
      .join('; ');
  }
  return String(value);
}

/** Collects label/value pairs, leaving out the ones with nothing to show. */
class Fields {
  readonly list: DisplayedField[] = [];
  add(label: string, value: string | null | undefined) {
    if (value) this.list.push({ label, value });
  }
}

const actionsOf = (entry: ManifestEntry): Obj[] => {
  const assertion = entry.assertions?.['c2pa.actions.v2'] ?? entry.assertions?.['c2pa.actions'];
  return isObj(assertion) && Array.isArray(assertion.actions) ? assertion.actions.filter(isObj) : [];
};

/** The same rules, in the same order, as the content label in c2pa-react-component. */
function contentLabel(actions: Obj[]): string | undefined {
  for (const action of actions) {
    const source = str(action.digitalSourceType) ?? '';
    if (source.includes('trainedAlgorithmicMedia') && !source.includes('composite') && action.action === 'c2pa.created') return 'AI-generated';
    if (source.includes('compositeWithTrainedAlgorithmicMedia')) return 'AI-edited';
    if (source.includes('compositeSynthetic')) return 'AI-composite';
  }
  const captured = actions.some(a => a.action === 'c2pa.created' && str(a.digitalSourceType)?.includes('digitalCapture'));
  return captured ? 'Captured' : undefined;
}

function c2paFields(entry: ManifestEntry): DisplayedField[] {
  const fields = new Fields();
  const actions = actionsOf(entry);
  const signature = entry.signatureInfo;
  const date = signature?.time ?? actions.map(a => str(a.when)).find(Boolean);
  fields.add('Title', entry.title);
  fields.add('Signed by', signature?.issuer ?? signature?.common_name);
  fields.add('Generator', entry.claimGeneratorInfo?.[0]?.name ?? entry.claimGenerator);
  fields.add('Date', date && formatDate(date));
  fields.add('Content label', contentLabel(actions));
  fields.add('Actions', actions.map(a => str(a.action)).filter(Boolean).join(', '));
  fields.add(
    'Assets used',
    (entry.ingredients ?? []).map(i => (i.relationship ? `${i.title ?? 'Untitled'} (${i.relationship})` : i.title ?? 'Untitled')).join('\n'),
  );
  return fields.list;
}

function identityFields(fields: Fields, identity: Obj, metadata: Obj | undefined, prefix: string) {
  const payload = getSignerPayload(identity);
  const rawIdentities = identity.verifiedIdentities;
  const identities = (Array.isArray(rawIdentities) ? rawIdentities : [rawIdentities]).filter(isObj);

  // getBestUserName sorts its input in place, so it gets a copy.
  const name = getBestUserName([...identities] as unknown as VerifiedIdentitiesObject[], metadata);
  const sure = nameStatus(identity);
  if (name !== 'Unknown') fields.add(`${prefix}Name`, sure ? `${name}\n${sure}` : name);
  const delegation = getDelegation(identity);
  if (delegation) {
    fields.add(
      `${prefix}Signed by an agent`,
      [
        delegation.agent + (delegation.agentType ? ` (${delegation.agentType})` : ''),
        delegation.agentId && `Agent’s ID: ${delegation.agentId}`,
        delegation.from && delegation.until && `Permission from ${formatDate(delegation.from)} to ${formatDate(delegation.until)}`,
        ...(delegation.check
          ? [
              `Result: ${DELEGATION_STATUS_LABELS[delegation.check.status]}`,
              ...delegation.check.checks.map(({ text }) => `- ${text}`),
              ...(delegation.check.person
                ? [
                    `The person: ${PERSON_LABELS[delegation.check.person.outcome]}${delegation.check.person.by && nameIsProven(identity) ? ` by ${delegation.check.person.by}` : ''}`,
                    ...delegation.check.person.checks.map(({ text }) => `- ${text}`),
                  ]
                : []),
            ]
          : ['The permission was not checked']),
      ]
        .filter(Boolean)
        .join('\n'),
    );
  }
  // An X.509 identity has no verified identities; the name is in its certificate.
  const certificate = isObj(identity.signature_info) ? identity.signature_info : undefined;
  fields.add(`${prefix}Certificate name`, str(certificate?.common_name));
  fields.add(`${prefix}Certificate organization`, str(certificate?.issuer));
  fields.add(`${prefix}Role`, payload?.role?.map(role => ROLE_LABELS[role] ?? role).join(', '));
  if (payload?.sig_type) fields.add(`${prefix}Credential type`, SIG_TYPE_LABELS[payload.sig_type] ?? payload.sig_type);

  const issuer = identity.issuer;
  const issuerId = isObj(issuer) ? str(issuer.id) : str(issuer);
  const issuerName = isObj(issuer) ? str(issuer.name) : undefined;
  fields.add(`${prefix}Issuer`, issuerName && issuerId ? `${issuerName} (${issuerId})` : issuerId);

  for (const verified of identities) {
    const type = str(verified.type) ?? 'Identity';
    const provider = isObj(verified.provider) ? str(verified.provider.name) : undefined;
    const verifiedAt = str(verified.verifiedAt);
    fields.add(
      `${prefix}${unprovenLabel(identity, type) ?? IDENTITY_TYPE_LABELS[type] ?? type}`,
      [
        str(verified.name) ?? str(verified.username) ?? str(verified.address),
        provider && `via ${provider}`,
        str(verified.uri),
        verifiedAt && `Verified ${formatDate(verifiedAt)}`,
      ]
        .filter(Boolean)
        .join('\n'),
    );
  }
}

function cawgFields(entry: ManifestEntry): Pick<DisplayedGroup, 'cawg' | 'trustRegistries'> {
  const fields = new Fields();
  const assertions = entry.assertions ?? {};
  const metadata = isObj(assertions['cawg.metadata']) ? assertions['cawg.metadata'] : undefined;
  const identities = Object.entries(assertions)
    .filter(([label, data]) => /^cawg\.identity(__\d+)?$/.test(label) && isObj(data))
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([, data]) => data as Obj);

  identities.forEach((identity, i) =>
    identityFields(fields, identity, metadata, identities.length > 1 ? `Identity ${i + 1}: ` : ''),
  );

  const consents = getConsents(assertions);
  consents.forEach((consent, i) =>
    fields.add(
      consents.length > 1 ? `Consent ${i + 1}` : 'Consent',
      [
        consent.statement,
        consent.name && `Name: ${consent.name}${consent.check?.signer ? '' : ' (not confirmed)'}`,
        consent.subject && `Person: ${consent.subject}`,
        consent.requestedBy && `Requested by: ${consent.requestedBy}`,
        ...consent.terms.map(({ label, value }) => `${label}: ${value}`),
        consent.signedOn && `Signed ${formatDate(consent.signedOn)}`,
        consent.signedWith && `Signed with: ${consent.signedWith}`,
        consent.validUntil && `Valid until ${formatDate(consent.validUntil)}`,
        consent.record && `Record: ${consent.record}`,
        ...(consent.check
          ? [`Result: ${CONSENT_STATUS_LABELS[consent.check.status]}`, ...consent.check.checks.map(({ text }) => `- ${text}`)]
          : ['Signatures and withdrawal not checked']),
      ]
        .filter(Boolean)
        .join('\n'),
    ),
  );
  fields.add('Registry entries', getRegistryLinks(assertions).join('\n'));

  const training = assertions['cawg.training-mining'];
  if (isObj(training) && isObj(training.entries)) {
    for (const [key, rule] of Object.entries(training.entries)) {
      if (!isObj(rule)) continue;
      const use = str(rule.use) ?? '';
      fields.add(TRAINING_LABELS[key] ?? key, [USE_LABELS[use] ?? use, str(rule.constraint_info)].filter(Boolean).join('\n'));
    }
  }

  for (const [key, value] of Object.entries(metadata ?? {})) {
    if (!key.startsWith('@')) fields.add(key, formatValue(value));
  }

  return { cawg: fields.list, trustRegistries: identities.flatMap(i => getSignerPayload(i)?.trust_registry ?? []) };
}

/**
 * The store's manifests, with what only the outcome's `manifests` list has filled in: some verifiers
 * put the details there, and use Maps. c2pa-react-component allows for the same.
 */
function storeEntries(outcome: VerificationOutcome): [string, ManifestEntry][] {
  const toObject = (value: unknown): Record<string, unknown> => (value instanceof Map ? Object.fromEntries(value) : (value ?? {}) as Record<string, unknown>);
  return Object.entries(toObject(outcome.manifestStore?.manifests)).map(([id, value]) => {
    const entry = value as ManifestEntry;
    const listed = outcome.manifests?.find(m => m.id === id) as unknown as ManifestEntry | undefined;
    const info: unknown = entry.claimGeneratorInfo ?? listed?.claimGeneratorInfo;
    return [
      id,
      {
        ...entry,
        title: entry.title ?? listed?.title,
        claimGenerator: entry.claimGenerator ?? listed?.claimGenerator,
        claimGeneratorInfo: (info == null || Array.isArray(info) ? info : [info]) as ManifestEntry['claimGeneratorInfo'],
        signatureInfo: entry.signatureInfo ?? listed?.signatureInfo,
        assertions: toObject(entry.assertions ?? listed?.assertions),
        ingredients: entry.ingredients ?? listed?.ingredients,
      },
    ];
  });
}

/**
 * The information c2pa-react-component and this package display for an outcome, as label/value
 * pairs: one group per manifest, the active manifest first.
 */
export function getDisplayedFields(outcome: VerificationOutcome): DisplayedGroup[] {
  const store = outcome.manifestStore;
  if (!store) return [];
  const active = store.activeManifest;
  return storeEntries(outcome)
    .sort(([a], [b]) => Number(b === active) - Number(a === active))
    .map(([id, entry]) => {
      const c2pa = c2paFields(entry);
      if (id === active && store.validation_state) c2pa.unshift({ label: 'Validation', value: store.validation_state });
      const name = entry.title ?? id;
      return { id, title: id === active ? name : `Ingredient: ${name}`, c2pa, ...cawgFields(entry) };
    });
}
