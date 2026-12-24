(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BNBConstants = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const COLS = 15;
  const ROWS = 13;
  const TILE_SIZE = 52;

  const TILE = {
    EMPTY: 0,
    HOUSE_RED: 1,
    HOUSE_YELLOW: 2,
    HOUSE_BLUE: 3,
    TREE: 4,
    BLOCK_ORANGE: 5,
    BLOCK_RED: 6,
    BOX: 7,   // destructible & pushable wooden crate
    BUSH: 8,  // destructible hiding bush (walkable!)
  };

  const ITEM = {
    BUBBLE: 'bubble',
    POTION: 'potion',
    SKATE: 'skate',
    NEEDLE: 'needle',
    SUPER_POTION: 'super_potion',
  };

  const ITEM_META = {
    [ITEM.BUBBLE]: { label: '泡泡+', color: '#38bdf8', weight: 32 },
    [ITEM.POTION]: { label: '藥水+', color: '#22c55e', weight: 32 },
    [ITEM.SKATE]: { label: '跑鞋+', color: '#f97316', weight: 20 },
    [ITEM.NEEDLE]: { label: '針', color: '#eab308', weight: 10 },
    [ITEM.SUPER_POTION]: { label: '超級藥水', color: '#ef4444', weight: 6 },
  };

  // Classic 4 characters (爆爆王經典四角色)
  const CHARACTERS = [
    {
      id: 'bazzi',
      name: '藍寶',
      en: 'Bazzi',
      primary: '#e53935',
      secondary: '#ffffff',
      skin: '#ffe0bd',
      accent: '#2563eb',
      tagColor: '#ef4444',
      initBubbles: 1,
      maxBubbles: 6,
      initPower: 1,
      maxPower: 7,
      initSpeed: 5,
      maxSpeed: 9,
      desc: '走位靈活敏捷',
    },
    {
      id: 'dao',
      name: '睏寶',
      en: 'Dao',
      primary: '#2563eb',
      secondary: '#dbeafe',
      skin: '#ffe5cc',
      accent: '#0ea5e9',
      tagColor: '#3b82f6',
      initBubbles: 1,
      maxBubbles: 10,
      initPower: 1,
      maxPower: 7,
      initSpeed: 4,
      maxSpeed: 7,
      desc: '泡泡上限最高',
    },
    {
      id: 'marid',
      name: '痞子妹',
      en: 'Marid',
      primary: '#ec4899',
      secondary: '#fce7f3',
      skin: '#ffe4cf',
      accent: '#38bdf8',
      tagColor: '#ec4899',
      initBubbles: 2,
      maxBubbles: 9,
      initPower: 1,
      maxPower: 6,
      initSpeed: 4,
      maxSpeed: 8,
      desc: '開場兩顆泡泡',
    },
    {
      id: 'cappi',
      name: '蔥頭',
      en: 'Cappi',
      primary: '#f59e0b',
      secondary: '#fef3c7',
      skin: '#ffe1be',
      accent: '#22c55e',
      tagColor: '#16a34a',
      initBubbles: 1,
      maxBubbles: 9,
      initPower: 2,
      maxPower: 8,
      initSpeed: 4,
      maxSpeed: 8,
      desc: '開場水柱更長',
    },
  ];

  const CHARACTER_MAP = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));

  // Village 10 (村10) spawn points (4 corners with safe open lanes)
  const SPAWN_POINTS = [
    { col: 1, row: 1, slot: 0 },
    { col: 13, row: 1, slot: 1 },
    { col: 1, row: 11, slot: 2 },
    { col: 13, row: 11, slot: 3 },
  ];

  // Floor layout: 0=grass light, 1=grass dark, 2=cobblestone road/plaza
  // 15 cols x 13 rows
  const VILLAGE10_FLOOR = [
    [0,1,0,1,0,1,2,2,2,1,0,1,0,1,0],
    [1,0,1,0,1,0,2,2,2,0,1,0,1,0,1],
    [0,1,0,1,0,1,2,2,2,1,0,1,0,1,0],
    [1,0,1,0,1,0,2,2,2,0,1,0,1,0,1],
    [0,1,0,1,2,2,2,2,2,2,2,1,0,1,0],
    [2,2,2,2,2,2,2,2,2,2,2,2,2,2,2],
    [2,2,2,2,2,2,2,2,2,2,2,2,2,2,2],
    [2,2,2,2,2,2,2,2,2,2,2,2,2,2,2],
    [0,1,0,1,2,2,2,2,2,2,2,1,0,1,0],
    [1,0,1,0,1,0,2,2,2,0,1,0,1,0,1],
    [0,1,0,1,0,1,2,2,2,1,0,1,0,1,0],
    [1,0,1,0,1,0,2,2,2,0,1,0,1,0,1],
    [0,1,0,1,0,1,2,2,2,1,0,1,0,1,0],
  ];

  // Village 10 (村10) classic 15x13 obstacle layout
  // R=HOUSE_RED, Y=HOUSE_YELLOW, B=HOUSE_BLUE, T=TREE
  // O=BLOCK_ORANGE, D=BLOCK_RED, X=BOX (pushable), H=BUSH (hiding), .=EMPTY
  const _RAW_MAP = [
    '..O.DO...OD.O..',
    '...O.HO.OH.O...',
    '.DR.B..T..Y.RD.',
    '.OO.OX.H.XO.OO.',
    'O.H.D.O.O.D.H.O',
    '.XT.O.X.X.O.TX.',
    'O.O..B...R..O.O',
    '.XT.O.X.X.O.TX.',
    'O.H.D.O.O.D.H.O',
    '.OO.OX.H.XO.OO.',
    '.DY.R..T..B.YD.',
    '...O.HO.OH.O...',
    '..O.DO...OD.O..',
  ];

  const _CHAR_TO_TILE = {
    '.': TILE.EMPTY,
    'R': TILE.HOUSE_RED,
    'Y': TILE.HOUSE_YELLOW,
    'B': TILE.HOUSE_BLUE,
    'T': TILE.TREE,
    'O': TILE.BLOCK_ORANGE,
    'D': TILE.BLOCK_RED,
    'X': TILE.BOX,
    'H': TILE.BUSH,
  };

  const VILLAGE10_MAP = _RAW_MAP.map((row) =>
    row.split('').map((ch) => _CHAR_TO_TILE[ch] ?? TILE.EMPTY)
  );

  // Ensure exact safe spawn clearings (3x3 L-shape check around corners)
  const GAME_CONFIG = {
    TICK_RATE: 60,
    ROUND_DURATION: 180,     // 3:00 classic timer
    BALLOON_FUSE: 2.55,      // seconds before explosion
    STREAM_DURATION: 0.42,   // water stream visible duration
    TRAP_DURATION: 5.0,      // seconds trapped in bubble before KO
    PUSH_COOLDOWN: 0.14,     // crate push slide cooldown
    BASE_SPEED_PX: 112,      // px/s baseline
    SPEED_STEP_PX: 19,       // px/s per skate level
    TRAPPED_SPEED_PX: 26,    // slow wiggle while trapped
    CORNER_ASSIST: 18,       // corner sliding snap threshold in px
    DROP_CHANCE: 0.46,       // chance a destroyed block drops an item
    BUSH_DROP_CHANCE: 0.25,  // chance a destroyed bush drops an item
    COUNTDOWN_SECONDS: 3,    // pre-round countdown
  };

  function isSolidTile(t) {
    return (
      t === TILE.HOUSE_RED ||
      t === TILE.HOUSE_YELLOW ||
      t === TILE.HOUSE_BLUE ||
      t === TILE.TREE ||
      t === TILE.BLOCK_ORANGE ||
      t === TILE.BLOCK_RED ||
      t === TILE.BOX
    );
  }

  function isDestructibleTile(t) {
    return (
      t === TILE.BLOCK_ORANGE ||
      t === TILE.BLOCK_RED ||
      t === TILE.BOX ||
      t === TILE.BUSH
    );
  }

  function isIndestructibleTile(t) {
    return (
      t === TILE.HOUSE_RED ||
      t === TILE.HOUSE_YELLOW ||
      t === TILE.HOUSE_BLUE ||
      t === TILE.TREE
    );
  }

  return {
    COLS,
    ROWS,
    TILE_SIZE,
    TILE,
    ITEM,
    ITEM_META,
    CHARACTERS,
    CHARACTER_MAP,
    SPAWN_POINTS,
    VILLAGE10_FLOOR,
    VILLAGE10_MAP,
    GAME_CONFIG,
    isSolidTile,
    isDestructibleTile,
    isIndestructibleTile,
  };
});
