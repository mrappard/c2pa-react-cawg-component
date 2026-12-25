type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const objects = (v: unknown): Obj[] => (Array.isArray(v) ? v : [v]).filter(isObj);
/** Text from a file, on one line, without characters that hide or reorder what's around it. */
const str = (v: unknown) => (typeof v === 'string' ? v.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim().slice(0, 120) || undefined : undefined);

/** What checking a delegation found. Made by the app's verifier, never read from the file. */
export interface DelegationCheck {
  /** `valid`: all confirmed. `unconfirmed`: nothing is wrong, but something couldn't be confirmed. `invalid`: it doesn't hold for this file. */
  status: 'valid' | 'unconfirmed' | 'invalid';
  checks: { outcome: 'ok' | 'warning' | 'bad'; text: string }[];
}

// Keyed by the assertion object itself: a field in it could be forged by whoever made the file.
const checks = new WeakMap<object, DelegationCheck>();

/** Gives the result of checking the delegation in a `cawg.identity` assertion, for the cards and text boxes to show. */
export function setDelegationCheck(identity: object, check: DelegationCheck): void {
  checks.set(identity, check);
}

export const DELEGATION_STATUS_LABELS: Record<DelegationCheck['status'], string> = {
  valid: 'Valid permission',
  unconfirmed: 'Not confirmed',
  invalid: 'Not valid',
};

const AGENT_TYPES: Record<string, string> = { 'cawg.ai_agent': 'AI agent', 'cawg.human': 'person', 'cawg.organization': 'organization' };

/** An agent that signed for the person an identity names, as the file states it, and what checking it found. */
export interface CawgDelegation {
  agent: string;
  /** "AI agent", "person" or "organization". */
  agentType?: string;
  agentId?: string;
  from?: string;
  until?: string;
  /** Missing if it was not checked. */
  check?: DelegationCheck;
}

/** The delegation in a `cawg.identity` assertion, if an agent signed (the draft "Delegated signing using ZCAP"). */
export function getDelegation(identity: unknown): CawgDelegation | undefined {
  if (!isObj(identity)) return undefined;
  const evidence = objects(identity.evidence).find(({ type }) => [type].flat().includes('CawgDelegationEvidence'));
  if (!evidence) return undefined;
  const proof = isObj(evidence.invocation) && isObj(evidence.invocation.proof) ? evidence.invocation.proof : {};
  const capability = isObj(proof.capability) ? proof.capability : {};
  const policy = objects(capability.caveat).find(({ type }) => type === 'CawgDelegatePolicy') ?? {};
  return {
    agent: str(policy.delegateName) ?? 'an unnamed agent',
    agentType: typeof policy.delegateType === 'string' ? AGENT_TYPES[policy.delegateType] : undefined,
    agentId: str(capability.controller),
    from: isObj(capability.proof) ? str(capability.proof.created) : undefined,
    until: str(capability.expires),
    check: checks.get(identity),
  };
}

/** ", through Example Editing Agent (AI agent)": what goes after the person's name. Empty if the person signed. */
export function throughAgent(identity: unknown): string {
  const delegation = getDelegation(identity);
  if (!delegation) return '';
  const status = delegation.check?.status ?? 'unconfirmed';
  const notes = [delegation.agentType, status === 'invalid' ? 'permission not valid' : status === 'unconfirmed' && 'permission not confirmed'].filter(Boolean);
  return `, through ${delegation.agent}${notes.length ? ` (${notes.join(', ')})` : ''}`;
}
