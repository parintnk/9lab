// Thin-line icons from the prototype (24px grid, 1.4 stroke). Decorative: the button around each one carries the aria-label.
const base = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.4, "aria-hidden": true } as const;

export const MenuIcon = () => <svg {...base}><path d="M3 6h18M3 12h18M3 18h18" /></svg>;
export const CloseIcon = () => <svg {...base}><path d="M6 6l12 12M18 6L6 18" /></svg>;
export const UserIcon = ({ className }: { className?: string }) => <svg {...base} className={className}><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6" /></svg>;
export const BagIcon = () => <svg {...base}><path d="M5 8h14l-1 13H6L5 8z" /><path d="M9 8V6a3 3 0 016 0v2" /></svg>;
export const SearchIcon = ({ className }: { className?: string }) => <svg {...base} className={className}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>;
export const ChevronRight = () => <svg {...base} width={16} height={16}><path d="M9 6l6 6-6 6" /></svg>;
export const ChevronLeft = () => <svg {...base} width={16} height={16}><path d="M15 6l-6 6 6 6" /></svg>;
