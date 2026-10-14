import { useEffect, useRef } from 'react';
import * as monaco from 'monaco-editor/editor';

/**
 * P06-04: the change an agent proposes, shown as a diff against the file as it stands now.
 *
 * Reading this is the whole point of the Agent Arena, so the diff is never collapsed or summarised: the candidate sees
 * every changed line before they can approve. Read-only on both sides — editing happens in the real editor.
 */
export function DiffView({ path, original, proposed, language }: {
  path: string;
  original: string;
  proposed: string;
  language: string;
}) {
  const host = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const editor = monaco.editor.createDiffEditor(host.current!, {
      automaticLayout: true,
      readOnly: true,
      renderSideBySide: false, // inline: the panel is narrow, and stacked changes are easier to follow in one column
      fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
      fontSize: 12.5,
      lineHeight: 19,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      renderOverviewRuler: false,
      ariaLabel: `Proposed changes to ${path}`,
    });
    // Unique uris per step: two models with the same uri would throw.
    const stamp = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const before = monaco.editor.createModel(original, language, monaco.Uri.parse(`diff:///before/${stamp}/${path}`));
    const after = monaco.editor.createModel(proposed, language, monaco.Uri.parse(`diff:///after/${stamp}/${path}`));
    editor.setModel({ original: before, modified: after });
    return () => {
      editor.dispose();
      before.dispose();
      after.dispose();
    };
  }, [path, original, proposed, language]);

  return <div ref={host} className="h-64 w-full rounded-md border border-line" data-testid="diff-view" />;
}
