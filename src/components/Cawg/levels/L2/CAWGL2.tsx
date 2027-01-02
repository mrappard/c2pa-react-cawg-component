import { CAWG_Header } from "../../CAWG_Header";
import { Manifest } from 'c2pa-react-component-types';
import "../styles/cawg.css";
import { ConsentAndRegistries } from "../ConsentAndRegistries";
import { DelegationSection } from "../DelegationSection";
import { nameStatus, unprovenLabel } from "../../helper/getDelegation";
import { getCreatorName } from "../../helper/getCreatorName";
import { getSignerPayload } from "../../helper/getSignerPayload";
import { ROLE_LABELS, IDENTITY_TYPE_LABELS, TRAINING_LABELS, USE_LABELS } from "../../helper/labels";
import { TrustRegistryRow, TrustRegistrySummaryBadge } from "../../helper/TrustBadge";

const USE_CLASSES: Record<string, string> = {
  'allowed': 'cawg-use-badge cawg-use-allowed',
  'notAllowed': 'cawg-use-badge cawg-use-not-allowed',
  'constrained': 'cawg-use-badge cawg-use-constrained',
};

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  } catch {
    return iso;
  }
}

function formatCreator(value: unknown): string {
  if (Array.isArray(value)) return value.filter(v => typeof v === 'string').join(', ');
  if (typeof value === 'string') return value;
  return '';
}

export interface CAWGL2Props {
  manifest: Manifest;
  moreInfo?: () => void;
  className?: string;
}

export default function CAWGL2({ className, manifest, moreInfo }: CAWGL2Props) {
  const title = manifest.title;
  const claimGenerator = manifest.claimGenerator ?? manifest.claimGeneratorInfo?.[0]?.name ?? 'Unknown';
  const initials = claimGenerator.split(' ').filter(Boolean).map((n: string) => n[0].toUpperCase()).join('') || '?';

  const creatorName = getCreatorName(manifest);
  

  const identityAssertion = manifest.assertions?.['cawg.identity'];
  const signerPayload = getSignerPayload(identityAssertion);
  const roles: string[] = signerPayload?.role ?? [];
  const verifiedIdentities: Record<string, unknown>[] = identityAssertion?.verifiedIdentities ?? [];
  const trustRegistries = signerPayload?.trust_registry ?? [];

  const trainingAssertion = manifest.assertions?.['cawg.training-mining'];
  const trainingEntries: Record<string, { use: string; constraint_info?: string }> = trainingAssertion?.entries ?? {};

  const cawgMetadata = manifest.assertions?.['cawg.metadata'] as Record<string, unknown> | undefined;
  const creator = formatCreator(cawgMetadata?.['dc:creator']);
  const createDate = cawgMetadata?.['xmp:CreateDate'] as string | undefined;

  return (
    <div className={`cawg-card ${className ?? ''}`}>
      <CAWG_Header />
      <div className="cawg-container">
        {manifest.thumbnail ? (
          <img src={manifest.thumbnail} alt="Thumbnail" className="cawg-thumbnail" />
        ) : (
          <div className="cawg-square">
            <span className="cawg-logo-text">{initials}</span>
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span className="cawg-media-title">{title}</span>
           <span className="cawg-creators-name">{creatorName}</span>
        </div>
      </div>

      {roles.length > 0 && (
        <div className="cawg-roles">
          {roles.map(role => (
            <span key={role} className="cawg-role-badge">{ROLE_LABELS[role] ?? role}</span>
          ))}
        </div>
      )}

      <DelegationSection identity={identityAssertion} />

      {verifiedIdentities.length > 0 && (
        <>
          <div className="cawg-divider" />
          <div className="cawg-section-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span>Identity</span>
            {trustRegistries.length > 0 && (
              <TrustRegistrySummaryBadge entries={trustRegistries} variant="compact" />
            )}
          </div>
          <div className="cawg-identity-list">
            {verifiedIdentities.map((identity, i) => {
              const type = identity.type as string;
              const name = (identity.name ?? identity.username) as string | undefined;
              const provider = identity.provider as { name: string } | undefined;
              return (
                <div key={i} className="cawg-identity-item">
                  <div style={{ flex: 1 }}>
                    <div className="cawg-identity-type-label">{unprovenLabel(identityAssertion, type) ?? IDENTITY_TYPE_LABELS[type] ?? type}</div>
                    {name && <div className="cawg-identity-name">{name}</div>}
                    {name && nameStatus(identityAssertion) && <div className="cawg-identity-meta">{nameStatus(identityAssertion)}</div>}
                    {provider?.name && <div className="cawg-identity-provider">{provider.name}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {trustRegistries.length > 0 && (
        <>
          <div className="cawg-divider" />
          <div className="cawg-section-title">Trust Registries</div>
          <div className="cawg-identity-list">
            {trustRegistries.map((registry, i) => (
              <TrustRegistryRow key={i} entry={registry} variant="compact" />
            ))}
          </div>
        </>
      )}

      <ConsentAndRegistries manifest={manifest} />

      {Object.keys(trainingEntries).length > 0 && (
        <>
          <div className="cawg-divider" />
          <div className="cawg-section-title">Training & Data Mining</div>
          <div className="cawg-training-list">
            {Object.entries(trainingEntries).map(([key, entry]) => (
              <div key={key} className="cawg-training-item">
                <span className="cawg-training-label">{TRAINING_LABELS[key] ?? key}</span>
                <span className={USE_CLASSES[entry.use] ?? 'cawg-use-badge'}>
                  {USE_LABELS[entry.use] ?? entry.use}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {(creator || createDate) && (
        <>
          <div className="cawg-divider" />
          <div className="cawg-section-title">Creator</div>
          {creator && (
            <div className="cawg-key-value">
              <div className="cawg-key-value-label">Name</div>
              <div className="cawg-key-value-value">{creator}</div>
            </div>
          )}
          {createDate && (
            <div className="cawg-key-value">
              <div className="cawg-key-value-label">Date Created</div>
              <div className="cawg-key-value-value">{formatDate(createDate)}</div>
            </div>
          )}
        </>
      )}

      {moreInfo && (
        <div style={{ marginTop: 16 }}>
          <button onClick={moreInfo} className="cawg-button">More Info</button>
        </div>
      )}
    </div>
  );
}
