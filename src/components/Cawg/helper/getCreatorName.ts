import { Manifest } from 'c2pa-react-component-types';
import { getBestUserName } from './getBestUserName';
import { throughAgent } from './getDelegation';
import { getSignerPayload } from './getSignerPayload';

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value : undefined);

/**
 * The name the CAWG cards show: the best verified identity, then `dc:creator`, then the name in the
 * certificate of an X.509 identity, which has no verified identities. If an agent signed for that
 * person, it is named too.
 */
export function getCreatorName(manifest: Manifest): string {
  const identity = manifest.assertions?.['cawg.identity'];
  const name = getBestUserName(identity?.verifiedIdentities, manifest.assertions?.['cawg.metadata']);
  if (name !== 'Unknown') return name + throughAgent(identity);
  if (getSignerPayload(identity)?.sig_type !== 'cawg.x509.cose') return name;

  const certificate = identity?.signature_info;
  return text(certificate?.common_name) ?? text(certificate?.issuer) ?? name;
}
