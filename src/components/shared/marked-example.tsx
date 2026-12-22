import { cn } from "@/lib/utils";

/**
 * Renders an issue's original sentence where the differing words are wrapped in
 * **double asterisks**, and the corrected sentence with its changed words in green.
 * No extra data is invented: the markers come from the record itself.
 */

export interface MarkedPart {
  text: string;
  marked: boolean;
}

export function parseMarkedExample(text: string): MarkedPart[] {
  const pattern = /\*\*([\s\S]+?)\*\*/g;
  const parts: MarkedPart[] = [];
  let lastIndex = 0;
  let match = pattern.exec(text);
  while (match) {
    if (match.index > lastIndex) {
      parts.push({ text: text.slice(lastIndex, match.index), marked: false });
    }
    parts.push({ text: match[1], marked: true });
    lastIndex = match.index + match[0].length;
    match = pattern.exec(text);
  }
  if (lastIndex < text.length) {
    parts.push({ text: text.slice(lastIndex), marked: false });
  }
  return parts;
}

export function stripMarkers(text: string): string {
  return parseMarkedExample(text)
    .map((part) => part.text)
    .join("");
}

function tokenize(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

/**
 * Indices of the words in `corrected` that are not part of the longest common
 * subsequence with `original` — i.e. the words the correction actually changed.
 */
export function changedWordIndices(original: string, corrected: string): Set<number> {
  const a = tokenize(stripMarkers(original));
  const b = tokenize(stripMarkers(corrected));
  const changed = new Set<number>();
  if (a.length === 0 || b.length === 0 || a.length > 400 || b.length > 400) {
    return changed;
  }

  const lcs: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0)
  );
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] =
        a[i] === b[j]
          ? lcs[i + 1][j + 1] + 1
          : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const matched = new Set<number>();
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      matched.add(j);
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  b.forEach((_, index) => {
    if (!matched.has(index)) changed.add(index);
  });
  return changed;
}

export function MarkedExampleText({
  text,
  markedClassName = "font-semibold text-red-300",
  className,
}: {
  text: string;
  markedClassName?: string;
  className?: string;
}) {
  return (
    <span className={className}>
      {parseMarkedExample(text).map((part, index) =>
        part.marked ? (
          <strong key={index} className={cn("font-semibold", markedClassName)}>
            {part.text}
          </strong>
        ) : (
          <span key={index}>{part.text}</span>
        )
      )}
    </span>
  );
}

export function CorrectedExampleText({
  original,
  corrected,
  className,
  changedClassName = "font-medium text-emerald-400",
}: {
  original: string;
  corrected: string;
  className?: string;
  changedClassName?: string;
}) {
  const tokens = tokenize(stripMarkers(corrected));
  const changed = changedWordIndices(original, corrected);

  if (tokens.length === 0) {
    return <span className={className}>{corrected}</span>;
  }

  return (
    <span className={className}>
      {tokens.map((token, index) => (
        <span key={index}>
          {index > 0 ? " " : ""}
          <span className={changed.has(index) ? changedClassName : undefined}>
            {token}
          </span>
        </span>
      ))}
    </span>
  );
}
