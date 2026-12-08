import { useEffect, useId, useRef, useState } from 'react';

export const actionClass = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold transition-[background-color,box-shadow,transform] duration-200 hover:shadow-sm active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none';

export function Select({ label, value, options, onChange, compact = false }: {
  label: string; value: string; options: { value: string; label: string; detail?: string }[];
  onChange: (value: string) => void; compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    function outside(e: PointerEvent) { if (!ref.current?.contains(e.target as Node)) setOpen(false); }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);
  const choose = (next: string) => { onChange(next); setOpen(false); trigger.current?.focus(); };
  return <div ref={ref} className="relative min-w-0">
    <button ref={trigger} type="button" aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={() => { setActive(Math.max(0, options.findIndex(o => o.value === value))); setOpen(!open); }}
      onKeyDown={e => {
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
          e.preventDefault(); setOpen(true);
          setActive(i => e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
        }
        if (open && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(options[active].value); }
        if (e.key === 'Escape' || e.key === 'Tab') setOpen(false);
      }}
      className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg text-left text-sm font-medium outline-none transition-colors hover:bg-[#f5f6f1] focus-visible:ring-2 focus-visible:ring-emerald-700 ${compact ? 'px-2' : 'border border-[#dfe3d9] bg-white px-4'}`}>
      <span className="truncate">{options.find(o => o.value === value)?.label || value}</span>
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className={`h-4 w-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}><path d="m5 8 5 5 5-5" stroke="currentColor" strokeWidth="1.5" /></svg>
    </button>
    {open && <div id={id} role="listbox" aria-label={label} aria-activedescendant={`${id}-${active}`} className="absolute left-0 top-full z-30 mt-2 max-h-72 w-max min-w-full max-w-[min(320px,80vw)] overflow-y-auto rounded-xl border border-[#dfe3d9] bg-white p-1.5 shadow-[0_12px_36px_#25332618] motion-safe:animate-[panel-in_150ms_ease-out]">
      {options.map((o, i) => <button id={`${id}-${i}`} role="option" aria-selected={value === o.value} tabIndex={-1} key={o.value} onPointerMove={() => setActive(i)} onClick={() => choose(o.value)} className={`flex min-h-11 w-full items-center gap-5 rounded-md px-3 py-2 text-left text-sm ${active === i ? 'bg-[#f0f4e9]' : ''}`}>
        <span className="flex-1">{o.label}{o.detail && <span className="mt-1 block text-xs font-normal text-slate-600">{o.detail}</span>}</span><span className="w-4 text-[#335c3d]">{value === o.value ? '✓' : ''}</span>
      </button>)}
    </div>}
  </div>;
}

export function Segmented({ value, options, onChange, label }: { value: string; options: string[]; onChange: (s: string) => void; label: string }) {
  const index = Math.max(0, options.indexOf(value));
  return <div role="tablist" aria-label={label} className="relative isolate flex rounded-lg bg-[#ecefe6] p-1">
    <span aria-hidden="true" style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${index * 100}%)` }} className="absolute inset-y-1 left-1 -z-10 rounded-md bg-white shadow-[0_1px_4px_#25332612] transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none" />
    {options.map((o, i) => <button key={o} role="tab" aria-selected={o === value} tabIndex={o === value ? 0 : -1} onClick={() => onChange(o)} onKeyDown={e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const next = (i + (e.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length; onChange(options[next]); (e.currentTarget.parentElement?.children[next + 1] as HTMLElement)?.focus(); }
    }} className={`min-h-11 min-w-0 flex-1 rounded-md px-5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${o === value ? 'text-[#263e2d]' : 'text-slate-600 hover:text-[#263e2d]'}`}>{o}</button>)}
  </div>;
}
