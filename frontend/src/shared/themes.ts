// The colour themes a user can choose. Screen colours are in theme.css; these are the day colours,
// used for the picker swatches, the phone's address bar and printed documents.
export type Accent = 'blue' | 'navy' | 'indigo';

export const THEMES: { key: Accent; name: string; hint: string; brand: string; accent: string; background: string; font: string }[] = [
  { key: 'blue', name: 'Deep Blue', hint: 'Clear banking look', brand: '#1d4ed8', accent: '#1d4ed8', background: '#e3eaf5', font: 'Inter Variable' },
  { key: 'navy', name: 'Navy and Gold', hint: 'Formal and premium', brand: '#1e3a5f', accent: '#b7791f', background: '#e8eaef', font: 'Source Serif 4 Variable' },
  { key: 'indigo', name: 'Indigo', hint: 'Lively and modern', brand: '#4338ca', accent: '#4338ca', background: '#e9e8f6', font: 'Nunito Variable' },
];

export const savedAccent = (): Accent => THEMES.find((x) => x.key === localStorage.getItem('lsf_accent'))?.key ?? 'blue';

export function applyAccent(accent: Accent) {
  localStorage.setItem('lsf_accent', accent);
  document.documentElement.setAttribute('data-accent', accent);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEMES.find((x) => x.key === accent)!.brand);
}

/** Heading colour of PDFs and printouts. Documents are always on white. */
export const documentColour = () => THEMES.find((x) => x.key === savedAccent())!.brand;
