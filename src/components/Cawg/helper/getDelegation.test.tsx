import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Manifest, ManifestEntry, VerificationOutcome } from 'c2pa-react-component-types';
import { CAWGL1 } from '../levels/L1/CAWGL1';
import CAWGL2 from '../levels/L2/CAWGL2';
import CAWGL3 from '../levels/L3/CAWGL3';
import { getDisplayedFields } from '../../Verifier/getDisplayedFields';
import { describeCawg } from './describeCawg';
import { getCreatorName } from './getCreatorName';
import { getDelegation, setDelegationCheck, type DelegationCheck } from './getDelegation';

const identity = (delegateName: unknown = 'Example Editing Agent') => ({
  verifiedIdentities: [{ type: 'cawg.document_verification', name: 'Alice Example' }],
  c2paAsset: { sig_type: 'cawg.identity_claims_aggregation', role: ['cawg.editor'] },
  evidence: [
    {
      type: ['CawgDelegationEvidence'],
      invocation: {
        proof: {
          capability: {
            controller: 'did:key:zAgent',
            expires: '2026-12-28T10:00:00Z',
            caveat: [{ type: 'CawgDelegatePolicy', delegateType: 'cawg.ai_agent', delegateName }],
            proof: { created: '2026-12-25T10:00:00Z' },
          },
        },
      },
    },
  ],
});
const manifest = (data: object) => ({ id: 'm', title: 'photo.jpg', assertions: { 'cawg.identity': data }, ingredients: [] }) as unknown as Manifest;
const VALID: DelegationCheck = { status: 'valid', checks: [{ outcome: 'ok', text: 'It covers this file' }] };

describe('an identity that an agent signed for', () => {
  it.each([
    [undefined, 'Alice Example, through Example Editing Agent (AI agent, permission not confirmed)'],
    [VALID, 'Alice Example, through Example Editing Agent (AI agent)'],
    [{ status: 'invalid', checks: [] } as DelegationCheck, 'Alice Example, through Example Editing Agent (AI agent, permission not valid)'],
  ])('never shows the person alone (%#)', (check, name) => {
    const data = identity();
    if (check) setDelegationCheck(data, check);
    expect(getCreatorName(manifest(data))).toBe(name);
    expect(describeCawg([manifest(data) as unknown as ManifestEntry])).toBe(`Edited by ${name.replace('Example,', 'Example (ID verified),')}.`);
    const { unmount } = render(<CAWGL1 manifest={manifest(data)} />);
    expect(screen.getByText(name)).toBeInTheDocument();
    unmount();
  });

  it.each([['L2', CAWGL2], ['L3', CAWGL3]])('shows what checking found in %s', (_, Card) => {
    const data = identity();
    setDelegationCheck(data, VALID);
    render(<Card manifest={manifest(data)} />);
    expect(screen.getByText('Signed by an agent')).toBeInTheDocument();
    expect(screen.getByText('Valid permission')).toBeInTheDocument();
    expect(screen.getByText('✓ It covers this file')).toBeInTheDocument();
  });

  it.each([
    ['confirmed', 'Alice Example, through Example Editing Agent (AI agent, name confirmed)', true],
    ['provisional', 'Alice Example, through Example Editing Agent (AI agent, name provisionally confirmed)', true],
    ['asserted', 'Alice Example, through Example Editing Agent (AI agent, name stated by the service only)', false],
    ['undetermined', 'Alice Example, through Example Editing Agent (AI agent, name not confirmed)', false],
  ] as const)('says beside the name that it is %s', (outcome, name, proven) => {
    const data = identity();
    setDelegationCheck(data, { ...VALID, person: { outcome, by: 'Example Office', checks: [{ outcome: 'ok', text: 'A reason' }] } });
    expect(getCreatorName(manifest(data))).toBe(name);
    expect(describeCawg([manifest(data) as unknown as ManifestEntry])?.includes('ID verified')).toBe(proven);
    for (const Card of [CAWGL2, CAWGL3]) {
      const { unmount } = render(<Card manifest={manifest(data)} />);
      // In the section about the agent, and under the name in the list of identities
      expect(screen.getAllByText(/^Name (provisionally |not )?confirmed$|^Name stated by the service only$/)).toHaveLength(2);
      expect(screen.getByText('✓ A reason')).toBeInTheDocument();
      expect(screen.queryByText('Stated identity') === null).toBe(proven);
      expect(screen.queryByText('ID Verified') !== null).toBe(proven);
      expect(screen.queryByText('By Example Office') !== null).toBe(proven);
      unmount();
    }
  });

  it('is in the text boxes', () => {
    const data = identity();
    const outcome = { manifests: [], manifestStore: { activeManifest: 'm', manifests: { m: manifest(data) } } } as unknown as VerificationOutcome;
    const value = () => getDisplayedFields(outcome)[0].cawg.find(({ label }) => label === 'Signed by an agent')?.value;
    expect(value()).toContain('The permission was not checked');
    setDelegationCheck(data, VALID);
    expect(value()).toMatch(/^Example Editing Agent \(AI agent\)\n.*did:key:zAgent\n.*\nResult: Valid permission\n- It covers this file$/s);
  });

  it('can’t be passed off as checked by the file', () => {
    expect(getDelegation({ ...identity(), check: VALID })?.check).toBeUndefined();
  });

  it('copes with bad names and shapes', () => {
    expect(getDelegation(identity('Agent\u202e\nX'))?.agent).toBe('AgentX');
    expect(getDelegation(identity(7))?.agent).toBe('an unnamed agent');
    expect(getDelegation({ evidence: { type: 'CawgDelegationEvidence' } })?.agent).toBe('an unnamed agent');
    expect(getDelegation({ evidence: [null, { type: 'Other' }] })).toBeUndefined();
    expect(getDelegation(undefined)).toBeUndefined();
  });

  it('is not shown for a person who signed', () => {
    const data = { ...identity(), evidence: undefined };
    render(<CAWGL2 manifest={manifest(data)} />);
    expect(screen.queryByText('Signed by an agent')).toBeNull();
    expect(getCreatorName(manifest(data))).toBe('Alice Example');
  });
});
