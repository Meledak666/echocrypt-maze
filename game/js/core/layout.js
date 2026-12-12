// Fixed 1280x720 stage layout: maze board on the left, HUD sidebar on the right.
export const STAGE = { width: 1280, height: 720 };
export const BOARD = { x: 22, y: 62, width: 862, height: 600 };
export const SIDEBAR = { x: 902, y: 62, width: 356, height: 600 };
export const TOPBAR = { x: 22, y: 14, width: 1236, height: 38 };
export const FOOTER = { x: 22, y: 672, width: 1236, height: 34 };

/** Pixel size and origin of one maze tile, centred inside the board rectangle. */
export function tileGeometry(maze) {
  const tile = Math.floor(Math.min(BOARD.width / maze.width, BOARD.height / maze.height));
  return {
    tile,
    originX: BOARD.x + Math.floor((BOARD.width - tile * maze.width) / 2),
    originY: BOARD.y + Math.floor((BOARD.height - tile * maze.height) / 2),
  };
}

/** Centre pixel of tile (x, y) under a geometry from tileGeometry. */
export function tileCentre(geo, x, y) {
  return { px: geo.originX + (x + 0.5) * geo.tile, py: geo.originY + (y + 0.5) * geo.tile };
}
