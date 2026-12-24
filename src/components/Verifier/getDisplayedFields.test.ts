import type { VerificationOutcome } from 'c2pa-react-component-types';
import example from '../../../examples/cawg-identity-example.json';
import { getDisplayedFields } from './getDisplayedFields';

const values = (fields: { label: string; value: string }[]) => Object.fromEntries(fields.map(f => [f.label, f.value]));

function outcome(manifests: Record<string, unknown>, activeManifest: string) {
  return { state: false, manifests: [], manifestStore: { activeManifest, manifests, validation_state: 'Valid' } } as unknown as VerificationOutcome;
}

describe('getDisplayedFields', () => {
  it('puts the active manifest first and lists what both components show', () => {
    const [active, ingredient] = getDisplayedFields(
      outcome(
        {
          old: { title: 'raw.jpg', signatureInfo: { common_name: 'Camera' } },
          new: {
            title: 'photo.jpg',
            claimGeneratorInfo: [{ name: 'Editor' }],
            signatureInfo: { issuer: 'Example Org', common_name: 'Signer' },
            ingredients: [{ title: 'raw.jpg', relationship: 'parentOf' }],
            assertions: {
              'c2pa.actions.v2': { actions: [{ action: 'c2pa.created', digitalSourceType: 'http://x/trainedAlgorithmicMedia' }] },
              'cawg.training-mining': { entries: { 'cawg.ai_training': { use: 'constrained', constraint_info: 'Ask first' } } },
              'cawg.metadata': { '@context': {}, 'dc:creator': ['A', 'B'] },
            },
          },
        },
        'new',
      ),
    );
    expect(values(active.c2pa)).toEqual({
      Validation: 'Valid',
      Title: 'photo.jpg',
      'Signed by': 'Example Org',
      Generator: 'Editor',
      'Content label': 'AI-generated',
      Actions: 'c2pa.created',
      'Assets used': 'raw.jpg (parentOf)',
    });
    expect(values(active.cawg)).toEqual({ 'AI Training': 'Constrained\nAsk first', 'dc:creator': 'A, B' });
    expect(ingredient.title).toBe('Ingredient: raw.jpg');
    expect(values(ingredient.c2pa)).toEqual({ Title: 'raw.jpg', 'Signed by': 'Camera' });
  });

  it('keeps several X.509 identities apart', () => {
    const identity = (name: string, role: string) => ({
      signer_payload: { sig_type: 'cawg.x509.cose', role: [role] },
      signature_info: { common_name: name, issuer: 'Test' },
    });
    const [group] = getDisplayedFields(
      outcome({ m: { assertions: { 'cawg.identity': identity('Pat', 'cawg.creator'), 'cawg.identity__1': identity('News', 'cawg.publisher') } } }, 'm'),
    );
    expect(values(group.cawg)).toMatchObject({
      'Identity 1: Certificate name': 'Pat',
      'Identity 1: Role': 'Creator',
      'Identity 2: Certificate name': 'News',
      'Identity 2: Role': 'Publisher',
      'Identity 2: Credential type': 'X.509 Certificate',
    });
  });

  it('reads the example with verified identities, without reordering them', () => {
    const before = JSON.stringify(example);
    const [group] = getDisplayedFields(example as unknown as VerificationOutcome);
    expect(group.cawg.length).toBeGreaterThan(3);
    expect(JSON.stringify(example)).toBe(before);
  });
});
