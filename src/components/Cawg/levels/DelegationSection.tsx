import { DELEGATION_STATUS_LABELS, getDelegation, type DelegationCheck } from '../helper/getDelegation';

const STATUS_CLASSES: Record<DelegationCheck['status'], string> = {
  valid: 'cawg-trust-badge cawg-trust-verified',
  unconfirmed: 'cawg-trust-badge cawg-trust-pending',
  invalid: 'cawg-trust-badge cawg-trust-unverified',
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
    </>
  );
}
