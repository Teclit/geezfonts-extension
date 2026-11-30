// GeezFonts — a searchable font picker (accessible combobox).
// Ge'ez fonts are always listed first; every font is previewed in itself.
import { fontStack } from './shared.js';

/** Normalise for searching: "Ge'ez", "geez" and "GE EZ" all match. */
const norm = (s) => String(s).toLowerCase().normalize('NFKD')
  .replace(/[̀-ͯ]/g, '')
  .replace(/[\s'’`\-_.]/g, '');

const GEEZ_WORDS = ['geez', 'ethiopic', 'ethiopia', 'amharic', 'tigrinya', 'ግዕዝ', 'አማርኛ', 'ትግርኛ'];
const MAX_OTHER = 150; // only render this many non-Ge'ez fonts at once

/** Lower is better; Infinity = no match. */
function score(item, q) {
  if (!q) return 0;
  const n = norm(item.name);
  if (n === q) return 0;
  if (n.startsWith(q)) return 1;
  if (item.name.split(/[\s\-_]+/).some((w) => norm(w).startsWith(q))) return 2;
  if (n.includes(q)) return 3;
  if (item.geez && GEEZ_WORDS.some((w) => w.startsWith(q) || q.startsWith(w))) return 4;
  // loose match: letters in order ("pgu" -> "Power Geez Unicode")
  let i = 0;
  for (const ch of n) if (ch === q[i]) i++;
  return i === q.length ? 5 : Infinity;
}

let uid = 0;

export class FontPicker {
  /**
   * @param {HTMLInputElement} input
   * @param {{
   *   items: () => {name: string, geez?: boolean, installed?: boolean, note?: string}[],
   *   sample?: string | (() => string),
   *   footer?: () => ({label: string, run: () => void} | null),
   *   emptyText?: string,
   * }} opts
   */
  constructor(input, opts) {
    this.input = input;
    this.opts = opts;
    this.options = []; // rendered, selectable entries: {el, item?, run?}
    this.active = -1;
    this.filtering = false;

    const wrap = document.createElement('div');
    wrap.className = 'picker';
    input.replaceWith(wrap);

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'picker-toggle';
    toggle.tabIndex = -1;
    toggle.setAttribute('aria-label', 'Show fonts');
    toggle.textContent = '▾';

    const list = document.createElement('div');
    list.className = 'picker-list';
    list.id = `picker-${++uid}`;
    list.setAttribute('role', 'listbox');
    list.hidden = true;

    wrap.append(input, toggle, list);
    this.wrap = wrap;
    this.list = list;

    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-controls', list.id);
    input.autocomplete = 'off';

    input.addEventListener('focus', () => this.open(false));
    input.addEventListener('click', () => { if (list.hidden) this.open(false); });
    input.addEventListener('input', () => this.open(true));
    input.addEventListener('blur', () => this.close());
    input.addEventListener('keydown', (e) => this.onKey(e));
    toggle.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (list.hidden) { input.focus(); this.open(false); } else this.close();
    });
    // Keep focus in the input while clicking the list.
    list.addEventListener('mousedown', (e) => e.preventDefault());
  }

  get isOpen() { return !this.list.hidden; }

  open(filtering) {
    this.filtering = filtering;
    this.list.hidden = false;
    this.wrap.classList.add('open');
    this.input.setAttribute('aria-expanded', 'true');
    this.render();
  }

  close() {
    if (this.list.hidden) return;
    this.list.hidden = true;
    this.wrap.classList.remove('open');
    this.input.setAttribute('aria-expanded', 'false');
    this.input.removeAttribute('aria-activedescendant');
    this.active = -1;
  }

  /** Re-render if open (e.g. after the font list finished loading). */
  refresh() { if (this.isOpen) this.render(); }

  render() {
    const q = this.filtering ? norm(this.input.value.trim()) : '';
    const current = norm(this.input.value.trim());
    const ranked = this.opts.items()
      .map((item) => ({ item, s: score(item, q) }))
      .filter((x) => x.s !== Infinity)
      .sort((a, b) => (!!b.item.geez - !!a.item.geez) || (a.s - b.s)
        || a.item.name.localeCompare(b.item.name));

    const geez = ranked.filter((x) => x.item.geez);
    const other = ranked.filter((x) => !x.item.geez);
    const sample = typeof this.opts.sample === 'function' ? this.opts.sample() : (this.opts.sample ?? 'ሰላም');

    this.options = [];
    const frag = document.createDocumentFragment();
    const group = (label) => {
      const h = document.createElement('div');
      h.className = 'picker-group';
      h.setAttribute('role', 'presentation');
      h.textContent = label;
      frag.append(h);
    };
    const option = (item) => {
      const el = document.createElement('div');
      el.className = 'picker-option';
      el.id = `${this.list.id}-${this.options.length}`;
      el.setAttribute('role', 'option');
      const name = document.createElement('span');
      name.className = 'picker-name';
      name.textContent = item.name;
      if (item.installed !== false) name.style.fontFamily = fontStack(item.name);
      el.append(name);
      if (item.geez) {
        const s = document.createElement('span');
        s.className = 'picker-sample';
        s.textContent = sample;
        if (item.installed !== false) s.style.fontFamily = fontStack(item.name);
        el.append(s);
      }
      if (item.note) {
        const b = document.createElement('span');
        b.className = 'picker-note';
        b.textContent = item.note;
        el.append(b);
      }
      if (norm(item.name) === current) el.classList.add('current');
      el.addEventListener('click', () => this.pick(item.name));
      this.options.push({ el, item });
      frag.append(el);
    };

    if (geez.length) {
      group(`Ge'ez fonts · ${geez.length}`);
      geez.forEach((x) => option(x.item));
    }
    if (other.length) {
      group(`${geez.length ? 'Other fonts' : 'Fonts'} · ${other.length}`);
      other.slice(0, MAX_OTHER).forEach((x) => option(x.item));
      if (other.length > MAX_OTHER) {
        const more = document.createElement('div');
        more.className = 'picker-empty';
        more.textContent = `${other.length - MAX_OTHER} more. Keep typing to narrow down.`;
        frag.append(more);
      }
    }
    if (!ranked.length) {
      const empty = document.createElement('div');
      empty.className = 'picker-empty';
      empty.textContent = q
        ? `No match. You can still use "${this.input.value.trim()}" if that's the exact name.`
        : (this.opts.emptyText ?? 'No fonts found.');
      frag.append(empty);
    }

    const footer = this.opts.footer?.();
    if (footer) {
      const el = document.createElement('div');
      el.className = 'picker-option picker-action';
      el.id = `${this.list.id}-${this.options.length}`;
      el.setAttribute('role', 'option');
      el.textContent = footer.label;
      // mousedown counts as a user gesture, needed for the font-access prompt
      el.addEventListener('mousedown', () => footer.run());
      this.options.push({ el, run: footer.run });
      frag.append(el);
    }

    this.list.replaceChildren(frag);
    const cur = this.options.findIndex((o) => o.el.classList.contains('current'));
    this.setActive(this.filtering && q ? (this.options.length ? 0 : -1) : cur, true);
  }

  setActive(i, keepScroll = false) {
    this.options[this.active]?.el.classList.remove('active');
    this.active = i;
    const o = this.options[i];
    if (!o) {
      this.input.removeAttribute('aria-activedescendant');
      if (!keepScroll) this.list.scrollTop = 0;
      return;
    }
    o.el.classList.add('active');
    this.input.setAttribute('aria-activedescendant', o.el.id);
    o.el.scrollIntoView({ block: 'nearest' });
  }

  pick(name) {
    this.input.value = name;
    this.close();
    this.input.dispatchEvent(new Event('input', { bubbles: true }));
    this.input.dispatchEvent(new Event('change', { bubbles: true }));
    // dispatching "input" re-opened the list; close it again
    this.close();
  }

  onKey(e) {
    const n = this.options.length;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!this.isOpen) this.open(false);
        else if (n) this.setActive((this.active + 1) % n);
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (!this.isOpen) this.open(false);
        else if (n) this.setActive(this.active <= 0 ? n - 1 : this.active - 1);
        break;
      case 'Enter': {
        const o = this.isOpen && this.options[this.active];
        if (!o) return;
        e.preventDefault();
        if (o.run) o.run(); else this.pick(o.item.name);
        break;
      }
      case 'Escape':
        if (this.isOpen) { e.preventDefault(); e.stopPropagation(); this.close(); }
        break;
      case 'Tab':
        this.close();
        break;
      default:
    }
  }
}
