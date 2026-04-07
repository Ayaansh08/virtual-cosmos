import { useEffect, useRef } from "react";
import * as PIXI from "pixi.js";
import socket from "../socket";

export const WORLD_WIDTH = 1600;
export const WORLD_HEIGHT = 900;

const PROXIMITY_RADIUS = 150;
const MOVE_SPEED = 3;
const MOVE_EMIT_INTERVAL_MS = 50;
const REMOTE_LERP_FACTOR = 0.2;
const AVATAR_MARGIN = 24;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const hexToNumber = (hex, fallback = 0xffffff) => {
  if (typeof hex !== "string") {
    return fallback;
  }
  const parsed = Number.parseInt(hex.replace("#", ""), 16);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const drawDashedCircle = (graphics, radius, color, alpha) => {
  graphics.clear();
  graphics.lineStyle(2, color, alpha);

  const dashLength = 10;
  const gapLength = 8;
  const step = dashLength + gapLength;
  const maxAngle = Math.PI * 2;

  for (let angle = 0; angle < maxAngle; angle += step / radius) {
    const endAngle = Math.min(maxAngle, angle + dashLength / radius);
    graphics.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    graphics.lineTo(Math.cos(endAngle) * radius, Math.sin(endAngle) * radius);
  }
};

const drawNameplate = (background, label) => {
  background.clear();
  background.beginFill(0x000000, 0.45);
  background.drawRoundedRect(
    -label.width / 2 - 6,
    -1,
    label.width + 12,
    label.height + 4,
    6,
  );
  background.endFill();
};

const drawTorso = (torso, colorHex) => {
  const color = hexToNumber(colorHex, 0x7dd3fc);
  torso.clear();
  torso.beginFill(color);
  torso.drawRoundedRect(-10, 10, 20, 18, 6);
  torso.drawCircle(-13, 14, 7);
  torso.drawCircle(13, 14, 7);
  torso.endFill();
};

const createLeg = () => {
  const leg = new PIXI.Container();

  const fabric = new PIXI.Graphics();
  fabric.beginFill(0x2a2a5a);
  fabric.drawRoundedRect(-3, 0, 6, 16, 2);
  fabric.endFill();

  const shoe = new PIXI.Graphics();
  shoe.beginFill(0x1a1a1a);
  shoe.drawEllipse(0, 18, 5, 3);
  shoe.endFill();

  leg.addChild(fabric);
  leg.addChild(shoe);
  return leg;
};

const createAvatar = (user, isSelf) => {
  const container = new PIXI.Container();
  container.position.set(user.x, user.y);

  const proximityRing = new PIXI.Graphics();
  if (isSelf) {
    drawDashedCircle(proximityRing, PROXIMITY_RADIUS, 0xffffff, 0.12);
    container.addChild(proximityRing);
  }

  const selfPulseRing = new PIXI.Graphics();
  if (isSelf) {
    container.addChild(selfPulseRing);
  }

  const shadow = new PIXI.Graphics();
  shadow.beginFill(0x000000, 0.15);
  shadow.drawEllipse(0, 24, 20, 6);
  shadow.endFill();
  container.addChild(shadow);

  const head = new PIXI.Graphics();
  head.beginFill(0xfdbcb4);
  head.drawCircle(0, 0, 12);
  head.endFill();
  head.beginFill(0x1a1a1a);
  head.drawCircle(-4, -2, 2);
  head.drawCircle(4, -2, 2);
  head.endFill();
  head.lineStyle(1.5, 0x6d3a3a, 1);
  head.arc(0, 2, 4, 0.15, Math.PI - 0.15);
  container.addChild(head);

  const torso = new PIXI.Graphics();
  drawTorso(torso, user.color);
  container.addChild(torso);

  const leftLeg = createLeg();
  leftLeg.position.set(-6, 28);
  const rightLeg = createLeg();
  rightLeg.position.set(6, 28);
  container.addChild(leftLeg);
  container.addChild(rightLeg);

  const arrow = new PIXI.Graphics();
  if (isSelf) {
    arrow.beginFill(0xffffff, 0.95);
    arrow.drawPolygon([0, -30, -6, -20, 6, -20]);
    arrow.endFill();
    container.addChild(arrow);
  }

  const nameGroup = new PIXI.Container();
  nameGroup.y = 52;
  const nameBackground = new PIXI.Graphics();
  const nameLabel = new PIXI.Text(user.name || "Explorer", {
    fill: "#ffffff",
    fontSize: 11,
    fontFamily: "Arial",
    align: "center",
  });
  nameLabel.anchor.set(0.5, 0);
  drawNameplate(nameBackground, nameLabel);
  nameGroup.addChild(nameBackground);
  nameGroup.addChild(nameLabel);
  container.addChild(nameGroup);

  return {
    id: user.id,
    isSelf,
    color: user.color,
    name: user.name,
    container,
    torso,
    leftLeg,
    rightLeg,
    selfPulseRing: isSelf ? selfPulseRing : null,
    proximityRing: isSelf ? proximityRing : null,
    nameLabel,
    nameBackground,
    currentX: user.x,
    currentY: user.y,
    targetX: user.x,
    targetY: user.y,
    moving: false,
  };
};

const syncAvatarAppearance = (avatar, user) => {
  if (avatar.color !== user.color) {
    drawTorso(avatar.torso, user.color);
    avatar.color = user.color;
  }

  if (avatar.name !== user.name) {
    avatar.nameLabel.text = user.name || "Explorer";
    drawNameplate(avatar.nameBackground, avatar.nameLabel);
    avatar.name = user.name;
  }
};

const createOfficeBackground = () => {
  const layer = new PIXI.Container();

  const floor = new PIXI.Graphics();
  floor.beginFill(0xc8965a);
  floor.drawRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  floor.endFill();
  floor.lineStyle(1, 0xb07d45, 1);
  for (let y = 0; y <= WORLD_HEIGHT; y += 60) {
    floor.moveTo(0, y);
    floor.lineTo(WORLD_WIDTH, y);
  }
  layer.addChild(floor);

  const rug = new PIXI.Graphics();
  rug.beginFill(0x7a3a8a, 0.35);
  rug.drawRoundedRect(600, 340, 400, 220, 20);
  rug.endFill();
  rug.lineStyle(2, 0x7a3a8a, 0.5);
  rug.drawRoundedRect(610, 350, 380, 200, 16);
  layer.addChild(rug);

  const table = new PIXI.Graphics();
  table.lineStyle(2, 0x8b5a3a, 1);
  table.beginFill(0x6b4226);
  table.drawRoundedRect(650, 380, 300, 140, 18);
  table.endFill();

  const chairPositions = [
    [690, 345],
    [782, 345],
    [874, 345],
    [690, 527],
    [782, 527],
    [874, 527],
    [614, 410],
    [954, 410],
  ];
  for (const [x, y] of chairPositions) {
    table.beginFill(0x4a90d9);
    table.drawRoundedRect(x, y, 36, 28, 8);
    table.endFill();
  }
  layer.addChild(table);

  const desks = new PIXI.Graphics();
  const deskPositions = [
    [120, 120],
    [240, 120],
    [180, 220],
  ];
  for (const [x, y] of deskPositions) {
    desks.beginFill(0x7a5230);
    desks.drawRect(x, y, 100, 70);
    desks.endFill();

    desks.beginFill(0x1a1a2e);
    desks.drawRect(x + 30, y + 8, 40, 28);
    desks.endFill();

    desks.beginFill(0x4a9eff);
    desks.drawRect(x + 33, y + 11, 34, 22);
    desks.endFill();

    desks.beginFill(0x2a2a3a);
    desks.drawRect(x + 31, y + 42, 38, 14);
    desks.endFill();
  }
  layer.addChild(desks);

  const sofaArea = new PIXI.Graphics();
  sofaArea.beginFill(0x3a5f8a);
  sofaArea.drawRect(1100, 660, 200, 60);
  sofaArea.drawRect(1100, 600, 60, 120);
  sofaArea.endFill();

  sofaArea.beginFill(0x8b6914);
  sofaArea.drawRoundedRect(1180, 735, 120, 60, 10);
  sofaArea.endFill();

  sofaArea.beginFill(0x8b3a3a, 0.3);
  sofaArea.drawCircle(1160, 700, 80);
  sofaArea.drawCircle(1320, 700, 80);
  sofaArea.endFill();
  layer.addChild(sofaArea);

  const bookshelf = new PIXI.Graphics();
  bookshelf.beginFill(0x5a3a1a);
  bookshelf.drawRect(1480, 200, 50, 200);
  bookshelf.endFill();

  const bookColors = [0xc0392b, 0x2980b9, 0x27ae60, 0xf1c40f, 0x8e44ad, 0xe67e22];
  for (let i = 0; i < 6; i += 1) {
    bookshelf.beginFill(bookColors[i]);
    bookshelf.drawRect(1488 + (i % 2) * 18, 212 + Math.floor(i / 2) * 54, 12, 42);
    bookshelf.endFill();
  }
  layer.addChild(bookshelf);

  const plants = new PIXI.Graphics();
  const plantCenters = [
    [95, 110],
    [1505, 110],
    [95, 810],
    [1505, 810],
  ];
  for (const [x, y] of plantCenters) {
    plants.beginFill(0x2d7a2d);
    plants.drawCircle(x, y, 22);
    plants.endFill();

    plants.beginFill(0x1a5c1a);
    plants.drawCircle(x, y, 10);
    plants.endFill();

    plants.beginFill(0x8b5a2a);
    plants.drawRoundedRect(x - 10, y + 20, 20, 16, 3);
    plants.endFill();
  }
  layer.addChild(plants);

  const walls = new PIXI.Graphics();
  walls.beginFill(0x4a3728);
  walls.drawRect(0, 0, WORLD_WIDTH, 80);
  walls.drawRect(0, 0, 60, WORLD_HEIGHT);
  walls.drawRect(WORLD_WIDTH - 60, 0, 60, WORLD_HEIGHT);
  walls.endFill();

  walls.lineStyle(4, 0x6b4c38, 1);
  walls.moveTo(60, 80);
  walls.lineTo(WORLD_WIDTH - 60, 80);
  walls.moveTo(60, 0);
  walls.lineTo(60, WORLD_HEIGHT);
  walls.moveTo(WORLD_WIDTH - 60, 0);
  walls.lineTo(WORLD_WIDTH - 60, WORLD_HEIGHT);
  layer.addChild(walls);

  const wallDetails = new PIXI.Graphics();
  const doorX = Math.round(WORLD_WIDTH / 2 - 30);
  wallDetails.beginFill(0x8b6914);
  wallDetails.drawRect(doorX, 0, 60, 80);
  wallDetails.endFill();
  wallDetails.beginFill(0xffd700);
  wallDetails.drawCircle(doorX + 48, 40, 4);
  wallDetails.endFill();

  const windowXs = [doorX - 130, doorX + 110];
  for (const wx of windowXs) {
    wallDetails.beginFill(0x87ceeb, 0.1);
    wallDetails.drawRect(wx - 8, 9, 96, 62);
    wallDetails.endFill();

    wallDetails.beginFill(0x87ceeb, 0.7);
    wallDetails.drawRect(wx, 15, 80, 50);
    wallDetails.endFill();

    wallDetails.lineStyle(2, 0xffffff, 0.85);
    wallDetails.moveTo(wx + 40, 15);
    wallDetails.lineTo(wx + 40, 65);
    wallDetails.moveTo(wx, 40);
    wallDetails.lineTo(wx + 80, 40);
  }
  layer.addChild(wallDetails);

  const lights = new PIXI.Graphics();
  for (let i = 0; i < 6; i += 1) {
    const x = 190 + i * 244;
    const y = 42;

    lights.beginFill(0xfffae0, 0.08);
    lights.drawCircle(x, y, 40);
    lights.endFill();

    lights.beginFill(0xfffae0, 0.95);
    lights.drawCircle(x, y, 16);
    lights.endFill();
  }
  layer.addChild(lights);

  return layer;
};

const getCameraOffset = (viewWidth, viewHeight, targetX, targetY) => {
  const minX = viewWidth - WORLD_WIDTH;
  const minY = viewHeight - WORLD_HEIGHT;

  const x =
    WORLD_WIDTH <= viewWidth
      ? (viewWidth - WORLD_WIDTH) / 2
      : clamp(viewWidth / 2 - targetX, minX, 0);

  const y =
    WORLD_HEIGHT <= viewHeight
      ? (viewHeight - WORLD_HEIGHT) / 2
      : clamp(viewHeight / 2 - targetY, minY, 0);

  return { x, y };
};

function CosmosCanvas({ myUser, allUsers, connections, onLocalMove }) {
  const containerRef = useRef(null);
  const appRef = useRef(null);
  const worldRef = useRef(null);
  const avatarLayerRef = useRef(null);
  const avatarsRef = useRef(new Map());
  const keysRef = useRef(new Set());
  const lastEmitRef = useRef(0);
  const myIdRef = useRef(null);
  const onLocalMoveRef = useRef(onLocalMove);
  const hasConnectionRef = useRef(false);

  useEffect(() => {
    myIdRef.current = myUser?.id || null;
  }, [myUser?.id]);

  useEffect(() => {
    onLocalMoveRef.current = onLocalMove;
  }, [onLocalMove]);

  useEffect(() => {
    hasConnectionRef.current = connections.size > 0;
  }, [connections.size]);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) {
      return undefined;
    }

    const app = new PIXI.Application({
      antialias: true,
      backgroundColor: 0x100f0b,
      resizeTo: mount,
    });

    mount.appendChild(app.view);
    appRef.current = app;

    const world = new PIXI.Container();
    const avatarLayer = new PIXI.Container();
    avatarLayer.sortableChildren = true;

    world.addChild(createOfficeBackground());
    world.addChild(avatarLayer);

    app.stage.addChild(world);
    worldRef.current = world;
    avatarLayerRef.current = avatarLayer;

    const avatars = avatarsRef.current;

    const onResize = () => {
      app.renderer.resize(mount.clientWidth, mount.clientHeight);
    };

    const onKeyDown = (event) => {
      const key = event.key.toLowerCase();
      if (
        ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(
          key,
        )
      ) {
        event.preventDefault();
        keysRef.current.add(key);
      }
    };

    const onKeyUp = (event) => {
      keysRef.current.delete(event.key.toLowerCase());
    };

    const tick = () => {
      const myId = myIdRef.current;
      const selfAvatar = myId ? avatars.get(myId) : null;

      if (selfAvatar) {
        let dx = 0;
        let dy = 0;
        const keys = keysRef.current;

        if (keys.has("w") || keys.has("arrowup")) {
          dy -= 1;
        }
        if (keys.has("s") || keys.has("arrowdown")) {
          dy += 1;
        }
        if (keys.has("a") || keys.has("arrowleft")) {
          dx -= 1;
        }
        if (keys.has("d") || keys.has("arrowright")) {
          dx += 1;
        }

        if (dx !== 0 && dy !== 0) {
          dx *= Math.SQRT1_2;
          dy *= Math.SQRT1_2;
        }

        selfAvatar.moving = dx !== 0 || dy !== 0;

        if (selfAvatar.moving) {
          const nextX = clamp(selfAvatar.currentX + dx * MOVE_SPEED, AVATAR_MARGIN, WORLD_WIDTH - AVATAR_MARGIN);
          const nextY = clamp(selfAvatar.currentY + dy * MOVE_SPEED, AVATAR_MARGIN, WORLD_HEIGHT - AVATAR_MARGIN);

          if (nextX !== selfAvatar.currentX || nextY !== selfAvatar.currentY) {
            selfAvatar.currentX = nextX;
            selfAvatar.currentY = nextY;
            selfAvatar.targetX = nextX;
            selfAvatar.targetY = nextY;
            selfAvatar.container.position.set(nextX, nextY);

            onLocalMoveRef.current(nextX, nextY);

            const now = performance.now();
            if (socket.connected && now - lastEmitRef.current >= MOVE_EMIT_INTERVAL_MS) {
              socket.emit("move", { x: nextX, y: nextY });
              lastEmitRef.current = now;
            }
          }
        }
      }

      for (const avatar of avatars.values()) {
        if (!avatar.isSelf) {
          const deltaX = avatar.targetX - avatar.currentX;
          const deltaY = avatar.targetY - avatar.currentY;
          avatar.moving = Math.abs(deltaX) > 0.5 || Math.abs(deltaY) > 0.5;

          avatar.currentX += deltaX * REMOTE_LERP_FACTOR;
          avatar.currentY += deltaY * REMOTE_LERP_FACTOR;
          avatar.container.position.set(avatar.currentX, avatar.currentY);
        }

        const walkOffset = avatar.moving ? Math.sin(app.ticker.lastTime / 150) * 4 : 0;
        avatar.leftLeg.y = 28 + walkOffset;
        avatar.rightLeg.y = 28 - walkOffset;

        avatar.container.zIndex = avatar.container.y;
      }

      avatarLayer.children.sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

      if (selfAvatar) {
        const camera = getCameraOffset(
          app.screen.width,
          app.screen.height,
          selfAvatar.currentX,
          selfAvatar.currentY,
        );
        world.position.set(camera.x, camera.y);

        if (selfAvatar.selfPulseRing) {
          const pulseRadius = 19 + Math.sin(app.ticker.lastTime / 170) * 3;
          const pulseAlpha = 0.4 + Math.sin(app.ticker.lastTime / 220) * 0.2;
          selfAvatar.selfPulseRing.clear();
          selfAvatar.selfPulseRing.lineStyle(2, hexToNumber(selfAvatar.color, 0x7dd3fc), pulseAlpha);
          selfAvatar.selfPulseRing.drawCircle(0, 0, pulseRadius);
        }

        if (selfAvatar.proximityRing) {
          const connected = hasConnectionRef.current;
          const ringColor = connected ? 0x4aff91 : 0xffffff;
          const ringAlpha = connected ? 0.3 : 0.12;
          drawDashedCircle(selfAvatar.proximityRing, PROXIMITY_RADIUS, ringColor, ringAlpha);
          const pulseScale = connected ? 1 + Math.sin(app.ticker.lastTime / 500) * 0.02 : 1;
          selfAvatar.proximityRing.scale.set(pulseScale);
        }
      }
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    app.ticker.add(tick);
    onResize();

    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      app.ticker.remove(tick);

      for (const avatar of avatars.values()) {
        avatar.container.destroy({ children: true });
      }
      avatars.clear();
      app.destroy(true, { children: true });

      appRef.current = null;
      worldRef.current = null;
      avatarLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const avatarLayer = avatarLayerRef.current;
    if (!avatarLayer) {
      return;
    }

    const avatars = avatarsRef.current;
    const visibleIds = new Set();

    for (const [id, user] of allUsers.entries()) {
      visibleIds.add(id);
      const isSelf = id === myUser?.id;
      let avatar = avatars.get(id);

      if (!avatar) {
        avatar = createAvatar(user, isSelf);
        avatars.set(id, avatar);
        avatarLayer.addChild(avatar.container);
      } else if (avatar.isSelf !== isSelf) {
        avatarLayer.removeChild(avatar.container);
        avatar.container.destroy({ children: true });
        avatar = createAvatar(user, isSelf);
        avatars.set(id, avatar);
        avatarLayer.addChild(avatar.container);
      }

      syncAvatarAppearance(avatar, user);
      avatar.targetX = user.x;
      avatar.targetY = user.y;

      if (avatar.isSelf) {
        avatar.currentX = user.x;
        avatar.currentY = user.y;
        avatar.container.position.set(user.x, user.y);
      }
    }

    for (const [id, avatar] of avatars.entries()) {
      if (visibleIds.has(id)) {
        continue;
      }
      avatarLayer.removeChild(avatar.container);
      avatar.container.destroy({ children: true });
      avatars.delete(id);
    }
  }, [allUsers, myUser?.id]);

  return <div ref={containerRef} className="h-full w-full" />;
}

export default CosmosCanvas;
