const amounts = new Intl.NumberFormat('fr-MA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function money(cents: number) {
  return amounts.format(cents / 100) + ' MAD';
}

export function parseAmount(text: string) {
  const cleaned = text.trim();
  if (!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(cleaned)) return 0;
  const [whole, decimal = ''] = cleaned.split(/[.,]/);
  return Number(whole) * 100 + Number(decimal.padEnd(2, '0'));
}
