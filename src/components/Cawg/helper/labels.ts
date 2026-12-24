// Names the views and the text boxes show for CAWG identifiers.

export const ROLE_LABELS: Record<string, string> = {
  'cawg.creator': 'Creator',
  'cawg.contributor': 'Contributor',
  'cawg.editor': 'Editor',
  'cawg.producer': 'Producer',
  'cawg.publisher': 'Publisher',
  'cawg.sponsor': 'Sponsor',
  'cawg.translator': 'Translator',
};

export const IDENTITY_TYPE_LABELS: Record<string, string> = {
  'cawg.document_verification': 'ID Verified',
  'cawg.web_site': 'Website',
  'cawg.affiliation': 'Affiliation',
  'cawg.social_media': 'Social Media',
  'cawg.crypto_wallet': 'Crypto Wallet',
};

export const TRAINING_LABELS: Record<string, string> = {
  'cawg.data_mining': 'Data Mining',
  'cawg.ai_inference': 'AI Inference',
  'cawg.ai_training': 'AI Training',
  'cawg.ai_generative_training': 'AI Generative Training',
};

export const USE_LABELS: Record<string, string> = {
  'allowed': 'Allowed',
  'notAllowed': 'Not Allowed',
  'constrained': 'Constrained',
};

export const SIG_TYPE_LABELS: Record<string, string> = {
  'cawg.identity_claims_aggregation': 'Identity Claims Aggregation',
  'cawg.x509.cose': 'X.509 Certificate',
  'cawg.verifiable_credential_binding': 'Verifiable Credential',
};
