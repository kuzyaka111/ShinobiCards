export const THEMES = [
  { value: 'light', label: 'Светлая', kanji: '忍', note: 'Классика', colors: ['#f6efe1', '#f2c94c', '#2f6b4f'] },
  { value: 'dark', label: 'Тёмная', kanji: '忍', note: 'Ночная', colors: ['#1d1915', '#c9a227', '#7fc08e'] },
  { value: 'akatsuki', label: 'Акацуки', kanji: '暁', note: 'Красные облака', colors: ['#0e0b0c', '#b3122b', '#e0b44a'] },
  { value: 'sand', label: 'Песок', kanji: '砂', note: 'Сунагакуре', colors: ['#ead6ad', '#d08a3c', '#a4531f'] },
  { value: 'leaf', label: 'Лист', kanji: '木', note: 'Коноха', colors: ['#e3eed3', '#f0b43c', '#2f7a3a'] },
  { value: 'stone', label: 'Скала', kanji: '岩', note: 'Ивагакуре', colors: ['#d6d0c6', '#a69c8c', '#7a5a32'] },
  { value: 'cloud', label: 'Облако', kanji: '雲', note: 'Кумогакуре', colors: ['#dfe8f2', '#f2cd4a', '#2f6fb0'] },
  { value: 'mist', label: 'Туман', kanji: '霧', note: 'Киригакуре', colors: ['#d3dfe0', '#8fb5b8', '#2f7b80'] },
] as const;

export type Theme = (typeof THEMES)[number]['value'];

export function isTheme(value: unknown): value is Theme {
  return THEMES.some((theme) => theme.value === value);
}
