// Device-local presentation only. Never put financial data in these preferences.
export const COLOUR_STORAGE_KEY = "raas_paisa_colour_v1";
export const MODE_STORAGE_KEY = "raas_paisa_theme_v1";
export const COLOUR_OPTIONS = [
  { value: "green", label: "Green", swatch: "#176b52" },
  { value: "blue", label: "Blue", swatch: "#245fa5" },
  { value: "purple", label: "Purple", swatch: "#694298" },
  { value: "amber", label: "Amber", swatch: "#8a570f" },
] as const;
export type ColourTheme = (typeof COLOUR_OPTIONS)[number]["value"];
// Stable shared order keeps the pre-paint script small and exactly aligned with
// the mounted provider. Warning/danger/status tokens deliberately are not here.
const KEYS = [
  "background",
  "foreground",
  "surface",
  "surface-subtle",
  "surface-tint",
  "text-strong",
  "text-muted",
  "line",
  "mint",
  "green",
  "green-dark",
  "accent-text",
  "focus-ring",
  "chart-income",
  "chart-expense",
  "chart-track",
  "chart-current",
  "hero",
  "placeholder",
  "chart-category",
] as const;
const PALETTES: Record<ColourTheme, { light: string[]; dark: string[] }> = {
  green: {
    light: [
      "#f8faf8",
      "#202b27",
      "#ffffff",
      "#fbfcfa",
      "#eaf3e9",
      "#233b30",
      "#53634e",
      "#e9ede8",
      "#eaf3e9",
      "#176b52",
      "#15533f",
      "#176b52",
      "#176b52",
      "#267d62",
      "#d4e5d6",
      "#eef1ec",
      "#176b52",
      "#215f48",
      "#53634e",
      "#bad4a8",
    ],
    dark: [
      "#101a16",
      "#e2eae4",
      "#18251f",
      "#1b2922",
      "#24372b",
      "#eff5ef",
      "#b2c2b0",
      "#3b4d40",
      "#263d2e",
      "#176b52",
      "#15533f",
      "#8bd6b0",
      "#8bd6b0",
      "#54b691",
      "#b9cfb7",
      "#334438",
      "#70d1ac",
      "#215f48",
      "#9aaf9b",
      "#bad4a8",
    ],
  },
  blue: {
    light: [
      "#f5f8fc",
      "#243246",
      "#ffffff",
      "#f7faff",
      "#e7eff9",
      "#21334d",
      "#4e6078",
      "#dce4ee",
      "#e7eff9",
      "#245fa5",
      "#194b88",
      "#245fa5",
      "#245fa5",
      "#3473b6",
      "#b7d1ef",
      "#e3ebf6",
      "#245fa5",
      "#214f83",
      "#4e6078",
      "#87b6e4",
    ],
    dark: [
      "#111923",
      "#e0e9f5",
      "#192638",
      "#1d2d43",
      "#22354e",
      "#eef5ff",
      "#b6c6dd",
      "#3c526e",
      "#243c59",
      "#245fa5",
      "#194b88",
      "#95c8ff",
      "#95c8ff",
      "#68a9ed",
      "#b6d2f3",
      "#324962",
      "#91c8ff",
      "#214f83",
      "#a9bed9",
      "#87b6e4",
    ],
  },
  purple: {
    light: [
      "#f9f6fc",
      "#342a41",
      "#ffffff",
      "#fcf9ff",
      "#eee7f6",
      "#372646",
      "#645570",
      "#e4ddec",
      "#eee7f6",
      "#694298",
      "#523176",
      "#694298",
      "#694298",
      "#8054ad",
      "#d5c1e9",
      "#eee6f5",
      "#694298",
      "#563777",
      "#645570",
      "#c0a2dc",
    ],
    dark: [
      "#1b1523",
      "#ece3f5",
      "#281f34",
      "#30263d",
      "#382b48",
      "#f7eeff",
      "#cfc0de",
      "#5b486d",
      "#3c2c50",
      "#694298",
      "#523176",
      "#d0b5ff",
      "#d0b5ff",
      "#b58be3",
      "#d9c7ee",
      "#4b385c",
      "#d1b5ff",
      "#563777",
      "#beaccf",
      "#c0a2dc",
    ],
  },
  amber: {
    light: [
      "#fcf8f0",
      "#403322",
      "#fffdf7",
      "#fcf8ef",
      "#f5ead7",
      "#47331b",
      "#705c3c",
      "#e9dfce",
      "#f5ead7",
      "#8a570f",
      "#70450f",
      "#8a570f",
      "#8a570f",
      "#a66b1c",
      "#e7c998",
      "#f1e6d3",
      "#8a570f",
      "#70450f",
      "#705c3c",
      "#d9b77c",
    ],
    dark: [
      "#211b12",
      "#f0e7d8",
      "#2c2419",
      "#342a1d",
      "#40321f",
      "#fff2df",
      "#d0c2a7",
      "#675238",
      "#49371f",
      "#8a570f",
      "#70450f",
      "#f4ca80",
      "#f4ca80",
      "#dba855",
      "#e9cfa3",
      "#53422b",
      "#f4ca80",
      "#70450f",
      "#c7b491",
      "#d9b77c",
    ],
  },
};
export function normaliseColour(value: unknown): ColourTheme {
  return COLOUR_OPTIONS.some((option) => option.value === value)
    ? (value as ColourTheme)
    : "green";
}
export function colourTokens(colour: ColourTheme, dark: boolean) {
  const row = PALETTES[normaliseColour(colour)][dark ? "dark" : "light"];
  return Object.fromEntries(KEYS.map((key, i) => [`--${key}`, row[i]]));
}
export function applyColour(colour: ColourTheme, dark: boolean) {
  const root = document.documentElement;
  const tokens = colourTokens(colour, dark);
  for (const [key, value] of Object.entries(tokens))
    root.style.setProperty(key, value);
  root.style.setProperty("--muted", tokens["--text-muted"]);
  root.style.setProperty("--focus-shadow", tokens["--focus-ring"] + "24");
  root.dataset.colour = colour;
  document
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    .forEach((meta) => {
      meta.content = tokens["--background"];
    });
}
// Runs before the document paints. No eval, network, private data or storage
// writes. Reads can be denied: in that case Green/System remains usable.
export const COLOUR_BOOTSTRAP = `(()=>{var p=${JSON.stringify(PALETTES)},k=${JSON.stringify(KEYS)},c='green',m='system';try{c=localStorage.getItem('${COLOUR_STORAGE_KEY}')||c;m=localStorage.getItem('${MODE_STORAGE_KEY}')||m}catch{}if(!Object.prototype.hasOwnProperty.call(p,c))c='green';var d=m==='dark'||(m!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches),r=document.documentElement,a=p[c][d?'dark':'light'];k.forEach((n,i)=>r.style.setProperty('--'+n,a[i]));r.style.setProperty('--muted',a[6]);r.style.setProperty('--focus-shadow',a[12]+'24');r.dataset.colour=c;document.querySelectorAll('meta[name="theme-color"]').forEach(e=>e.content=a[0])})();`;
