import logo from '../assets/logo-gold.png';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? 'brand-compact' : ''}`}>
      <div className="brand-mark">
        <img src={logo} alt="شعار Malines ECC Utils" />
      </div>
      <div className="brand-copy">
        <strong>MALINES</strong>
        <span>ECC UTILS</span>
      </div>
    </div>
  );
}
