import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Manifest } from 'c2pa-react-component-types';
import CAWGL2 from '../levels/L2/CAWGL2';
import CAWGL3 from '../levels/L3/CAWGL3';
import { getConsents, getRegistryLinks, setConsentCheck } from './getConsents';

const assertions = {
  'cawg.consent': {
    credentials: [
      {
        issuer: 'did:key:zSender',
        credentialSubject: {
          id: 'https://registry.example/p/1',
          consent: { statement: 'I consent to be in this media.', contract: 'urn:x', aiTraining: 'notAllowed', permittedUses: ['a', 'b'] },
          consentRecord: { id: 'https://registry.example/m/1' },
        },
        proof: [
          { created: '2026-12-01T10:00:00Z' },
          {
            created: '2026-12-02T10:00:00Z',
            signerIdentity: { type: 'credential', credential: { credentialSubject: { given_name: 'Robin', family_name: 'Receiver' } } },
          },
        ],
      },
    ],
  },
  'cawg.registry': { registries: [{ url: 'https://films.example/f/1' }, { url: 'javascript:alert(1)' }, { url: 'https://films.example/f/1' }] },
};

describe('getConsents', () => {
  it('reads who consented to what', () => {
    expect(getConsents(assertions)).toEqual([
      {
        statement: 'I consent to be in this media.',
        name: 'Robin Receiver',
        signedWith: 'Identity card',
        subject: 'https://registry.example/p/1',
        requestedBy: 'did:key:zSender',
        terms: [
          { label: 'AI training', value: 'notAllowed' },
          { label: 'Permitted uses', value: 'a, b' },
        ],
        signedOn: '2026-12-02T10:00:00Z',
        validUntil: undefined,
        record: 'https://registry.example/m/1',
        check: undefined,
      },
    ]);
  });

  it('copes with missing and malformed assertions', () => {
    expect(getConsents(undefined)).toEqual([]);
    expect(getConsents({ 'cawg.consent': { credentials: [null, 'x', {}] } })).toHaveLength(1);
    expect(getRegistryLinks({ 'cawg.registry': { registries: 'x' } })).toEqual([]);
  });

  it('keeps only https registry links, once each', () => {
    expect(getRegistryLinks(assertions)).toEqual(['https://films.example/f/1']);
  });
});

describe.each([['L2', CAWGL2], ['L3', CAWGL3]])('%s', (_, Level) => {
  it('shows consents and registry entries, and that they were not checked', () => {
    render(<Level manifest={{ title: 'x', claimGeneratorInfo: [], assertions } as unknown as Manifest} />);
    expect(screen.getByText('I consent to be in this media.')).toBeTruthy();
    expect(screen.getByText('Robin Receiver (name not confirmed)')).toBeTruthy();
    expect(screen.getByText(/were not checked/)).toBeTruthy();
    expect(screen.getByText('https://films.example/f/1').getAttribute('href')).toBe('https://films.example/f/1');
  });
});

describe('a consent that was checked', () => {
  const credential = { credentialSubject: { id: 'https://registry.example/p/2', consent: { statement: 'Yes.' } }, check: { status: 'valid', checks: [] } };
  const manifest = { title: 'x', claimGeneratorInfo: [], assertions: { 'cawg.consent': { credentials: [credential] } } } as unknown as Manifest;

  it('takes no result from the file itself', () => {
    expect(getConsents(manifest.assertions)[0].check).toBeUndefined();
  });

  it('shows the result, the reasons and the confirmed name', () => {
    setConsentCheck(credential, { status: 'withdrawn', signer: 'Dana', checks: [{ outcome: 'withdrawn', text: 'It was withdrawn on Monday' }] });
    render(<CAWGL2 manifest={manifest} />);
    expect(screen.getByText('Consent withdrawn')).toBeTruthy();
    expect(screen.getByText(/It was withdrawn on Monday/)).toBeTruthy();
    expect(screen.getByText('Dana')).toBeTruthy();
    expect(screen.queryByText(/not checked/)).toBeNull();
  });
});
