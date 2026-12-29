// Nobody types at a booth. You get a name and a pot, so there is nothing rude to moderate
// and nothing personal to store.
const FIRST = ['Bold', 'Brisk', 'Calm', 'Clever', 'Cosmic', 'Crafty', 'Daring', 'Dusty', 'Early', 'Electric', 'Fancy', 'Fierce', 'Frosty', 'Giant', 'Golden', 'Grumpy', 'Happy', 'Humble', 'Jolly', 'Keen', 'Lucky', 'Mighty', 'Midnight', 'Nimble', 'Noble', 'Patient', 'Quick', 'Quiet', 'Rapid', 'Restless', 'Royal', 'Silent', 'Sleepy', 'Sly', 'Stormy', 'Sunny', 'Swift', 'Tiny', 'Velvet', 'Wild'];
const PLANT = ['Acorn', 'Agave', 'Aloe', 'Basil', 'Birch', 'Bramble', 'Cactus', 'Clover', 'Daisy', 'Fennel', 'Fern', 'Fig', 'Ginger', 'Hazel', 'Heather', 'Holly', 'Iris', 'Ivy', 'Juniper', 'Lily', 'Lotus', 'Maple', 'Mint', 'Moss', 'Nettle', 'Oak', 'Olive', 'Orchid', 'Peony', 'Pine', 'Poppy', 'Rose', 'Rowan', 'Sage', 'Sorrel', 'Thistle', 'Thyme', 'Tulip', 'Willow', 'Yarrow'];

export function newName(taken = new Set(), random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  for (let i = 0; i < 50; i++) { const name = `${pick(FIRST)} ${pick(PLANT)}`; if (!taken.has(name)) return name; }
  let n = 2; const name = `${pick(FIRST)} ${pick(PLANT)}`;
  while (taken.has(`${name} ${n}`)) n++;
  return `${name} ${n}`;
}

// Every name gets its own pot, drawn from the letters in it.
export function potIcon(name, size = 32) {
  let h = 2166136261; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const pick = (list, shift) => list[(h >>> shift) % list.length];
  const [base, dark, light] = pick([['#d9683a', '#a8451f', '#f08a55'], ['#1f8f8a', '#11605d', '#3dbdb4'], ['#c98b52', '#8d5a30', '#e2aa70'], ['#a63a62', '#6f2140', '#d1557f'], ['#5a6fb8', '#36478a', '#8398dd'], ['#d8c39a', '#a48c5e', '#f1e2c0']], 2);
  const leaf = pick(['#5fae4a', '#4f9e57', '#8fb544'], 7), petal = pick(['#ff6f91', '#ffc53d', '#fff1d6', '#ff8a4c'], 11);
  const plant = [
    `<path fill="${leaf}" d="M7 2h2v4H7zM4 2h3v2H4zM9 1h3v2H9z"/>`,
    `<path fill="${leaf}" d="M6 1h4v5H6zM4 2h2v2H4zM10 3h2v2h-2z"/><path fill="${petal}" d="M7 0h2v1H7z"/>`,
    `<path fill="${leaf}" d="M7 4h2v2H7z"/><path fill="${petal}" d="M5 1h6v2H5zM7 0h2v4H7z"/>`,
    `<path fill="${leaf}" d="M4 3h8v3H4zM6 1h4v2H6z"/><path fill="${petal}" d="M6 3h1v1H6zM9 2h1v1H9z"/>`,
  ][(h >>> 15) % 4];
  const band = (h >>> 19) % 2 ? `<path fill="${petal}" opacity=".85" d="M4 11h8v1H4z"/>` : '';
  return `<svg class="pot" width="${size}" height="${size}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${plant}<path fill="${light}" d="M2 6h12v2H2z"/><path fill="${base}" d="M3 8h10v4H3zM4 12h8v3H4z"/><path fill="${dark}" d="M11 8h2v4h-1v3h-2v-3h1z"/>${band}</svg>`;
}
