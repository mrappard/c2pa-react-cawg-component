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
  /** Whether the file proves who the person is. Only with a `valid` permission, and if the app looked. */
  person?: PersonCheck;
}

/** What checking the proof of the person's name found, by the outcomes of the CAWG ZCAP Delegation Profile. */
export interface PersonCheck {
  /**
   * `confirmed`: by the issuer of a card or certificate in the file. `provisional`: the same, but a recent revocation may not
   * show yet. `asserted`: only the service that handles the permission states the name. `undetermined`: there is a proof, and it
   * couldn't be confirmed. `not_named`: the person isn't named.
   */
  outcome: 'confirmed' | 'provisional' | 'asserted' | 'undetermined' | 'not_named';
  /** Who confirms the name. */
  by?: string;
  checks: DelegationCheck['checks'];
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

export const PERSON_LABELS: Record<PersonCheck['outcome'], string> = {
  confirmed: 'Name confirmed',
  provisional: 'Name provisionally confirmed',
  asserted: 'Name stated by the service only',
  undetermined: 'Name not confirmed',
  not_named: 'Not named',
};

/** How sure the name of the person is, to show wherever the name is. Undefined if no agent signed, or nobody looked. */
export function nameStatus(identity: unknown): string | undefined {
  const person = getDelegation(identity)?.check?.person;
  return person && person.outcome !== 'not_named' ? PERSON_LABELS[person.outcome] : undefined;
}

/** False if an agent signed for somebody whose name was looked into and isn't proven. */
export function nameIsProven(identity: unknown): boolean {
  const person = getDelegation(identity)?.check?.person;
  return !person || person.outcome === 'confirmed' || person.outcome === 'provisional';
}

/** What to call a document check that nothing in the file proves, in place of "ID verified". */
export const unprovenLabel = (identity: unknown, type: string) =>
  type === 'cawg.document_verification' && !nameIsProven(identity) ? 'Stated identity' : undefined;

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
  const name = nameStatus(identity);
  const notes = [
    delegation.agentType,
    status === 'invalid' ? 'permission not valid' : status === 'unconfirmed' && 'permission not confirmed',
    name && name.charAt(0).toLowerCase() + name.slice(1),
  ].filter(Boolean);
  return `, through ${delegation.agent}${notes.length ? ` (${notes.join(', ')})` : ''}`;
}
