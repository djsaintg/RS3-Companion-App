import { useEffect, useMemo, useRef, useState } from 'react';
import { questWikiUrl } from '../services/questCatalogService';
import { loadChecks, saveChecks as storeChecks } from '../services/questProgressService';

// The wiki forbids being shown in an iframe (X-Frame-Options: SAMEORIGIN), so we fetch the
// page through its CORS-enabled API and render the HTML here. Opened guides are cached for offline use.
const WIKI = 'https://runescape.wiki';
const API = `${WIKI}/api.php?action=parse&format=json&origin=*&redirects=1&prop=text&disableeditsection=1&disablelimitreport=1&page=`;
const CACHE_PREFIX = 'rs3_wiki_guide_v1:';

type State = { status: 'loading' } | { status: 'ok'; html: string; title: string; cached: boolean } | { status: 'error' };

async function fetchPage(page: string): Promise<{ html: string; title: string } | null> {
  const res = await fetch(API + encodeURIComponent(page));
  if (!res.ok) throw new Error(String(res.status));
  const data = await res.json() as { parse?: { title: string; text: { '*': string } }; error?: { code: string } };
  if (data.error?.code === 'missingtitle') return null;
  if (!data.parse) throw new Error(data.error?.code ?? 'no data');
  return { html: data.parse.text['*'], title: data.parse.title };
}

/** Strip scripts/handlers, make links + images absolute, send links to the browser. */
function clean(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script, style, link, meta, iframe, object, embed, noscript, .navbox, .mw-editsection').forEach(el => el.remove());
  doc.querySelectorAll('*').forEach(el => {
    for (const attr of [...el.attributes]) {
      if (attr.name.startsWith('on') || attr.name === 'style' && /expression|url\(/i.test(attr.value)) el.removeAttribute(attr.name);
    }
  });
  const abs = (v: string) => (v.startsWith('//') ? `https:${v}` : v.startsWith('/') ? WIKI + v : v);
  doc.querySelectorAll('a[href]').forEach(a => {
    const href = a.getAttribute('href') ?? '';
    if (href.startsWith('#')) return;
    if (/^\s*javascript:/i.test(href)) { a.removeAttribute('href'); return; }
    a.setAttribute('href', abs(href));
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
  });
  doc.querySelectorAll('img').forEach(img => {
    const src = img.getAttribute('src');
    if (src) img.setAttribute('src', abs(src));
    const set = img.getAttribute('srcset');
    if (set) img.setAttribute('srcset', set.split(',').map(s => abs(s.trim())).join(', '));
    img.setAttribute('loading', 'lazy');
  });
  return doc.body.innerHTML;
}

/** Put a checkbox in front of every item/step in the wiki's checklists ("items required" + walkthrough). */
function addCheckboxes(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('.checklist li').forEach((li, i) => {
    const box = doc.createElement('input');
    box.type = 'checkbox';
    box.className = 'guide-check';
    box.dataset.check = String(i);
    // Walkthrough steps (not the "items required" list in the quest details box) decide completion.
    if (!li.closest('.questdetails, .questreq')) box.dataset.step = '1';
    box.setAttribute('aria-label', 'Done');
    li.prepend(box);
  });
  return doc.body.innerHTML;
}

interface Props {
  page: string;
  character?: string | null;
  /** Called when the last walkthrough step gets ticked (true) or a step of a finished guide is un-ticked (false). */
  onStepsComplete?: (complete: boolean) => void;
}

export default function WikiGuide({ page, character, onStepsComplete }: Props) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [checks, setChecks] = useState<Set<number>>(() => loadChecks(page, character));
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setChecks(loadChecks(page, character)); }, [page, character]);

  const html = useMemo(() => (state.status === 'ok' ? addCheckboxes(state.html) : ''), [state]);
  const total = useMemo(() => (html.match(/class="guide-check"/g) ?? []).length, [html]);
  const steps = useMemo(() => [...html.matchAll(/data-check="(\d+)" data-step="1"/g)].map(m => Number(m[1])), [html]);
  const allSteps = (set: Set<number>) => steps.length > 0 && steps.every(n => set.has(n));

  // Keep the page's checkboxes in step with the saved ticks (the HTML itself never re-renders on a tick).
  useEffect(() => {
    bodyRef.current?.querySelectorAll<HTMLInputElement>('input.guide-check').forEach(box => {
      const on = checks.has(Number(box.dataset.check));
      box.checked = on;
      box.parentElement?.classList.toggle('done', on);
    });
  }, [checks, html]);

  const saveChecks = (next: Set<number>) => {
    const wasComplete = allSteps(checks);
    const isComplete = allSteps(next);
    setChecks(next);
    storeChecks(page, next, character);
    if (wasComplete !== isComplete) onStepsComplete?.(isComplete);
  };

  const onBodyClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const box = e.target as unknown as HTMLInputElement;
    if (!box.classList?.contains('guide-check')) return;
    const next = new Set(checks);
    const n = Number(box.dataset.check);
    if (box.checked) next.add(n); else next.delete(n);
    saveChecks(next);
  };

  useEffect(() => {
    let cancelled = false;
    const key = CACHE_PREFIX + page;
    const saved = localStorage.getItem(key);
    if (saved) {
      try { const s = JSON.parse(saved); setState({ status: 'ok', html: s.html, title: s.title, cached: true }); }
      catch { localStorage.removeItem(key); }
    } else {
      setState({ status: 'loading' });
    }
    (async () => {
      try {
        // Prefer the quick guide; fall back to the main quest page if there isn't one.
        const result = (await fetchPage(`${page}/Quick guide`)) ?? (await fetchPage(page));
        if (!result || cancelled) { if (!saved && !cancelled) setState({ status: 'error' }); return; }
        const html = clean(result.html);
        setState({ status: 'ok', html, title: result.title, cached: false });
        try { localStorage.setItem(key, JSON.stringify({ html, title: result.title })); } catch { /* storage full: still shown */ }
      } catch {
        if (!saved && !cancelled) setState({ status: 'error' });
      }
    })();
    return () => { cancelled = true; };
  }, [page, attempt]);

  const wikiUrl = questWikiUrl(page, true);

  if (state.status === 'loading') {
    return <div className="rounded-xl border border-aurora-border bg-aurora-card p-6 mb-6 text-sm text-gray-400">Loading the Wiki guide…</div>;
  }
  if (state.status === 'error') {
    return (
      <div className="rounded-xl border border-red-500/20 bg-aurora-card p-6 mb-6 text-sm text-gray-400">
        Couldn't load the Wiki guide (offline, or the page moved).{' '}
        <button onClick={() => setAttempt(a => a + 1)} className="text-cyan-400 hover:text-cyan-300 cursor-pointer">Try again</button>
        {' · '}<a href={wikiUrl} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:text-cyan-300">Open on the Wiki ↗</a>
      </div>
    );
  }
  return (
    <div className="rounded-xl overflow-hidden border border-aurora-border mb-6">
      <div className="bg-aurora-card px-3 py-1.5 text-[10px] text-gray-500 flex items-center justify-between">
        <span>{state.title} · RuneScape Wiki (CC BY-NC-SA 3.0){state.cached ? ' · saved copy' : ''}</span>
        <span className="flex items-center gap-3">
          {total > 0 && <span className="text-emerald-500">✔ {checks.size}/{total} ticked</span>}
          {checks.size > 0 && <button onClick={() => { if (confirm('Clear all ticks for this quest?')) saveChecks(new Set()); }} className="text-gray-500 hover:text-white cursor-pointer">Clear ticks</button>}
          <a href={wikiUrl} target="_blank" rel="noopener noreferrer" className="text-cyan-600 hover:text-cyan-400">Open on the Wiki ↗</a>
        </span>
      </div>
      <div ref={bodyRef} onClick={onBodyClick} className="wiki-guide bg-white text-gray-900 p-4 md:p-6 max-h-[700px] overflow-y-auto" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
