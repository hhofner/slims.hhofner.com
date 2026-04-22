import { useEffect, useRef, useState } from "react";
import { townMap, MAP_WIDTH, MAP_HEIGHT, TILE_SIZE, WALKABLE, DOORS, SIGNS } from "../game/maps/town";
import { gameContent, type PageContent, type BlogPostData } from "../game/content";

// GBC-inspired palette
const COLORS = {
  grass: "#58a828",
  grassDark: "#489020",
  path: "#c8b878",
  pathDark: "#b0a060",
  tree: "#206818",
  treeTrunk: "#885830",
  water: "#3890f8",
  waterDark: "#2070d0",
  houseWall: "#d0a870",
  houseDoor: "#804020",
  houseRoof: "#c03030",
  roofDark: "#901818",
  fence: "#a08050",
  white: "#f8f8f8",
  black: "#081820",
  flower1: "#f85888",
  flower2: "#f8d848",
  sign: "#c0a060",
  signPost: "#705030",
  uiBox: "#f8f0d0",
  uiBorder: "#404040",
};

const CANVAS_WIDTH = 480;
const CANVAS_HEIGHT = 432;
const PLAYER_SIZE = 14;
const MOVE_SPEED = 2;
const SPRITE_FRAME_TIME = 150;
const SCALE = CANVAS_WIDTH / (MAP_WIDTH * TILE_SIZE); // 1.5

type Direction = "up" | "down" | "left" | "right";
type GameState = "overworld" | "dialogue" | "content" | "blogList" | "blogPost" | "transition";

interface Player {
  x: number;
  y: number;
  dir: Direction;
  frame: number;
  moving: boolean;
}

interface Props {
  blogPosts: BlogPostData[];
}

export default function GameBoy({ blogPosts }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameStateRef = useRef<GameState>("overworld");
  const [uiState, setUiState] = useState<GameState>("overworld");
  const playerRef = useRef<Player>({
    x: 9 * TILE_SIZE + 1,
    y: 7 * TILE_SIZE + 1,
    dir: "down",
    frame: 0,
    moving: false,
  });
  const keysRef = useRef<Set<string>>(new Set());
  const dialogueRef = useRef<string>("");
  const contentRef = useRef<PageContent | null>(null);
  const contentScrollRef = useRef<number>(0);
  const frameCountRef = useRef<number>(0);
  const transitionRef = useRef<{ alpha: number; target: GameState; contentKey?: string; zoomScale: number; zoomX: number; zoomY: number }>({
    alpha: 0, target: "overworld", zoomScale: 1, zoomX: 0, zoomY: 0,
  });
  const animFrameRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number>(0);
  const blogCursorRef = useRef<number>(0);
  const blogScrollRef = useRef<number>(0);
  const [selectedPostIndex, setSelectedPostIndex] = useState<number>(-1);
  const blogPostOverlayRef = useRef<HTMLDivElement>(null);

  // Mobile controls
  const [mobileDir, setMobileDir] = useState<Direction | null>(null);
  const mobileDirRef = useRef<Direction | null>(null);
  const mobileActionRef = useRef<boolean>(false);

  useEffect(() => { mobileDirRef.current = mobileDir; }, [mobileDir]);

  // Sync game state to React state for HTML overlay
  const syncUiState = (state: GameState) => {
    gameStateRef.current = state;
    setUiState(state);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;

    function drawGrass(ctx: CanvasRenderingContext2D, px: number, py: number) {
      ctx.fillStyle = COLORS.grass;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = COLORS.grassDark;
      ctx.fillRect(px + 3, py + 4, 2, 2);
      ctx.fillRect(px + 10, py + 8, 2, 2);
      ctx.fillRect(px + 6, py + 12, 2, 2);
    }
    function drawPath(ctx: CanvasRenderingContext2D, px: number, py: number) {
      ctx.fillStyle = COLORS.path;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = COLORS.pathDark;
      ctx.fillRect(px + 2, py + 5, 1, 1);
      ctx.fillRect(px + 9, py + 10, 1, 1);
      ctx.fillRect(px + 13, py + 3, 1, 1);
    }
    function drawTree(ctx: CanvasRenderingContext2D, px: number, py: number) {
      ctx.fillStyle = COLORS.grass;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = COLORS.treeTrunk;
      ctx.fillRect(px + 6, py + 10, 4, 6);
      ctx.fillStyle = COLORS.tree;
      ctx.fillRect(px + 2, py + 1, 12, 10);
      ctx.fillRect(px + 4, py + 0, 8, 12);
      ctx.fillStyle = COLORS.grass;
      ctx.fillRect(px + 5, py + 2, 3, 2);
    }
    function drawWall(ctx: CanvasRenderingContext2D, px: number, py: number) {
      ctx.fillStyle = COLORS.houseWall;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = COLORS.waterDark;
      ctx.fillRect(px + 5, py + 4, 6, 5);
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(px + 6, py + 5, 4, 3);
    }
    function drawDoor(ctx: CanvasRenderingContext2D, px: number, py: number) {
      ctx.fillStyle = COLORS.houseWall;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = COLORS.houseDoor;
      ctx.fillRect(px + 4, py + 3, 8, 13);
      ctx.fillStyle = COLORS.path;
      ctx.fillRect(px + 5, py + 4, 6, 11);
      ctx.fillStyle = COLORS.flower2;
      ctx.fillRect(px + 9, py + 9, 2, 2);
    }
    function drawRoof(ctx: CanvasRenderingContext2D, px: number, py: number) {
      ctx.fillStyle = COLORS.grass;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = COLORS.houseRoof;
      ctx.fillRect(px, py + 2, TILE_SIZE, 14);
      ctx.fillStyle = COLORS.roofDark;
      ctx.fillRect(px, py + 2, TILE_SIZE, 3);
    }
    function drawWater(ctx: CanvasRenderingContext2D, px: number, py: number) {
      const t = frameCountRef.current;
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = COLORS.waterDark;
      const off = (Math.floor(t / 30) % 4) * 2;
      ctx.fillRect(px + ((off + 2) % 16), py + 3, 4, 1);
      ctx.fillRect(px + ((off + 8) % 16), py + 9, 4, 1);
      ctx.fillRect(px + ((off + 5) % 16), py + 13, 3, 1);
    }
    function drawFlower(ctx: CanvasRenderingContext2D, px: number, py: number) {
      ctx.fillStyle = COLORS.grass;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = COLORS.flower1;
      ctx.fillRect(px + 4, py + 3, 3, 3);
      ctx.fillStyle = COLORS.flower2;
      ctx.fillRect(px + 10, py + 8, 3, 3);
      ctx.fillStyle = COLORS.white;
      ctx.fillRect(px + 5, py + 4, 1, 1);
      ctx.fillRect(px + 11, py + 9, 1, 1);
    }
    function drawSign(ctx: CanvasRenderingContext2D, px: number, py: number) {
      ctx.fillStyle = COLORS.grass;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = COLORS.signPost;
      ctx.fillRect(px + 7, py + 8, 2, 8);
      ctx.fillStyle = COLORS.sign;
      ctx.fillRect(px + 3, py + 3, 10, 7);
      ctx.fillStyle = COLORS.signPost;
      ctx.fillRect(px + 4, py + 5, 8, 1);
      ctx.fillRect(px + 4, py + 7, 8, 1);
    }

    function drawTile(ctx: CanvasRenderingContext2D, tile: number, px: number, py: number) {
      switch (tile) {
        case 0: drawGrass(ctx, px, py); break;
        case 1: drawPath(ctx, px, py); break;
        case 2: drawTree(ctx, px, py); break;
        case 3: case 4: case 5: drawDoor(ctx, px, py); break;
        case 6: drawWater(ctx, px, py); break;
        case 7: drawFlower(ctx, px, py); break;
        case 8: drawWall(ctx, px, py); break;
        case 9: drawRoof(ctx, px, py); break;
        case 10: drawFlower(ctx, px, py); break;
        case 11: drawSign(ctx, px, py); break;
        default: drawGrass(ctx, px, py);
      }
    }

    function drawPlayer(ctx: CanvasRenderingContext2D, player: Player) {
      const px = player.x;
      const py = player.y;
      const f = player.frame;
      const bobY = player.moving ? (f % 2 === 0 ? -1 : 0) : 0;
      ctx.fillStyle = "rgba(0,0,0,0.2)";
      ctx.fillRect(px + 1, py + PLAYER_SIZE - 2, PLAYER_SIZE - 2, 3);
      ctx.fillStyle = "#3060c0";
      ctx.fillRect(px + 3, py + 6 + bobY, 8, 7);
      ctx.fillStyle = "#f8c870";
      ctx.fillRect(px + 3, py + 1 + bobY, 8, 6);
      ctx.fillStyle = "#503020";
      ctx.fillRect(px + 3, py + 0 + bobY, 8, 3);
      ctx.fillStyle = COLORS.black;
      if (player.dir === "down") {
        ctx.fillRect(px + 4, py + 4 + bobY, 2, 2);
        ctx.fillRect(px + 8, py + 4 + bobY, 2, 2);
      } else if (player.dir === "up") {
        ctx.fillStyle = "#503020";
        ctx.fillRect(px + 3, py + 1 + bobY, 8, 5);
      } else if (player.dir === "left") {
        ctx.fillRect(px + 3, py + 4 + bobY, 2, 2);
      } else {
        ctx.fillRect(px + 9, py + 4 + bobY, 2, 2);
      }
      ctx.fillStyle = "#204080";
      const legOff = player.moving ? (f % 2 === 0 ? 1 : -1) : 0;
      ctx.fillRect(px + 4, py + 12 + bobY, 3, 3);
      ctx.fillRect(px + 7 + legOff, py + 12 + bobY, 3, 3);
      ctx.fillStyle = "#c03030";
      ctx.fillRect(px + 4, py + 14 + bobY, 3, 2);
      ctx.fillRect(px + 7 + legOff, py + 14 + bobY, 3, 2);
    }

    function drawMap(ctx: CanvasRenderingContext2D) {
      for (let y = 0; y < MAP_HEIGHT; y++) {
        for (let x = 0; x < MAP_WIDTH; x++) {
          drawTile(ctx, townMap[y][x], x * TILE_SIZE, y * TILE_SIZE);
        }
      }
    }

    function drawDialogue(ctx: CanvasRenderingContext2D, text: string) {
      const boxY = CANVAS_HEIGHT / SCALE - 80;
      const boxH = 72;
      ctx.fillStyle = COLORS.uiBox;
      ctx.fillRect(8, boxY, CANVAS_WIDTH / SCALE - 16, boxH);
      ctx.strokeStyle = COLORS.uiBorder;
      ctx.lineWidth = 2;
      ctx.strokeRect(8, boxY, CANVAS_WIDTH / SCALE - 16, boxH);
      ctx.fillStyle = COLORS.black;
      ctx.font = "16px m6x11, monospace";
      const lines = text.split("\n");
      lines.forEach((line, i) => {
        ctx.fillText(line, 18, boxY + 20 + i * 18);
      });
      if (Math.floor(frameCountRef.current / 20) % 2 === 0) {
        ctx.fillText("v", CANVAS_WIDTH / SCALE - 28, boxY + boxH - 8);
      }
    }

    function drawContent(ctx: CanvasRenderingContext2D, content: PageContent) {
      const W = CANVAS_WIDTH / SCALE;
      const H = CANVAS_HEIGHT / SCALE;
      ctx.fillStyle = COLORS.uiBox;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = COLORS.houseRoof;
      ctx.fillRect(0, 0, W, 28);
      ctx.fillStyle = COLORS.white;
      ctx.font = "20px m6x11, monospace";
      ctx.fillText(content.title, 10, 20);
      ctx.fillStyle = COLORS.black;
      ctx.font = "16px m6x11, monospace";
      const scroll = contentScrollRef.current;
      let y = 44 - scroll;
      const maxWidth = W - 28;
      content.sections.forEach((section) => {
        if (section.heading) {
          ctx.fillStyle = COLORS.houseRoof;
          ctx.font = "18px m6x11, monospace";
          y += 8;
          if (y > 28 && y < H - 24) ctx.fillText(section.heading, 14, y);
          y += 20;
          ctx.fillStyle = COLORS.black;
          ctx.font = "16px m6x11, monospace";
        }
        const words = section.text.split(/(\n| )/);
        let line = "";
        words.forEach((word) => {
          if (word === "\n") {
            if (y > 28 && y < H - 24) ctx.fillText(line, 14, y);
            y += 18;
            line = "";
          } else if (word === " ") {
            line += " ";
          } else {
            const testLine = line + word;
            if (ctx.measureText(testLine).width > maxWidth) {
              if (y > 28 && y < H - 24) ctx.fillText(line, 14, y);
              y += 18;
              line = word;
            } else {
              line = testLine;
            }
          }
        });
        if (line) {
          if (y > 28 && y < H - 24) ctx.fillText(line, 14, y);
          y += 18;
        }
        y += 4;
      });
      ctx.fillStyle = COLORS.uiBox;
      ctx.fillRect(0, H - 22, W, 22);
      ctx.fillStyle = COLORS.uiBorder;
      ctx.fillRect(0, H - 22, W, 1);
      ctx.fillStyle = COLORS.black;
      ctx.font = "12px m6x11, monospace";
      ctx.fillText("ARROWS: Scroll | B: Back", 14, H - 8);
    }

    function drawBlogList(ctx: CanvasRenderingContext2D) {
      const W = CANVAS_WIDTH / SCALE;
      const H = CANVAS_HEIGHT / SCALE;
      ctx.fillStyle = COLORS.uiBox;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = COLORS.houseRoof;
      ctx.fillRect(0, 0, W, 28);
      ctx.fillStyle = COLORS.white;
      ctx.font = "20px m6x11, monospace";
      ctx.fillText("BLOG", 10, 20);

      const cursor = blogCursorRef.current;
      const itemH = 30;
      const startY = 36;
      const scroll = blogScrollRef.current;

      for (let i = 0; i < blogPosts.length; i++) {
        const y = startY + (i - scroll) * itemH;
        if (y < startY - itemH || y > H - 24) continue;
        if (i === cursor) {
          ctx.fillStyle = COLORS.houseRoof;
          ctx.fillRect(6, y, W - 12, itemH - 3);
          ctx.fillStyle = COLORS.white;
        } else {
          ctx.fillStyle = COLORS.black;
        }
        ctx.font = "14px m6x11, monospace";
        if (i === cursor) ctx.fillText(">", 10, y + 13);
        ctx.fillText(blogPosts[i].title, 24, y + 13);
        ctx.font = "11px m6x11, monospace";
        ctx.fillStyle = i === cursor ? "rgba(255,255,255,0.7)" : "#888";
        ctx.fillText(blogPosts[i].date, 24, y + 24);
      }

      ctx.fillStyle = COLORS.uiBox;
      ctx.fillRect(0, H - 22, W, 22);
      ctx.fillStyle = COLORS.uiBorder;
      ctx.fillRect(0, H - 22, W, 1);
      ctx.fillStyle = COLORS.black;
      ctx.font = "12px m6x11, monospace";
      ctx.fillText("UP/DOWN: Select  A: Read  B: Back", 8, H - 8);
    }

    function getTileAt(px: number, py: number): number {
      const tx = Math.floor(px / TILE_SIZE);
      const ty = Math.floor(py / TILE_SIZE);
      if (tx < 0 || tx >= MAP_WIDTH || ty < 0 || ty >= MAP_HEIGHT) return 2;
      return townMap[ty][tx];
    }
    function canMoveTo(x: number, y: number): boolean {
      const margin = 2;
      const points = [
        [x + margin, y + margin],
        [x + PLAYER_SIZE - margin, y + margin],
        [x + margin, y + PLAYER_SIZE - margin],
        [x + PLAYER_SIZE - margin, y + PLAYER_SIZE - margin],
      ];
      return points.every(([px, py]) => WALKABLE.has(getTileAt(px, py)));
    }
    function getFacingTile(player: Player): { x: number; y: number; tile: number } {
      let checkX = player.x + PLAYER_SIZE / 2;
      let checkY = player.y + PLAYER_SIZE / 2;
      switch (player.dir) {
        case "up": checkY -= TILE_SIZE; break;
        case "down": checkY += TILE_SIZE; break;
        case "left": checkX -= TILE_SIZE; break;
        case "right": checkX += TILE_SIZE; break;
      }
      const tx = Math.floor(checkX / TILE_SIZE);
      const ty = Math.floor(checkY / TILE_SIZE);
      return { x: tx, y: ty, tile: getTileAt(checkX, checkY) };
    }

    function interact(player: Player) {
      const facing = getFacingTile(player);
      for (const key of Object.keys(DOORS)) {
        if (facing.tile === DOORS[key].tile) {
          gameStateRef.current = "transition";
          transitionRef.current = {
            alpha: 0, target: "content", contentKey: key,
            zoomScale: 1, zoomX: facing.x * TILE_SIZE + TILE_SIZE / 2, zoomY: facing.y * TILE_SIZE + TILE_SIZE / 2,
          };
          return;
        }
      }
      for (const sign of SIGNS) {
        if (facing.x === sign.x && facing.y === sign.y) {
          dialogueRef.current = sign.message;
          syncUiState("dialogue");
          return;
        }
      }
      const standingTile = getTileAt(player.x + PLAYER_SIZE / 2, player.y + PLAYER_SIZE / 2);
      for (const key of Object.keys(DOORS)) {
        if (standingTile === DOORS[key].tile) {
          gameStateRef.current = "transition";
          transitionRef.current = {
            alpha: 0, target: "content", contentKey: key,
            zoomScale: 1, zoomX: player.x + PLAYER_SIZE / 2, zoomY: player.y + PLAYER_SIZE / 2,
          };
          return;
        }
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      keysRef.current.add(e.key);
      const state = gameStateRef.current;

      if (state === "dialogue") {
        if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
          syncUiState("overworld");
        }
      } else if (state === "content") {
        if (e.key === "Escape" || e.key === "b" || e.key === "B") {
          gameStateRef.current = "transition";
          transitionRef.current = { alpha: 0, target: "overworld", zoomScale: 1, zoomX: 0, zoomY: 0 };
          contentScrollRef.current = 0;
        }
        if (e.key === "ArrowDown") contentScrollRef.current = Math.max(0, contentScrollRef.current + 8);
        if (e.key === "ArrowUp") contentScrollRef.current = Math.max(0, contentScrollRef.current - 8);
      } else if (state === "blogList") {
        if (e.key === "ArrowDown") {
          blogCursorRef.current = Math.min(blogPosts.length - 1, blogCursorRef.current + 1);
          const visibleCount = Math.floor((CANVAS_HEIGHT / SCALE - 36 - 22) / 30);
          if (blogCursorRef.current >= blogScrollRef.current + visibleCount) {
            blogScrollRef.current = blogCursorRef.current - visibleCount + 1;
          }
        }
        if (e.key === "ArrowUp") {
          blogCursorRef.current = Math.max(0, blogCursorRef.current - 1);
          if (blogCursorRef.current < blogScrollRef.current) {
            blogScrollRef.current = blogCursorRef.current;
          }
        }
        if (e.key === "Enter" || e.key === " " || e.key === "a" || e.key === "A") {
          setSelectedPostIndex(blogCursorRef.current);
          syncUiState("blogPost");
        }
        if (e.key === "Escape" || e.key === "b" || e.key === "B") {
          gameStateRef.current = "transition";
          transitionRef.current = { alpha: 0, target: "overworld", zoomScale: 1, zoomX: 0, zoomY: 0 };
        }
      } else if (state === "blogPost") {
        if (e.key === "Escape" || e.key === "b" || e.key === "B") {
          syncUiState("blogList");
        }
      } else if (state === "overworld") {
        if (e.key === "Enter" || e.key === " ") {
          interact(playerRef.current);
        }
      }
    }
    function handleKeyUp(e: KeyboardEvent) {
      keysRef.current.delete(e.key);
    }

    function update() {
      if (gameStateRef.current !== "overworld") return;
      const player = playerRef.current;
      const keys = keysRef.current;
      const mDir = mobileDirRef.current;
      let dx = 0, dy = 0;
      if (keys.has("ArrowUp") || mDir === "up") { dy = -MOVE_SPEED; player.dir = "up"; }
      else if (keys.has("ArrowDown") || mDir === "down") { dy = MOVE_SPEED; player.dir = "down"; }
      if (keys.has("ArrowLeft") || mDir === "left") { dx = -MOVE_SPEED; player.dir = "left"; }
      else if (keys.has("ArrowRight") || mDir === "right") { dx = MOVE_SPEED; player.dir = "right"; }
      player.moving = dx !== 0 || dy !== 0;
      if (dx !== 0 && canMoveTo(player.x + dx, player.y)) player.x += dx;
      if (dy !== 0 && canMoveTo(player.x, player.y + dy)) player.y += dy;
      if (player.moving) {
        const now = performance.now();
        if (now - lastFrameTimeRef.current > SPRITE_FRAME_TIME) {
          player.frame = (player.frame + 1) % 4;
          lastFrameTimeRef.current = now;
        }
      } else {
        player.frame = 0;
      }
      if (mobileActionRef.current) {
        mobileActionRef.current = false;
        if (gameStateRef.current === "overworld") interact(player);
      }
    }

    function render() {
      frameCountRef.current++;
      const state = gameStateRef.current;

      // Scale up the canvas for the game world
      ctx.save();
      ctx.scale(SCALE, SCALE);
      ctx.clearRect(0, 0, CANVAS_WIDTH / SCALE, CANVAS_HEIGHT / SCALE);

      if (state === "overworld" || state === "dialogue") {
        drawMap(ctx);
        drawPlayer(ctx, playerRef.current);
        const facing = getFacingTile(playerRef.current);
        for (const key of Object.keys(DOORS)) {
          if (facing.tile === DOORS[key].tile) {
            ctx.font = "12px m6x11, monospace";
            const label = DOORS[key].label;
            const labelW = ctx.measureText(label).width + 10;
            const labelX = facing.x * TILE_SIZE + TILE_SIZE / 2 - labelW / 2;
            ctx.fillStyle = "rgba(0,0,0,0.75)";
            ctx.fillRect(labelX, facing.y * TILE_SIZE - 16, labelW, 14);
            ctx.fillStyle = COLORS.white;
            ctx.fillText(label, labelX + 5, facing.y * TILE_SIZE - 5);
          }
        }
        if (state === "dialogue") drawDialogue(ctx, dialogueRef.current);
      } else if (state === "content") {
        if (contentRef.current) drawContent(ctx, contentRef.current);
      } else if (state === "blogList") {
        drawBlogList(ctx);
      } else if (state === "blogPost") {
        // HTML overlay handles this
      } else if (state === "transition") {
        const t = transitionRef.current;
        t.alpha += 0.04;
        if (t.target === "content") {
          if (t.alpha < 1) {
            t.zoomScale = 1 + t.alpha * 3;
            ctx.save();
            const W = CANVAS_WIDTH / SCALE;
            const H = CANVAS_HEIGHT / SCALE;
            ctx.translate(W / 2, H / 2);
            ctx.scale(t.zoomScale, t.zoomScale);
            ctx.translate(-t.zoomX, -t.zoomY);
            drawMap(ctx);
            drawPlayer(ctx, playerRef.current);
            ctx.restore();
            ctx.fillStyle = `rgba(0,0,0,${t.alpha})`;
            ctx.fillRect(0, 0, CANVAS_WIDTH / SCALE, CANVAS_HEIGHT / SCALE);
          } else if (t.alpha < 1.1) {
            if (t.contentKey === "blog") {
              blogCursorRef.current = 0;
              blogScrollRef.current = 0;
            } else if (t.contentKey) {
              contentRef.current = gameContent[t.contentKey] || null;
              contentScrollRef.current = 0;
            }
            ctx.fillStyle = "#000";
            ctx.fillRect(0, 0, CANVAS_WIDTH / SCALE, CANVAS_HEIGHT / SCALE);
          } else if (t.alpha < 2) {
            if (t.contentKey === "blog") {
              drawBlogList(ctx);
            } else if (contentRef.current) {
              drawContent(ctx, contentRef.current);
            }
            ctx.fillStyle = `rgba(0,0,0,${2 - t.alpha})`;
            ctx.fillRect(0, 0, CANVAS_WIDTH / SCALE, CANVAS_HEIGHT / SCALE);
          } else {
            const newState = t.contentKey === "blog" ? "blogList" as GameState : t.target;
            syncUiState(newState);
          }
        } else {
          if (t.alpha < 1) {
            ctx.fillStyle = `rgba(0,0,0,${t.alpha})`;
            ctx.fillRect(0, 0, CANVAS_WIDTH / SCALE, CANVAS_HEIGHT / SCALE);
          } else if (t.alpha < 2) {
            drawMap(ctx);
            drawPlayer(ctx, playerRef.current);
            ctx.fillStyle = `rgba(0,0,0,${2 - t.alpha})`;
            ctx.fillRect(0, 0, CANVAS_WIDTH / SCALE, CANVAS_HEIGHT / SCALE);
          } else {
            syncUiState(t.target);
          }
        }
      }
      ctx.restore();
    }

    function gameLoop() {
      update();
      render();
      animFrameRef.current = requestAnimationFrame(gameLoop);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    animFrameRef.current = requestAnimationFrame(gameLoop);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      cancelAnimationFrame(animFrameRef.current);
    };
  }, [blogPosts]);

  const handleDirStart = (dir: Direction) => setMobileDir(dir);
  const handleDirEnd = () => setMobileDir(null);
  const handleA = () => {
    mobileActionRef.current = true;
    if (gameStateRef.current === "dialogue") {
      syncUiState("overworld");
    } else if (gameStateRef.current === "blogList") {
      setSelectedPostIndex(blogCursorRef.current);
      syncUiState("blogPost");
    }
  };
  const handleB = () => {
    const state = gameStateRef.current;
    if (state === "content") {
      gameStateRef.current = "transition";
      transitionRef.current = { alpha: 0, target: "overworld", zoomScale: 1, zoomX: 0, zoomY: 0 };
      contentScrollRef.current = 0;
    } else if (state === "blogList") {
      gameStateRef.current = "transition";
      transitionRef.current = { alpha: 0, target: "overworld", zoomScale: 1, zoomX: 0, zoomY: 0 };
    } else if (state === "blogPost") {
      syncUiState("blogList");
    } else if (state === "dialogue") {
      syncUiState("overworld");
    }
  };

  const selectedPost = selectedPostIndex >= 0 ? blogPosts[selectedPostIndex] : null;

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#1a1a2e] select-none">
      {/* Game Boy Color Shell */}
      <div
        className="relative overflow-hidden flex flex-col"
        style={{
          background: "linear-gradient(180deg, #7b2d8e 0%, #6a2480 30%, #5c1f72 100%)",
          borderRadius: "0px",
          width: "100%",
          height: "100vh",
          padding: "8px 8px 16px 8px",
          boxShadow: "0 8px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.15)",
        }}
        id="gameboy-shell"
      >
        {/* Top label */}
        <div className="flex justify-between items-center px-2 mb-1 shrink-0">
          <div className="w-3 h-3 rounded-full bg-[#5a1a6e] border border-[#4a1560]" />
          <span style={{ fontSize: "9px", color: "rgba(200,180,220,0.5)", fontWeight: "bold", letterSpacing: "0.3em" }}>
            COLOR
          </span>
          <div className="w-3 h-3 rounded-full bg-[#5a1a6e] border border-[#4a1560]" />
        </div>

        {/* Screen section */}
        <div
          className="mx-auto relative shrink-0"
          style={{
            background: "#282838",
            borderRadius: "8px",
            padding: "6px 8px 4px 8px",
            width: "100%",
            maxWidth: "560px",
            boxShadow: "inset 0 2px 6px rgba(0,0,0,0.5)",
          }}
        >
          <div className="flex items-center gap-2 mb-1 ml-1">
            <div style={{ width: "6px", height: "6px", background: "#e03030", borderRadius: "50%", boxShadow: "0 0 4px 1px rgba(255,50,50,0.6)" }} />
            <span style={{ fontSize: "7px", color: "#888" }}>BATTERY</span>
          </div>

          {/* Screen container - holds canvas and HTML overlay */}
          <div className="relative w-full" style={{ aspectRatio: "480/432" }}>
            <canvas
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              className="absolute inset-0 w-full h-full rounded-[2px]"
              style={{ imageRendering: "pixelated", background: "#0f380f" }}
            />

            {/* Blog post HTML overlay */}
            {uiState === "blogPost" && selectedPost && (
              <div
                ref={blogPostOverlayRef}
                className="absolute inset-0 overflow-y-auto rounded-[2px]"
                style={{
                  background: COLORS.uiBox,
                  fontFamily: "m6x11, monospace",
                  fontSize: "14px",
                  color: COLORS.black,
                  lineHeight: "1.5",
                }}
              >
                {/* Title bar */}
                <div style={{
                  background: COLORS.houseRoof,
                  padding: "8px 12px",
                  position: "sticky",
                  top: 0,
                  zIndex: 10,
                }}>
                  <div style={{ color: COLORS.white, fontSize: "16px", fontWeight: "bold" }}>
                    {selectedPost.title}
                  </div>
                  <div style={{ color: "rgba(255,255,255,0.6)", fontSize: "11px" }}>
                    {selectedPost.date}
                  </div>
                </div>

                {/* Content */}
                <div
                  className="blog-post-content"
                  style={{ padding: "12px", fontSize: "13px" }}
                  dangerouslySetInnerHTML={{ __html: selectedPost.html }}
                />

                {/* Bottom bar */}
                <div style={{
                  background: COLORS.uiBox,
                  borderTop: `1px solid ${COLORS.uiBorder}`,
                  padding: "4px 12px",
                  position: "sticky",
                  bottom: 0,
                  fontSize: "11px",
                  color: COLORS.black,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}>
                  <span>Scroll to read | B: Back to list</span>
                  <a
                    href={`/blog/${selectedPost.slug}`}
                    style={{ color: "#3060c0", textDecoration: "underline" }}
                  >
                    Full page
                  </a>
                </div>
              </div>
            )}
          </div>

          <div className="text-center mt-1">
            <span style={{ fontSize: "8px", color: "#666", letterSpacing: "1px" }}>
              Nintendo <span style={{ fontWeight: "bold", fontStyle: "italic" }}>GAME BOY</span>
              <span style={{ fontSize: "6px", verticalAlign: "super" }}>TM</span>
              <span style={{ fontWeight: "bold", color: "#6688cc", marginLeft: "2px" }}>COLOR</span>
            </span>
          </div>
        </div>

        {/* Controls - centered in remaining space */}
        <div className="flex-1 flex flex-col justify-center items-center min-h-0">
          <div className="flex justify-between items-start w-full px-4" style={{ maxWidth: "400px" }}>
            {/* D-Pad */}
            <div className="relative" style={{ width: "110px", height: "110px" }}>
              <div
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
                style={{ width: "100px", height: "100px", filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.3))" }}
              >
                <div className="absolute left-1/2 -translate-x-1/2 top-0" style={{ width: "34px", height: "100px", background: "#1e1e2e", borderRadius: "4px" }} />
                <div className="absolute top-1/2 -translate-y-1/2 left-0" style={{ width: "100px", height: "34px", background: "#1e1e2e", borderRadius: "4px" }} />
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width: "20px", height: "20px", background: "#2a2a3a", borderRadius: "50%" }} />
              </div>
              <button className="absolute left-1/2 -translate-x-1/2 top-0 touch-none" style={{ width: "40px", height: "44px", background: "transparent" }}
                onPointerDown={() => handleDirStart("up")} onPointerUp={handleDirEnd} onPointerLeave={handleDirEnd} />
              <button className="absolute left-1/2 -translate-x-1/2 bottom-0 touch-none" style={{ width: "40px", height: "44px", background: "transparent" }}
                onPointerDown={() => handleDirStart("down")} onPointerUp={handleDirEnd} onPointerLeave={handleDirEnd} />
              <button className="absolute top-1/2 -translate-y-1/2 left-0 touch-none" style={{ width: "44px", height: "40px", background: "transparent" }}
                onPointerDown={() => handleDirStart("left")} onPointerUp={handleDirEnd} onPointerLeave={handleDirEnd} />
              <button className="absolute top-1/2 -translate-y-1/2 right-0 touch-none" style={{ width: "44px", height: "40px", background: "transparent" }}
                onPointerDown={() => handleDirStart("right")} onPointerUp={handleDirEnd} onPointerLeave={handleDirEnd} />
            </div>

            {/* A/B Buttons */}
            <div className="relative" style={{ width: "120px", height: "100px", marginTop: "4px" }}>
              <div className="absolute" style={{ right: "0px", top: "0px" }}>
                <button className="touch-none" style={{
                  width: "48px", height: "48px", borderRadius: "50%",
                  background: "linear-gradient(145deg, #a82858, #882040)",
                  boxShadow: "0 3px 6px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.15)",
                  border: "none", color: "rgba(255,255,255,0.7)", fontWeight: "bold", fontSize: "14px",
                }} onPointerDown={handleA}>A</button>
              </div>
              <div className="absolute" style={{ left: "8px", bottom: "0px" }}>
                <button className="touch-none" style={{
                  width: "48px", height: "48px", borderRadius: "50%",
                  background: "linear-gradient(145deg, #a82858, #882040)",
                  boxShadow: "0 3px 6px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.15)",
                  border: "none", color: "rgba(255,255,255,0.7)", fontWeight: "bold", fontSize: "14px",
                }} onPointerDown={handleB}>B</button>
              </div>
            </div>
          </div>

          {/* SELECT / START */}
          <div className="flex justify-center items-center gap-8 mt-4" style={{ transform: "rotate(-25deg)", marginLeft: "-10px" }}>
            <div className="flex flex-col items-center gap-1">
              <button className="touch-none" style={{ width: "40px", height: "10px", background: "#3a3050", borderRadius: "6px", border: "none", boxShadow: "inset 0 1px 2px rgba(0,0,0,0.4)" }} />
              <span style={{ fontSize: "7px", color: "rgba(200,180,220,0.45)", fontWeight: "bold" }}>SELECT</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <button className="touch-none" style={{ width: "40px", height: "10px", background: "#3a3050", borderRadius: "6px", border: "none", boxShadow: "inset 0 1px 2px rgba(0,0,0,0.4)" }} />
              <span style={{ fontSize: "7px", color: "rgba(200,180,220,0.45)", fontWeight: "bold" }}>START</span>
            </div>
          </div>
        </div>

        {/* Speaker grille */}
        <div className="absolute flex flex-col gap-[3px]" style={{ bottom: "28px", right: "22px", transform: "rotate(-25deg)" }}>
          {[...Array(6)].map((_, i) => (
            <div key={i} style={{ width: "28px", height: "3px", background: "#4a1a5e", borderRadius: "2px" }} />
          ))}
        </div>
      </div>

      {/* Instructions (desktop) */}
      <div className="mt-4 text-gray-500 text-xs text-center hidden sm:block">
        Arrow keys: Move | Enter/Space: Interact | Esc/B: Back
      </div>
    </div>
  );
}
