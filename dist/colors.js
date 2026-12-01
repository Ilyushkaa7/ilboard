export const BURGUNDY = '#800020';
export const COLOR_PRESETS = [
  ['Синий', '#2563eb'], ['Голубой', '#06b6d4'], ['Зелёный', '#22c55e'],
  ['Жёлтый', '#eab308'], ['Оранжевый', '#f97316'], ['Красный', '#ef4444'],
  ['Burgundy', BURGUNDY], ['Розовый', '#ec4899'], ['Фиолетовый', '#8b5cf6'],
  ['Белый', '#ffffff'], ['Серый', '#64748b'], ['Чёрный', '#111827'],
];
export function resolveColor(value) {
  if (typeof value !== 'string') return null;
  const color = value.trim();
  if (color.toLowerCase() === 'burgundy') return BURGUNDY;
  if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(color)) return color;
  return typeof CSS !== 'undefined' && CSS.supports('color', color) ? color : null;
}
export function normalizeColor(value) { return resolveColor(value) || '#2563eb'; }
