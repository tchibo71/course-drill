export default function WrittenBody({ value, onChange, placeholder, rows = 4, disabled }) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange?.(e.target.value)}
      disabled={disabled}
      rows={rows}
      placeholder={placeholder}
      className="w-full resize-y rounded-2xl border border-border bg-secondary/50 px-4 py-3.5 text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus:border-primary/60 focus:outline-none focus:ring-1 focus:ring-primary/40 disabled:opacity-70"
    />
  );
}