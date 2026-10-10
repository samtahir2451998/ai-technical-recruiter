import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { cn } from '../../lib/cn';

/**
 * Six one-digit boxes (design A2/A5). Typing advances, Backspace goes back, pasting a 6-digit code fills all boxes.
 * The box in focus gets the aqua border and indigo ring from the design.
 */
export function CodeInput({ value, onChange, disabled, size = 'md' }: { value: string; onChange: (v: string) => void; disabled?: boolean; size?: 'md' | 'sm' }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '');

  const setAt = (i: number, d: string) => {
    const next = digits.slice();
    next[i] = d;
    onChange(next.join('').slice(0, 6));
  };

  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length) {
      e.preventDefault();
      onChange(pasted);
      refs.current[Math.min(pasted.length, 5)]?.focus();
    }
  };

  return (
    <div className={cn('grid grid-cols-6', size === 'sm' ? 'gap-1.5' : 'gap-2')} role="group" aria-label="6-digit code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          aria-label={`Digit ${i + 1}`}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          disabled={disabled}
          value={d}
          onPaste={onPaste}
          onKeyDown={(e) => onKey(i, e)}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '').slice(-1);
            setAt(i, v);
            if (v && i < 5) refs.current[i + 1]?.focus();
          }}
          className={cn(
            'w-full min-w-0 rounded-md border border-slate-300 bg-surface text-center font-display font-bold text-ink transition',
            size === 'sm' ? 'h-[46px] text-xl' : 'h-[52px] text-[22px]',
            'focus:border-2 focus:border-aqua focus:shadow-[0_0_0_3px_rgb(6_182_212/0.25)] focus:outline-2 focus:outline-offset-2 focus:outline-primary',
            'disabled:cursor-not-allowed disabled:bg-page',
            d && 'animate-[pop_250ms_ease-out]',
          )}
        />
      ))}
    </div>
  );
}
