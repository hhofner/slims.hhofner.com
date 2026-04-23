// Town map data
// Legend:
// 0 = grass, 1 = path, 2 = tree, 3 = house-about (door), 4 = house-blog (door),
// 5 = house-projects (door), 6 = water, 7 = fence, 8 = wall (house body),
// 9 = roof, 10 = flowers, 11 = sign

export const TILE_SIZE = 16;
export const MAP_WIDTH = 20;
export const MAP_HEIGHT = 15;

// Each house has: roof row on top, wall row middle, door in wall row
export const townMap: number[][] = [
  [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
  [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2],
  [2, 0, 0, 9, 9, 9, 0, 0, 0, 0, 0, 0, 0, 9, 9, 9, 0, 0, 0, 2],
  [2, 0, 0, 8, 3, 8, 0, 0, 0, 0, 0, 0, 0, 8, 4, 8, 0, 0, 0, 2],
  [2, 0, 0, 0, 1, 0, 0, 0, 10, 0, 0, 10, 0, 0, 1, 0, 0, 0, 0, 2],
  [2, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2],
  [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
  [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2],
  [2, 0, 0, 11, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 11, 0, 0, 2],
  [2, 0, 0, 0, 0, 0, 10, 0, 10, 0, 0, 0, 10, 0, 10, 0, 0, 0, 2],
  [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2],
  [2, 6, 6, 6, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 6, 6, 6, 2],
  [2, 6, 6, 6, 6, 0, 0, 10, 0, 0, 0, 0, 10, 0, 0, 6, 6, 6, 6, 2],
  [2, 6, 6, 6, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 6, 6, 6, 2],
  [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
];

// Tiles the player can walk on
export const WALKABLE = new Set([0, 1, 3, 4, 5, 10]);

// Tiles that trigger interactions
export const DOORS: Record<string, { tile: number; label: string; contentKey: string }> = {
  "about": { tile: 3, label: "ABOUT ME", contentKey: "about" },
  "blog": { tile: 4, label: "BLOG", contentKey: "blog" },
};

// Sign positions and their messages
export const SIGNS: { x: number; y: number; message: string }[] = [
  { x: 3, y: 8, message: "Welcome to Henry's Town!\nUse arrow keys to move.\nPress ENTER near a door." },
  { x: 16, y: 8, message: "Recently listening to:\nRadiohead - In Rainbows\nBlack Country New Road\nIchiko Aoba - Windswept Adan" },
];
