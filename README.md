# c2pa-react-cawg-component

A plugin for [c2pa-react-component](https://github.com/matthewrappard/c2pa-react-component) that renders [CAWG (Creator Assertions Working Group)](https://creator-assertions.github.io/) manifest data — including author, publisher, and the full `stds.schema-org.CreativeWork` assertion — at three progressive levels of detail.

## Requirements

This package is a plugin for `c2pa-react-component`. Install both:

```bash
npm install c2pa-react-cawg-component c2pa-react-component
```

### Peer dependencies

| Package | Version |
|---|---|
| `react` | `^18.0.0 \|\| ^19.0.0` |
| `react-dom` | `^18.0.0 \|\| ^19.0.0` |

## CSS

Import the stylesheet once at the root of your app:

```ts
import "c2pa-react-cawg-component/style.css";
```

**Next.js App Router** — add it to `app/layout.tsx`:

```tsx
import "c2pa-react-cawg-component/style.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html>
      <body>{children}</body>
    </html>
  );
}
```

## Usage

Pass `CAWGManifest` as a plugin to the `C2paManifest` component from `c2pa-react-component`:

```tsx
import { C2paManifest } from "c2pa-react-component";
import { CAWGManifest } from "c2pa-react-cawg-component";
import type { VerificationOutcome } from "c2pa-react-component-types";
import "c2pa-react-cawg-component/style.css";

export function MediaCard({ outcome }: { outcome: VerificationOutcome }) {
  return (
    <C2paManifest
      manifest={outcome}
      plugin={[CAWGManifest]}
    />
  );
}
```

## Component

### `CAWGManifest`

Renders CAWG creator assertion data from a C2PA manifest at a configurable level of detail.

```tsx
import { CAWGManifest } from "c2pa-react-cawg-component";

<CAWGManifest manifest={verificationOutcome} level={1} />
```

#### Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `manifest` | `VerificationOutcome` | required | Verification result from the C2PA SDK |
| `level` | `1 \| 2 \| 3` | `1` | Initial disclosure level |
| `className` | `string` | — | CSS class applied to the root element |

#### Disclosure levels

| Level | What is shown |
|---|---|
| `1` | Compact card: title, claim generator (thumbnail or initials badge), "More Info" button |
| `2` | Extends level 1 with author and publisher from the `stds.schema-org.CreativeWork` assertion |
| `3` | Full `stds.schema-org.CreativeWork` assertion — all present Schema.org fields rendered as key/value pairs |

Clicking "More Info" advances from level 1 → 2 → 3. Clicking "Small View" at level 3 returns to level 1.

### `createCAWGManifest(options)`

Returns a configured CAWG plugin. `CAWGManifest` is `createCAWGManifest()` with the defaults.

```tsx
import { createCAWGManifest } from "c2pa-react-cawg-component";

const CAWGWithCredentials = createCAWGManifest({
  showCredentials: true,
  onIssuerClick: (did) => console.log("look up", did),
});

<C2paManifest manifest={verificationOutcome} plugin={[CAWGWithCredentials]} />
```

| Option | Default | Effect |
|---|---|---|
| `showCredentials` | `false` | Adds a **Credential** section to level 3 for each identity assertion backed by a W3C verifiable credential: identity claims aggregation (`cawg.identity_claims_aggregation`) or verifiable credential binding (`cawg.verifiable_credential_binding`). Each credential shows its issuer, type, validity period, subjects, asset binding, revocation status and schema, with a toggle to the raw credential JSON. X.509 identities (`cawg.x509.cose`) have no credential document and aren't listed. |
| `onIssuerClick` | none | Called with the issuer's DID when it's clicked. Without it, the issuer is plain text. |

The credentials come from c2pa-rs's decoded identity assertions (`core.decode_identity_assertions`). The validity badge only compares the current time with `validFrom`/`validUntil`; the credential's validation status codes come from the SDK. `getCawgCredentials(manifest)` returns the same data for custom displays.

## Verifier (experimental)

On the `experimental/verifier` branch only; not published.

`Verifier` is a panel with two options, text or media. It shows each result in the view you give it, then repeats what the C2PA and CAWG components display as read-only text boxes at the bottom. It has no C2PA validator of its own: `verify` returns the results.

```tsx
import { C2paManifest } from "c2pa-react-component";
import { CAWGManifest, Verifier } from "c2pa-react-cawg-component";

<Verifier
  verify={async (input) => {
    // input is { kind: "text", text } or { kind: "media", file }
    const outcome = await myValidator(input);
    return [{ id: "1", tone: "good", heading: "Verified", outcome }];
  }}
  renderOutcome={(outcome) => <C2paManifest manifest={outcome} level={2} plugin={[CAWGManifest]} />}
/>
```

`DisplayedFields` is the text boxes alone (`<DisplayedFields outcome={outcome} />`), and `getDisplayedFields(outcome)` returns the same labels and values as data. The utopia-verifier app uses all of this with c2pa-rs in the browser.

## Trust registry (TRQP)

Level 2 and level 3 render a `TrustBadge` next to verified identities, showing whether the manifest's issuer is recognized by a [TRQP](https://creator-assertions.github.io/) trust registry.

This package does **not** ship a mock or default trust registry. Out of the box, the badge will always report "Unable to reach trust registry" — you must configure a real query function that calls your TRQP endpoint (or any equivalent authorization check).

### `setTrustRegistryQueryFn`

Call once at app startup to configure the query function used by every `TrustBadge` in your app:

```ts
import { setTrustRegistryQueryFn } from "c2pa-react-cawg-component";
import type { TrqpAuthorizationResponse } from "c2pa-react-cawg-component";

setTrustRegistryQueryFn(async ({ entityId, action, resource }): Promise<TrqpAuthorizationResponse> => {
  const res = await fetch(
    `https://your-trqp-endpoint.example.com/registries/main/entities/${entityId}/authorization/${action}/${resource}`,
  );
  if (!res.ok) throw new Error(`TRQP query failed: ${res.status}`);
  return res.json();
});
```

If no query function is configured, every `TrustBadge` throws and renders an error state instead of silently reporting a false result.

### Per-badge override

`TrustBadge` (used internally by `CAWGManifest` at levels 2–3) also accepts a `queryFn` prop directly, which takes precedence over the app-wide default set via `setTrustRegistryQueryFn`.

### `TrustRegistryQueryFn`

```ts
type TrustRegistryQueryFn = (params: {
  entityId: string;
  action?: string;
  resource?: string;
}) => Promise<TrqpAuthorizationResponse>;
```

## Types

Types are provided by the shared `c2pa-react-component-types` package, which is installed automatically as a dependency.

```ts
import type {
  VerificationOutcome,
  Manifest,
  ManifestStore,
  PluginC2PA,
} from "c2pa-react-component-types";
```

This package also exports its own TRQP-related types — see [Trust registry (TRQP)](#trust-registry-trqp) above.

## Local development

```bash
npm run dev    # demo app
npm test       # unit tests
npm run lint
```

**Trying a build in another project before publishing.** Pack it and install the tarball without saving it to that project's `package.json`:

```bash
# in this repo
npm pack                     # writes c2pa-react-cawg-component-<version>.tgz

# in the other project
npm install --no-save ../c2pa-react-cawg-component/c2pa-react-cawg-component-<version>.tgz
```

Running `npm install` in that project goes back to the version in its `package.json`. `npm publish` runs the build first (`prepublishOnly`); every dependency in `package.json` should be an npm version range, so the package installs anywhere.

## License

MIT
