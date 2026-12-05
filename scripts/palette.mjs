// Two themes, one per GitHub colour mode, both from Tokyo Night
// (https://github.com/folke/tokyonight.nvim): "night" for dark pages and "day"
// for light ones. One addition: Claude's orange, the colour of the mascot.
//
// Colours used for lettering must reach 4.5:1 on the panel (check.mjs measures
// it), so a few were moved along their own hue until they did; each is marked.

const dark = {
  bg: '#1a1b26',
  bgDark: '#16161e',
  line: '#292e42',
  dim: '#3b4261',
  comment: '#565f89',
  muted: '#8690bd', // dark5, lifted
  fg: '#c0caf5',
  blue: '#7aa2f7',
  cyan: '#7dcfff',
  purple: '#bb9af7',
  green: '#9ece6a',
  yellow: '#e0af68',
  orange: '#ff9e64',
  red: '#f7768e',
  claude: '#d97757', // the mascot, and large fills
  ink: '#d97757', // the same orange where it is lettering, an icon or a thin line

  // ---- how light behaves on this panel
  eye: '#16161e', // the mascot's eyes
  botEye: '#16161e', // the companions' eyes
  ground: '#1f2335', // an empty day in the city
  roof: ['#6b3f2f', '#a85c41', '#d97757', '#ffb890'], // quiet day to busy day
  wall: { to: '#000000', left: 0.66, right: 0.44 }, // how far the walls keep the roof's colour
  lid: '#bfe9ff', // the glint on a roof
  beam: '#7dcfff', // the curtain of light
  name: ['#d97757', '#ff9e64', '#e0af68'], // the dot-matrix name, left to right
  halo: true, // lit dots glow
  gleam: { colour: '#fff', strength: 0.55 }, // the one gleam that crosses the name
};

// On a light page dark things are the lit ones: the busiest day is the deepest
// roof, the gleam is a deeper orange, and nothing glows.
const light = {
  bg: '#f1f2f7', // day's background, lightened to sit on a white page
  bgDark: '#e6e8f1',
  line: '#d0d4e3',
  dim: '#a8aecb',
  comment: '#848cb5',
  muted: '#636b94', // dark5, deepened
  fg: '#343b58',
  blue: '#1769da', // deepened
  cyan: '#007197',
  purple: '#7847bd',
  green: '#587539',
  yellow: '#8f5e15', // from Tokyo Night Light: day's yellow is too faint for lettering
  orange: '#a95800', // deepened
  red: '#d80a46', // deepened
  claude: '#d97757',
  ink: '#b74c29', // Claude's orange, deepened

  eye: '#16161e',
  botEye: '#f1f2f7',
  ground: '#e0e3ee',
  roof: ['#f5c6ad', '#ea9d7b', '#d97757', '#a23f1c'],
  wall: { to: '#5c200d', left: 0.76, right: 0.54 },
  lid: '#ffffff',
  beam: '#07879d',
  name: ['#b74c29', '#d66b48', '#c07922'], // each at least 3:1 on the panel
  halo: false,
  gleam: { colour: '#4a1206', strength: 0.85 },
};

export const THEMES = { dark, light };

// The palette in use. Every panel reads it while it draws, so a panel drawn
// after setTheme('light') comes out light.
export const C = { ...dark };
export function setTheme(name) {
  if (!THEMES[name]) throw new Error(`No theme called ${name}`);
  Object.assign(C, THEMES[name]);
}

// The keys that colour lettering.
export const LETTERING = ['fg', 'muted', 'blue', 'cyan', 'purple', 'green', 'yellow', 'orange', 'red', 'ink'];

// WCAG 2 contrast ratio between two #RRGGBB colours.
export function contrast(a, b) {
  const lum = (hex) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
