import { useId, useMemo } from 'react';
import type { VerificationOutcome } from 'c2pa-react-component-types';
import type { TrustRegistryEntry } from '../Cawg/helper/getSignerPayload';
import { useTrustRegistryQuery } from '../Cawg/helper/trqp';
import { getDisplayedFields, type DisplayedField } from './getDisplayedFields';
import './verifier.css';

function TextBox({ label, value }: DisplayedField) {
  const id = useId();
  // Long values wrap, so leave room for them as well as for their own line breaks.
  const rows = Math.min(8, value.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 48)), 0));
  return (
    <div className="cawg-field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} readOnly rows={rows} value={value} />
    </div>
  );
}

/** One registry's answer. Uses the same query function as the trust badges. */
function TrustRegistryBox({ entry }: { entry: TrustRegistryEntry }) {
  const { status, result } = useTrustRegistryQuery(
    entry.entity_id,
    entry.action,
    entry.resource,
    entry.authority_id,
    entry.trqp_authorization_uri,
  );
  if (!entry.entity_id || (status === 'done' && result?.hide)) return null;
  const answer =
    status === 'error'
      ? 'Unable to reach trust registry'
      : status !== 'done'
        ? 'Checking trust registry…'
        : result?.authorized
          ? 'Identity Verified by Trust Registry'
          : 'Identity Unable to be Verified by Trust Registry';
  const lines = [
    entry.authority_id && `Authority: ${entry.authority_id}`,
    `Entity: ${entry.entity_id}`,
    entry.action && `Action: ${entry.action}`,
    entry.resource && `Resource: ${entry.resource}`,
    answer,
  ];
  return <TextBox label="Trust registry" value={lines.filter(Boolean).join('\n')} />;
}

export interface DisplayedFieldsProps {
  outcome: VerificationOutcome;
  className?: string;
}

/** Everything the C2PA and CAWG components display for an outcome, as read-only text boxes. */
export function DisplayedFields({ outcome, className }: DisplayedFieldsProps) {
  const groups = useMemo(() => getDisplayedFields(outcome), [outcome]);
  return (
    <div className={className}>
      {groups.map(group => (
        <section key={group.id} className="cawg-field-group">
          <h3>{group.title}</h3>
          {group.c2pa.length > 0 && (
            <fieldset>
              <legend>Content Credentials</legend>
              {group.c2pa.map((field, i) => <TextBox key={i} {...field} />)}
            </fieldset>
          )}
          {(group.cawg.length > 0 || group.trustRegistries.length > 0) && (
            <fieldset>
              <legend>CAWG</legend>
              {group.cawg.map((field, i) => <TextBox key={i} {...field} />)}
              {group.trustRegistries.map((entry, i) => <TrustRegistryBox key={i} entry={entry} />)}
            </fieldset>
          )}
        </section>
      ))}
    </div>
  );
}
