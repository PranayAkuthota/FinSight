export function formatCurrency(amount, options = {}) {
  const { showSign = false, decimals = 2 } = options;
  const num = Number(amount || 0);
  const abs = Math.abs(num);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (num < 0) return `-$${formatted}`;
  if (showSign && num > 0) return `+$${formatted}`;
  return `$${formatted}`;
}

export function formatCompactCurrency(amount) {
  const num = Number(amount || 0);
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  return `${sign}$${abs.toFixed(0)}`;
}

export function formatMonthLabel(ym) {
  if (!ym || !ym.includes('-')) return ym;
  const [year, month] = ym.split('-');
  const d = new Date(Number(year), Number(month) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'FS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

// Restrained, editorial financial palette (no neon/AI-rainbow colors)
export const CHART_COLORS = [
  '#18181B', // zinc-900
  '#059669', // emerald-600
  '#52525B', // zinc-600
  '#0284C7', // sky-600
  '#D97706', // amber-600
  '#71717A', // zinc-500
  '#A1A1AA', // zinc-400
  '#3F3F46', // zinc-700
];

export const TOOLTIP_STYLE = {
  backgroundColor: '#18181B',
  border: '1px solid #27272A',
  borderRadius: '8px',
  color: '#FAFAFA',
  fontSize: '12px',
  boxShadow: '0 8px 24px -6px rgba(0,0,0,0.3)',
};
