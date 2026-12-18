import type { Line } from "./model";
self.onmessage = ({
  data,
}: {
  data: { lines: Line[]; pattern: string; exact: boolean; notes: boolean };
}) => {
  const regex = new RegExp(data.pattern, data.exact ? "u" : "iu");
  const matches = data.lines.filter((l) =>
    data.notes
      ? !!l.note?.trim() && regex.test(l.note)
      : [l.source, l.target, l.key, l.note, l.author].some(
          (s) => s && regex.test(s),
        ),
  );
  self.postMessage(matches.map((l) => l.key));
};
