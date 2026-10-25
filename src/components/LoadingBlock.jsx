export default function LoadingBlock({ label = 'Loading' }) {
  return (
    <div className="surface flex flex-col items-center justify-center gap-3 px-6 py-16">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-primary" />
      <p className="eyebrow">{label}</p>
    </div>
  );
}