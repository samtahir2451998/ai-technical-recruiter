import { useEffect, useRef } from 'react';
import * as monaco from 'monaco-editor/editor';
import 'monaco-editor/languages/definitions/csharp/register';
import 'monaco-editor/languages/definitions/sql/register';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';

/**
 * Monaco code editor (MIT, bundled locally — no CDN). Only the core editor and C#/SQL highlighting are loaded, and only on the coding
 * screen (this module is lazy-loaded). One model per file, so switching files keeps each file's undo history.
 */
self.MonacoEnvironment = { getWorker: () => new EditorWorker() };

export interface EditorFile {
  path: string;
  content: string;
  editable: boolean;
}

export function CodeEditor({ files, activePath, language, disabled, onChange, onPaste }: {
  files: EditorFile[];
  activePath: string;
  language: string;
  /** Read-only for every file (time is up, task submitted, or paused). */
  disabled: boolean;
  onChange: (path: string, content: string) => void;
  /** #138 Integrity hook: only the size of a paste is reported, never its text. */
  onPaste: (chars: number) => void;
}) {
  const host = useRef<HTMLDivElement | null>(null);
  const editor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const models = useRef(new Map<string, monaco.editor.ITextModel>());
  const callbacks = useRef({ onChange, onPaste });
  callbacks.current = { onChange, onPaste };

  useEffect(() => {
    const instance = monaco.editor.create(host.current!, {
      automaticLayout: true,
      fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
      fontSize: 13.5,
      lineHeight: 21,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      tabSize: 4,
      renderLineHighlight: 'line',
      ariaLabel: 'Code editor',
      accessibilitySupport: 'auto',
    });
    const owned = models.current;
    const subs = [
      instance.onDidChangeModelContent(() => {
        const model = instance.getModel();
        if (model) callbacks.current.onChange(model.uri.path.slice(1), model.getValue());
      }),
      instance.onDidPaste((e) => {
        const model = instance.getModel();
        if (model) callbacks.current.onPaste(model.getValueInRange(e.range).length);
      }),
    ];
    editor.current = instance;
    return () => {
      subs.forEach((s) => s.dispose());
      instance.dispose();
      owned.forEach((m) => m.dispose());
      owned.clear();
    };
  }, []);

  // Create models once per file; later changes come from typing, not from props.
  useEffect(() => {
    for (const f of files) {
      if (!models.current.has(f.path)) {
        models.current.set(f.path, monaco.editor.createModel(f.content, language, monaco.Uri.parse('file:///' + f.path)));
      }
    }
  }, [files, language]);

  useEffect(() => {
    const model = models.current.get(activePath);
    const file = files.find((f) => f.path === activePath);
    if (!editor.current || !model) return;
    if (editor.current.getModel() !== model) editor.current.setModel(model);
    editor.current.updateOptions({ readOnly: disabled || !file?.editable, domReadOnly: disabled || !file?.editable });
  }, [activePath, files, disabled]);

  return <div ref={host} className="h-full min-h-[320px] w-full lg:min-h-0" data-testid="code-editor" />;
}
