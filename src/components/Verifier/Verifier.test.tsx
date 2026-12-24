import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { VerificationOutcome } from 'c2pa-react-component-types';
import { Verifier, type VerifierResult } from './Verifier';

const outcome = {
  state: true,
  manifests: [],
  manifestStore: { activeManifest: 'm', manifests: { m: { title: 'photo.jpg', signatureInfo: { issuer: 'Example Org' } } } },
} as unknown as VerificationOutcome;
const good: VerifierResult = { id: 'm', tone: 'good', heading: 'Verified', outcome };

describe('Verifier', () => {
  it('checks pasted text, shows the components, then the same information as text boxes', async () => {
    const verify = vi.fn(async () => [good]);
    render(<Verifier verify={verify} renderOutcome={() => <p>component view</p>} />);
    expect(screen.getByRole('button', { name: 'Verify' })).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Text to verify'), 'hello');
    await userEvent.click(screen.getByRole('button', { name: 'Verify' }));

    expect(verify).toHaveBeenCalledWith({ kind: 'text', text: 'hello' });
    const view = await screen.findByText('component view');
    const box = screen.getByLabelText('Signed by');
    expect(box).toHaveValue('Example Org');
    expect(box).toHaveAttribute('readonly');
    expect(view.compareDocumentPosition(box)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('checks a chosen file', async () => {
    const verify = vi.fn(async () => [good]);
    render(<Verifier verify={verify} renderOutcome={() => null} />);
    await userEvent.click(screen.getByRole('button', { name: 'Media' }));
    const file = new File(['x'], 'photo.jpg', { type: 'image/jpeg' });
    await userEvent.upload(screen.getByLabelText('Media to verify'), file);
    expect(verify).toHaveBeenCalledWith({ kind: 'media', file });
    expect(await screen.findByText('Verified')).toBeInTheDocument();
  });

  it('drops an answer that arrives after switching options', async () => {
    let answer: (results: VerifierResult[]) => void = () => {};
    render(<Verifier verify={() => new Promise(resolve => (answer = resolve))} renderOutcome={() => null} />);
    await userEvent.type(screen.getByLabelText('Text to verify'), 'hello');
    await userEvent.click(screen.getByRole('button', { name: 'Verify' }));
    await userEvent.click(screen.getByRole('button', { name: 'Media' }));
    answer([good]);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Verify' })).toBeDisabled());
    expect(screen.queryByText('Verified')).not.toBeInTheDocument();
  });

  it('shows why a check failed', async () => {
    render(<Verifier verify={async () => { throw new Error('Not supported'); }} renderOutcome={() => null} />);
    await userEvent.type(screen.getByLabelText('Text to verify'), 'hello');
    await userEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByText('Not supported')).toBeInTheDocument();
  });
});
