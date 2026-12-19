type Point = { text: string; start: number; end: number };
type Stack = { past: Point[]; future: Point[]; current: Point; kind: string; space: boolean };
const point = (text: string, start = text.length, end = start): Point => ({ text, start, end });
const selection = (el: HTMLTextAreaElement) => point(el.value, el.selectionStart, el.selectionEnd);

export class TextUndo {
  private stacks = new Map<string, Stack>();
  private before?: Point;

  capture = (event: Event) => {
    const el = event.target;
    this.before = el instanceof HTMLTextAreaElement && el.hasAttribute("data-translation")
      ? selection(el) : undefined;
  };

  private stack(key: string, text: string) {
    let s = this.stacks.get(key);
    if (!s || s.current.text !== text) {
      // A sync or batch replacement invalidates this line's old undo chain.
      s = { past: [], future: [], current: point(text), kind: "", space: false };
    }
    this.stacks.delete(key);
    this.stacks.set(key, s);
    if (this.stacks.size > 100) this.stacks.delete(this.stacks.keys().next().value!);
    return s;
  }

  record(key: string, old: string, text: string, field?: HTMLTextAreaElement, kind = "") {
    const s = this.stack(key, old);
    const before = field && this.before?.text === old ? this.before : s.current;
    this.before = undefined;
    if (old === text) return;
    // Group contiguous typing by word, including punctuation and trailing spaces.
    // For backspace the same boundary is traversed in reverse.
    const after = field ? selection(field) : point(text);
    const chunk = kind === "deleteContentBackward"
      ? old.slice(after.start, before.start)
      : kind === "deleteContentForward"
        ? old.slice(before.start, before.start + old.length - text.length)
        : text.slice(before.start, after.start);
    const space = /^\s+$/u.test(chunk);
    const group = ["insertText","deleteContentBackward","deleteContentForward","insertCompositionText"].includes(kind)
      && kind === s.kind && !(s.space && !space) && before.start === before.end
      && before.start === s.current.start && s.current.start === s.current.end;
    if (!group) {
      s.past.push(before);
      if (s.past.length > 100) s.past.shift();
    }
    s.future.length = 0;
    s.current = after;
    s.kind = kind;
    s.space = space;
  }

  step(key: string, field: HTMLTextAreaElement, redo: boolean) {
    const s = this.stack(key, field.value);
    const next = (redo ? s.future : s.past).pop();
    if (!next) return;
    (redo ? s.past : s.future).push(selection(field));
    s.kind = "";
    s.current = next;
    return next;
  }
}
