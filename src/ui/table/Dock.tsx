export interface Action { icon: string; label: string; onClick: () => void; big?: boolean; small?: boolean }

export function Dock({ actions }: { actions: Action[] }) {
  return (
    <nav className="dock">
      {actions.map((a) => (
        <button key={a.label} className={a.big ? 'main big' : a.small ? 'small' : ''} onClick={a.onClick}>
          <span>{a.icon}</span>{a.label}
        </button>
      ))}
    </nav>
  );
}
