'use client';

export function CopyLink({ url, label }: { url: string; label: string }) {
  return (
    <button
      onClick={() => navigator.clipboard.writeText(url)}
      className="rounded border px-3 py-1 text-sm"
    >
      Copy {label}
    </button>
  );
}
