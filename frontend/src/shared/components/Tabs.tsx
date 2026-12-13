export default function Tabs<K extends string | number>({ tabs, active, onChange }: { tabs: { key: K; label: string }[]; active: K; onChange: (key: K) => void }) {
  return (
    <div className="mb-3 flex gap-2 overflow-x-auto pb-1 no-print" role="tablist">
      {tabs.map((tab) => (
        <button key={tab.key} role="tab" aria-selected={tab.key === active} className={`${tab.key === active ? 'btn-primary' : 'btn'} shrink-0`}
          onClick={() => onChange(tab.key)}>{tab.label}</button>
      ))}
    </div>
  );
}
