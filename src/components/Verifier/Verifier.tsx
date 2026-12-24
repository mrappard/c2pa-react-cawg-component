import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { VerificationOutcome } from 'c2pa-react-component-types';
import { DisplayedFields } from './DisplayedFields';
import './verifier.css';

export type VerifierInput = { kind: 'text'; text: string } | { kind: 'media'; file: File };

/** One signed source found in the input, or a message saying why there is none. */
export interface VerifierResult {
  id: string;
  tone: 'good' | 'warning' | 'bad' | 'neutral';
  heading: string;
  detail?: string;
  outcome?: VerificationOutcome;
}

export interface VerifierProps {
  /** Checks the input. This package has no C2PA validator of its own. */
  verify: (input: VerifierInput) => Promise<VerifierResult[]>;
  /** Shows an outcome, normally with `C2paManifest` and the CAWG plugin. */
  renderOutcome: (outcome: VerificationOutcome) => ReactNode;
  /** Notes under each input, e.g. where the content is sent. */
  textNote?: ReactNode;
  mediaNote?: ReactNode;
  /** The file picker's `accept`. */
  accept?: string;
  className?: string;
}

type Kind = VerifierInput['kind'];
type Run =
  | { status: 'idle' }
  | { status: 'busy' }
  | { status: 'error'; message: string }
  | { status: 'done'; results: VerifierResult[] };

/**
 * A verifier with two options, text or media. Results show in the components from `renderOutcome`,
 * and everything those display is repeated below them as text boxes.
 */
export function Verifier({ verify, renderOutcome, textNote, mediaNote, accept, className }: VerifierProps) {
  const [kind, setKind] = useState<Kind>('text');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File>();
  const [dragging, setDragging] = useState(false);
  const [run, setRun] = useState<Run>({ status: 'idle' });
  // Only the newest check may show its answer.
  const latest = useRef(0);
  const inputId = useId();

  const reset = () => {
    latest.current++;
    setRun({ status: 'idle' });
  };

  const check = async (input: VerifierInput) => {
    const current = ++latest.current;
    setRun({ status: 'busy' });
    let next: Run;
    try {
      next = { status: 'done', results: await verify(input) };
    } catch (error) {
      next = { status: 'error', message: error instanceof Error ? error.message : String(error) };
    }
    if (current === latest.current) setRun(next);
  };

  const choose = (next: Kind) => {
    if (next === kind) return;
    setKind(next);
    reset();
  };

  const pick = (picked: File | undefined) => {
    if (!picked) return;
    setFile(picked);
    void check({ kind: 'media', file: picked });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (kind === 'text' && text.trim()) void check({ kind, text });
    if (kind === 'media' && file) void check({ kind, file });
  };

  const results = run.status === 'done' ? run.results : [];
  const found = results.filter((r): r is VerifierResult & { outcome: VerificationOutcome } => r.outcome !== undefined);
  const ready = kind === 'text' ? text.trim() !== '' : file !== undefined;

  return (
    <div className={`cawg-verifier ${className ?? ''}`}>
      <div className="cawg-verifier-options" role="group" aria-label="What to verify">
        <button type="button" aria-pressed={kind === 'text'} onClick={() => choose('text')}>Text</button>
        <button type="button" aria-pressed={kind === 'media'} onClick={() => choose('media')}>Media</button>
      </div>

      <form onSubmit={submit}>
        {kind === 'text' ? (
          <>
            <label htmlFor={inputId}>Text to verify</label>
            <textarea
              id={inputId}
              className="cawg-verifier-text"
              placeholder="Paste text here"
              value={text}
              onChange={event => {
                setText(event.target.value);
                reset();
              }}
            />
            {textNote && <p className="cawg-verifier-note">{textNote}</p>}
          </>
        ) : (
          <>
            <label
              className="cawg-verifier-drop"
              data-dragging={dragging || undefined}
              onDragOver={event => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={event => {
                event.preventDefault();
                setDragging(false);
                pick(event.dataTransfer.files[0]);
              }}
            >
              <span>{file ? file.name : 'Choose a file, or drop one here'}</span>
              <input
                type="file"
                aria-label="Media to verify"
                accept={accept}
                onChange={event => {
                  pick(event.target.files?.[0]);
                  // So that choosing the same file again still counts as a change.
                  event.target.value = '';
                }}
              />
            </label>
            {mediaNote && <p className="cawg-verifier-note">{mediaNote}</p>}
          </>
        )}
        <button type="submit" className="cawg-verifier-submit" disabled={!ready || run.status === 'busy'}>
          {run.status === 'busy' ? 'Checking…' : 'Verify'}
        </button>
      </form>

      <div aria-live="polite">
        {run.status === 'error' && <p className="cawg-verifier-status" data-tone="bad">{run.message}</p>}
        {results.map(result => (
          <section key={result.id} className="cawg-verifier-result">
            <div className="cawg-verifier-status" data-tone={result.tone}>
              <strong>{result.heading}</strong>
              {result.detail && <p>{result.detail}</p>}
            </div>
            {result.outcome && renderOutcome(result.outcome)}
          </section>
        ))}
      </div>

      {found.length > 0 && (
        <section className="cawg-verifier-fields">
          <h2>Displayed information</h2>
          {found.map(result => <DisplayedFields key={result.id} outcome={result.outcome} />)}
        </section>
      )}
    </div>
  );
}
