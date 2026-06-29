import { CrossLinkText } from "@/components/cross-link";

// ────────────────────────────────────────────────────────────────────────────
// Implementation block — renders the free-form `impl` record defensively.
// `impl` is `z.record(z.unknown())` (see data/schemas.ts): keys vary wildly
// across stories and projects. We pull out the well-known keys when their value
// has the expected type, then render every remaining key generically so nothing
// is silently dropped. This component never throws regardless of impl shape.
// ────────────────────────────────────────────────────────────────────────────

const isStr = (v: unknown): v is string => typeof v === "string";
const isStrArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");

/** Keys handled explicitly below; everything else falls through to the generic renderer. */
const KNOWN_IMPL_KEYS = new Set([
  "branch",
  "commit",
  "filesTouched",
  "files",
  "notes",
  "verificationRun",
  "summary",
]);

export function ImplBlock({ impl }: { impl: Record<string, unknown> }) {
  const branch = impl.branch;
  const commit = impl.commit;
  const summary = impl.summary;
  // filesTouched OR files — whichever is a string array.
  const filesRaw = isStrArray(impl.filesTouched)
    ? impl.filesTouched
    : isStrArray(impl.files)
      ? impl.files
      : null;
  const notes = isStrArray(impl.notes) ? impl.notes : null;
  const verificationRun = isStrArray(impl.verificationRun) ? impl.verificationRun : null;

  const extraKeys = Object.keys(impl).filter((k) => !KNOWN_IMPL_KEYS.has(k));

  const hasMeta = isStr(branch) || isStr(commit);

  return (
    <div className="space-y-2 rounded-md border border-border bg-panel p-3">
      {hasMeta && (
        <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          {isStr(branch) && (
            <>
              <span className="text-muted-foreground">branch</span>
              <code className="font-mono">{branch}</code>
            </>
          )}
          {isStr(commit) && (
            <>
              <span className="text-muted-foreground">commit</span>
              <code className="font-mono">{commit}</code>
            </>
          )}
        </div>
      )}

      {isStr(summary) && (
        <div>
          <div className="text-xs text-muted-foreground">Summary</div>
          <div className="mt-1 text-xs">
            <CrossLinkText>{summary}</CrossLinkText>
          </div>
        </div>
      )}

      {filesRaw && (
        <details>
          <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
            {filesRaw.length} files touched
          </summary>
          <ul className="mt-1 space-y-0.5 font-mono text-[11px] text-muted-foreground">
            {filesRaw.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </details>
      )}

      {notes && (
        <div>
          <div className="text-xs text-muted-foreground">Notes</div>
          <ul className="mt-1 list-disc pl-4 text-xs">
            {notes.map((n, i) => (
              <li key={i}>
                <CrossLinkText>{n}</CrossLinkText>
              </li>
            ))}
          </ul>
        </div>
      )}

      {verificationRun && (
        <div>
          <div className="text-xs text-muted-foreground">Verification run</div>
          <ul className="mt-1 space-y-0.5 font-mono text-[11px]">
            {verificationRun.map((v, i) => (
              <li key={i}>{v}</li>
            ))}
          </ul>
        </div>
      )}

      {extraKeys.length > 0 && (
        <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          {extraKeys.map((k) => (
            <ImplExtraRow key={k} label={k} value={impl[k]} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Renders a single unrecognised impl key as a label → value row. */
function ImplExtraRow({ label, value }: { label: string; value: unknown }) {
  return (
    <>
      <span className="font-mono text-muted-foreground">{label}</span>
      <div className="min-w-0">{renderImplValue(value)}</div>
    </>
  );
}

function renderImplValue(value: unknown): React.ReactNode {
  if (value == null) return <span className="text-muted-foreground">—</span>;
  if (isStr(value)) return <CrossLinkText>{value}</CrossLinkText>;
  if (typeof value === "number" || typeof value === "boolean") {
    return <code className="font-mono">{String(value)}</code>;
  }
  if (isStrArray(value)) {
    return (
      <ul className="list-disc pl-4">
        {value.map((v, i) => (
          <li key={i}>
            <CrossLinkText>{v}</CrossLinkText>
          </li>
        ))}
      </ul>
    );
  }
  if (Array.isArray(value)) {
    return (
      <ul className="list-disc pl-4">
        {value.map((v, i) => (
          <li key={i}>
            <code className="break-all font-mono text-[11px]">{JSON.stringify(v)}</code>
          </li>
        ))}
      </ul>
    );
  }
  // Plain object (or any other non-primitive): stringify it so nothing is dropped.
  return <code className="break-all font-mono text-[11px]">{JSON.stringify(value)}</code>;
}
