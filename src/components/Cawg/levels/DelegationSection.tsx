import { DELEGATION_STATUS_LABELS, getDelegation, nameIsProven, PERSON_LABELS, type DelegationCheck, type PersonCheck } from '../helper/getDelegation';

const STATUS_CLASSES: Record<DelegationCheck['status'], string> = {
  valid: 'cawg-trust-badge cawg-trust-verified',
  unconfirmed: 'cawg-trust-badge cawg-trust-pending',
  invalid: 'cawg-trust-badge cawg-trust-unverified',
};
const PERSON_CLASSES: Record<PersonCheck['outcome'], string> = {
  confirmed: 'cawg-trust-badge cawg-trust-verified',
  provisional: 'cawg-trust-badge cawg-trust-pending',
  asserted: 'cawg-trust-badge cawg-trust-pending',
  undetermined: 'cawg-trust-badge cawg-trust-pending',
  not_named: 'cawg-trust-badge cawg-trust-pending',
};
const MARKS = { ok: '✓', warning: '?', bad: '✗' };

/** Says that an agent signed, and whether it was allowed to. Renders nothing if the person signed. */
export function DelegationSection({ identity }: { identity: unknown }) {
  const delegation = getDelegation(identity);
  if (!delegation) return null;
  const { agent, agentType, agentId, check } = delegation;
  return (
    <>
      <div className="cawg-divider" />
      <div className="cawg-section-title">Signed by an agent</div>
      <div className="cawg-identity-list">
        <div className="cawg-identity-item">
          <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
            <div className="cawg-identity-name">{agent}{agentType && ` (${agentType})`}</div>
            {agentId && <div className="cawg-identity-meta">{agentId}</div>}
            <span className={STATUS_CLASSES[check?.status ?? 'unconfirmed']}>{DELEGATION_STATUS_LABELS[check?.status ?? 'unconfirmed']}</span>
            {check ? (
              check.checks.map(({ outcome, text }, i) => (
                <div key={i} className="cawg-identity-meta">{MARKS[outcome]} {text}</div>
              ))
            ) : (
              <div className="cawg-identity-meta">This is what the file says. The permission was not checked.</div>
            )}
          </div>
        </div>
      </div>
      <div className="cawg-identity-meta">Nobody checked that the agent is what its name says.</div>
      {check?.person && (
        <>
          <div className="cawg-divider" />
          <div className="cawg-section-title">Who it signed for</div>
          <div style={{ overflowWrap: 'anywhere' }}>
            <span className={PERSON_CLASSES[check.person.outcome]}>{PERSON_LABELS[check.person.outcome]}</span>
            {check.person.by && nameIsProven(identity) && <div className="cawg-identity-meta">By {check.person.by}</div>}
            {check.person.checks.map(({ outcome, text }, i) => (
              <div key={i} className="cawg-identity-meta">{MARKS[outcome]} {text}</div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
