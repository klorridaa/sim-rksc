export function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="space-y-1">
      <div className="cipher-title text-lg">{title}</div>
      {subtitle ? <div className="cipher-sub">{subtitle}</div> : null}
    </div>
  );
}
