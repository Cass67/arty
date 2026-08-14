/* Arty - Drawing App JavaScript */
(() => {
  "use strict";

  // ===== DOM =====
  const $ = (id) => document.getElementById(id);
  const display = $("display");
  const overlay = $("overlay");
  const dctx = display.getContext("2d");
  const octx = overlay.getContext("2d");
  const workspace = $("workspace");
  const textInput = $("textInput");
  const statusBar = $("statusBar");
  const toolNameEl = $("toolName");
  const toolOptionsEl = $("toolOptions");
  const toolButtonsEl = $("toolButtons");
  const layersList = $("layersList");
  const propsContent = $("propsContent");
  const historyList = $("historyList");
  const historyPos = $("historyPos");
  const navCanvas = $("navCanvas");
  const navCtx = navCanvas.getContext("2d");
  const cursorPreview = $("cursorPreview");
  const colorPicker = $("colorPicker");
  const bgColorPicker = $("bgColorPicker");
  const modal = $("modal");
  const modalTitle = $("modalTitle");
  const modalBody = $("modalBody");
  const modalApplyBtn = $("modalApplyBtn");
  const modalCancelBtn = $("modalCancelBtn");
  const modalCloseBtn = $("modalCloseBtn");
  const fileInput = $("fileInput");
  const tabBar = $("tabBar");
  const hSlider = $("hSlider"),
    sSlider = $("sSlider"),
    lSlider = $("lSlider");
  const hVal = $("hVal"),
    sVal = $("sVal"),
    lVal = $("lVal");
  const hexInput = $("hexInput");
  const recentColorsEl = $("recentColors");

  // ===== Constants =====
  const DOC_W = 1200,
    DOC_H = 800;
  const MAX_HISTORY = 50;
  const SAVE_KEY = "arty-doc-v1";
  const SAVE_KEY_V2 = "arty-docs-v2";
  const BLENDS = [
    "source-over",
    "multiply",
    "screen",
    "overlay",
    "darken",
    "lighten",
    "color",
    "difference",
  ];
  const FONTS = ["sans-serif", "serif", "monospace", "cursive", "fantasy"];

  // ===== State =====
  const state = {
    doc: { w: DOC_W, h: DOC_H },
    layers: [], // bottom-first
    active: 0,
    tool: "brush",
    fg: "#000000",
    bg: "#ffffff",
    size: 5,
    opacity: 1,
    hardness: 0.75,
    stabilizer: 0.3,
    fillMode: "stroke", // stroke | fill
    font: "sans-serif",
    fontSize: 32,
    tolerance: 32,
    marqueeShape: "rect",
    grid: false,
    snap: false,
    guides: [],
    penDraft: null, // { anchors: [{x,y,hIn,hOut,custom}], closed }
    penPath: null, // completed path awaiting stroke/fill
    view: { scale: 1, ox: 0, oy: 0 },
    selection: null, // Uint8Array mask at doc resolution
    selectionPath: null, // Path2D in doc coords (for ants)
    recent: [],
    lastClone: { x: 0, y: 0, set: false },
    healSource: { x: 0, y: 0, set: false },
    spaceDown: false,
    tabs: [], // open documents (bundles); current one is mirrored into state
    tabIndex: 0,
    tabSeq: 1,
  };

  let history = [];
  let historyIndex = -1;
  let gesture = null;
  let antsDash = 0;
  let rafId = 0;
  let saveTimer = 0;

  // ===== Tools =====
  const TOOLS = [
    {
      id: "brush",
      name: "Brush",
      key: "B",
      icon: '<path d="M7 14c-1.66 0-3 1.34-3 3 0 1.31-.79 2.43-1.95 2.88L3.13 23h1.88l.52-.95C6.1 21.6 7.3 21 7.3 20c0-1.66-1.34-3-3-3H7zm9.5-5c-.2 0-.35-.15-.5-.33L15.13 8l-3-5.5c-.2-.37.1-.87.5-.87h.67l3.25 6h4.95c.55 0 .95.5.75 1l-1.5 3c-.1.2-.3.33-.5.33h-3.75z"/>',
    },
    {
      id: "pencil",
      name: "Pencil",
      key: "N",
      icon: '<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>',
    },
    {
      id: "eraser",
      name: "Eraser",
      key: "E",
      icon: '<path d="M15.14 3c-.51 0-1.02.2-1.41.59L2.59 14.73c-.78.77-.78 2.04 0 2.83l1.74 1.74c.79.78 2.05.78 2.83 0L18.31 8.16c.78-.78.78-2.05 0-2.83l-1.74-1.74A1.98 1.98 0 0 0 15.14 3z"/>',
    },
    {
      id: "line",
      name: "Line",
      key: "L",
      icon: '<path d="M4 20L20 4" fill="none" stroke="currentColor" stroke-width="2"/>',
    },
    {
      id: "rectangle",
      name: "Rectangle",
      key: "U",
      icon: '<path d="M3 3h18v18H3z" fill="none" stroke="currentColor" stroke-width="2"/>',
    },
    {
      id: "ellipse",
      name: "Ellipse",
      key: "O",
      icon: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/>',
    },
    {
      id: "pen",
      name: "Pen",
      key: "P",
      icon: '<path d="M12 19l7-7 3 3-7 7-3-3zM18 13l-1.5-1.5M2 2l7.5 6L2 14.5 2 2z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    },
    {
      id: "text",
      name: "Text",
      key: "T",
      icon: '<path d="M5 4v3h5.5v12h3V7H19V4z"/>',
    },
    {
      id: "eyedropper",
      name: "Eyedropper",
      key: "I",
      icon: '<path d="M20.7 3.3a2.7 2.7 0 0 0-3.8 0L15 5.2l3.8 3.8 1.9-1.9a2.7 2.7 0 0 0 0-3.8zM13.2 7l-1.9 1.9L3 17.2V21h3.8L17 10.8 13.2 7z"/>',
    },
    {
      id: "fill",
      name: "Fill Bucket",
      key: "G",
      icon: '<path d="M11 2l-8 8 8 8 8-8-8-8zM17.5 14.5l-3.5 3.5 4 4 3.5-3.5-4-4z"/>',
    },
    {
      id: "gradient",
      name: "Gradient",
      key: "R",
      icon: '<rect x="4" y="4" width="16" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 14h16" stroke="currentColor" stroke-width="2"/>',
    },
    {
      id: "marquee",
      name: "Marquee",
      key: "M",
      icon: '<rect x="3" y="4" width="18" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2"/>',
    },
    {
      id: "wand",
      name: "Magic Wand",
      key: "W",
      icon: '<path d="M4 4l2 2M3 9h3M7 5L5 7M14 10l7 7-2 2-7-7 2-2zM12 12l2-2" fill="none" stroke="currentColor" stroke-width="2"/>',
    },
    {
      id: "lasso",
      name: "Lasso",
      key: "H",
      icon: '<path d="M12 4a8 8 0 1 0 8 8c0 2-1.5 3-3 3h-2" fill="none" stroke="currentColor" stroke-width="2"/>',
    },
    {
      id: "move",
      name: "Move",
      key: "V",
      icon: '<path d="M12 2l4 4h-3v4h4V7l4 4-4 4v-3h-4v4h3l-4 4-4-4h3v-4H7v3l-4-4 4-4v3h4V6H8l4-4z"/>',
    },
    {
      id: "transform",
      name: "Transform",
      key: "K",
      icon: '<rect x="3" y="3" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="3" cy="3" r="2"/><circle cx="21" cy="3" r="2"/><circle cx="3" cy="21" r="2"/><circle cx="21" cy="21" r="2"/><circle cx="12" cy="3" r="2"/>',
    },
    {
      id: "clone",
      name: "Clone Stamp",
      key: "S",
      icon: '<path d="M9 3h6v2h2v4h-2v2H7V5h2V3zM7 15a5 5 0 1 0 10 0l-1-2H8l-1 2z" fill="none" stroke="currentColor" stroke-width="2"/>',
    },
    {
      id: "heal",
      name: "Healing Brush",
      key: "J",
      icon: '<rect x="2.5" y="8.5" width="19" height="7" rx="3.5" fill="none" stroke="currentColor" stroke-width="2" transform="rotate(-45 12 12)"/><path d="M10.5 11.5l3 3M13.5 10.5l-3 3" stroke="currentColor" stroke-width="1.5"/>',
    },
    {
      id: "dodge",
      name: "Dodge",
      key: "F",
      icon: '<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" stroke="currentColor" stroke-width="2"/>',
    },
    {
      id: "burn",
      name: "Burn",
      key: "A",
      icon: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7a5 5 0 0 1 0 10" fill="currentColor"/>',
    },
    {
      id: "smudge",
      name: "Smudge",
      key: "C",
      icon: '<path d="M9 12V5a1.8 1.8 0 1 1 3.6 0V11M12.6 11V4a1.8 1.8 0 1 1 3.6 0v7M16.2 11.5V7a1.8 1.8 0 1 1 3.6 0v8a7 7 0 0 1-13.6 2.6L4.5 13a1.8 1.8 0 0 1 3.2-1.7L9 13" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    },
  ];
  const toolById = (id) => TOOLS.find((t) => t.id === id);
  const PAINT_TOOLS = new Set([
    "fill",
    "brush",
    "pencil",
    "eraser",
    "line",
    "rectangle",
    "ellipse",
    "pen",
    "gradient",
    "text",
    "clone",
    "heal",
    "dodge",
    "burn",
    "smudge",
  ]);

  // ===== Canvas helpers =====
  const makeCanvas = (w, h) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };
  const cloneCanvas = (src) => {
    const c = makeCanvas(src.width, src.height);
    c.getContext("2d").drawImage(src, 0, 0);
    return c;
  };
  const activeLayer = () => state.layers[state.active];
  const layerName = (i) => state.layers[i].name;

  // document-sized buffers for adjustment-layer compositing
  let compCv = null,
    compTmp = null;
  function ensureCompBuffers() {
    if (!compCv) {
      compCv = makeCanvas(1, 1);
      compTmp = makeCanvas(1, 1);
    }
    if (compCv.width !== state.doc.w || compCv.height !== state.doc.h) {
      compCv.width = state.doc.w;
      compCv.height = state.doc.h;
      compTmp.width = state.doc.w;
      compTmp.height = state.doc.h;
    }
  }

  // ===== Compositing =====
  function sizeDisplay() {
    const r = workspace.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    for (const c of [display, overlay]) {
      c.width = Math.max(50, Math.floor(r.width * dpr));
      c.height = Math.max(50, Math.floor(r.height * dpr));
      c.style.width = r.width + "px";
      c.style.height = r.height + "px";
    }
  }

  function fitView() {
    const r = workspace.getBoundingClientRect();
    const s = Math.min(r.width / state.doc.w, r.height / state.doc.h) * 0.94;
    state.view.scale = Math.max(0.02, s);
    state.view.ox = (r.width - state.doc.w * s) / 2;
    state.view.oy = (r.height - state.doc.h * s) / 2;
  }

  function composite() {
    const dpr = window.devicePixelRatio || 1;
    const { scale, ox, oy } = state.view;
    const W = display.width / dpr,
      H = display.height / dpr;
    dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dctx.clearRect(0, 0, W, H);
    dctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    dctx.fillStyle = state.bg;
    dctx.fillRect(0, 0, state.doc.w, state.doc.h);

    if (!state.layers.some((L) => L.visible && L.adjust)) {
      for (const L of state.layers) {
        if (!L.visible) continue;
        const off =
          L === activeLayer() && (moveOffset.x || moveOffset.y)
            ? moveOffset
            : null;
        dctx.save();
        dctx.globalAlpha = L.opacity;
        dctx.globalCompositeOperation = L.blend;
        dctx.drawImage(L.canvas, off ? off.x : 0, off ? off.y : 0);
        dctx.restore();
      }
      return;
    }

    // adjustment layers present: composite through a document-sized buffer
    ensureCompBuffers();
    const cc = compCv.getContext("2d");
    cc.globalAlpha = 1;
    cc.globalCompositeOperation = "source-over";
    cc.clearRect(0, 0, state.doc.w, state.doc.h);
    cc.fillStyle = state.bg;
    cc.fillRect(0, 0, state.doc.w, state.doc.h);
    for (const L of state.layers) {
      if (!L.visible) continue;
      if (L.adjust) {
        applyAdjustmentToComposite(cc, compCv, L.adjust);
        continue;
      }
      const off =
        L === activeLayer() && (moveOffset.x || moveOffset.y)
          ? moveOffset
          : null;
      cc.save();
      cc.globalAlpha = L.opacity;
      cc.globalCompositeOperation = L.blend;
      cc.drawImage(L.canvas, off ? off.x : 0, off ? off.y : 0);
      cc.restore();
    }
    dctx.drawImage(compCv, 0, 0);
  }

  function adjFilter(adj) {
    const cfg = ADJ_KINDS[adj.kind];
    return cfg ? cfg.filter(adj.params) : "none";
  }

  function applyAdjustmentToComposite(cc, src, adj) {
    if (adj.kind === "curves" && adj.lut) {
      const img = cc.getImageData(0, 0, src.width, src.height);
      const d = img.data,
        lut = adj.lut;
      for (let i = 0; i < d.length; i += 4) {
        d[i] = lut[d[i]];
        d[i + 1] = lut[d[i + 1]];
        d[i + 2] = lut[d[i + 2]];
      }
      cc.putImageData(img, 0, 0);
      return;
    }
    const f = adjFilter(adj);
    if (!f || f === "none") return;
    const tc = compTmp.getContext("2d");
    tc.clearRect(0, 0, compTmp.width, compTmp.height);
    tc.filter = f;
    tc.drawImage(src, 0, 0);
    tc.filter = "none";
    cc.clearRect(0, 0, src.width, src.height);
    cc.drawImage(compTmp, 0, 0);
  }

  function drawOverlay() {
    const dpr = window.devicePixelRatio || 1;
    const { scale, ox, oy } = state.view;
    const W = overlay.width / dpr,
      H = overlay.height / dpr;
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.clearRect(0, 0, W, H);
    octx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    octx.lineWidth = 1 / scale;

    // selection marching ants
    if (state.selection && state.selectionPath) {
      octx.save();
      octx.strokeStyle = "rgba(255,255,255,0.85)";
      octx.setLineDash([4 / scale, 4 / scale]);
      octx.lineDashOffset = (antsDash ? 4 : 0) / scale;
      octx.stroke(state.selectionPath);
      octx.strokeStyle = "rgba(0,0,0,0.85)";
      octx.lineDashOffset = ((antsDash ? 4 : 0) + 2) / scale;
      octx.stroke(state.selectionPath);
      octx.restore();
    }

    // in-progress stroke preview (accumulated on a temp canvas; the layer
    // isn't touched until pointerup, so this is what the user sees live)
    if (gesture && gesture.mode === "stroke") {
      octx.save();
      octx.globalAlpha = state.opacity;
      octx.drawImage(gesture.temp, 0, 0);
      octx.restore();
    }

    // in-progress shape / gradient / marquee preview
    if (gesture && gesture.mode === "shape") drawShapePreview(gesture);
    if (gesture && gesture.mode === "gradient") drawGradientPreview(gesture);
    if (gesture && gesture.mode === "marquee") {
      octx.save();
      octx.strokeStyle = "#3da0ff";
      octx.setLineDash([5 / scale, 3 / scale]);
      octx.stroke(buildMarqueePath(gesture.start, gesture.end));
      octx.restore();
    }
    if (gesture && gesture.mode === "lasso") {
      octx.save();
      octx.strokeStyle = "#3da0ff";
      octx.beginPath();
      gesture.pts.forEach((p, i) =>
        i ? octx.lineTo(p.x, p.y) : octx.moveTo(p.x, p.y),
      );
      octx.stroke();
      octx.restore();
    }
    if (gesture && gesture.mode === "transform") drawTransformOverlay(gesture);
    if (gesture && gesture.mode === "clone" && state.lastClone.set) {
      octx.save();
      octx.strokeStyle = "#fff";
      octx.beginPath();
      octx.arc(state.lastClone.x, state.lastClone.y, 6 / scale, 0, Math.PI * 2);
      octx.stroke();
      octx.restore();
    }
    if (
      gesture &&
      gesture.mode === "pixel" &&
      gesture.kind === "heal" &&
      state.healSource.set
    ) {
      octx.save();
      octx.strokeStyle = "#fff";
      octx.beginPath();
      octx.arc(
        state.healSource.x,
        state.healSource.y,
        6 / scale,
        0,
        Math.PI * 2,
      );
      octx.stroke();
      octx.restore();
    }
    if (state.grid) {
      octx.save();
      octx.lineWidth = 1 / scale;
      octx.strokeStyle = "rgba(110,135,190,0.22)";
      octx.beginPath();
      for (let x = 50; x < state.doc.w; x += 50) {
        octx.moveTo(x, 0);
        octx.lineTo(x, state.doc.h);
      }
      for (let y = 50; y < state.doc.h; y += 50) {
        octx.moveTo(0, y);
        octx.lineTo(state.doc.w, y);
      }
      octx.stroke();
      octx.strokeStyle = "rgba(110,135,190,0.4)";
      octx.beginPath();
      for (let x = 100; x < state.doc.w; x += 100) {
        octx.moveTo(x, 0);
        octx.lineTo(x, state.doc.h);
      }
      for (let y = 100; y < state.doc.h; y += 100) {
        octx.moveTo(0, y);
        octx.lineTo(state.doc.w, y);
      }
      octx.stroke();
      octx.restore();
    }
    drawPenOverlay();
    drawRulers();
    drawGuides();
  }

  function drawPenOverlay() {
    const { scale } = state.view;
    if (state.penDraft && state.penDraft.anchors.length) {
      const d = state.penDraft;
      octx.save();
      octx.strokeStyle = state.fg;
      octx.lineWidth = 1.5 / scale;
      octx.stroke(buildPenPath(d.anchors, d.closed));
      octx.fillStyle = "#fff";
      octx.strokeStyle = state.fg;
      octx.lineWidth = 1 / scale;
      for (const a of d.anchors) {
        if (a.hOut) {
          octx.beginPath();
          octx.moveTo(a.x, a.y);
          octx.lineTo(a.hOut.x, a.hOut.y);
          octx.stroke();
        }
        if (a.hIn) {
          octx.beginPath();
          octx.moveTo(a.x, a.y);
          octx.lineTo(a.hIn.x, a.hIn.y);
          octx.stroke();
        }
        octx.fillRect(a.x - 3 / scale, a.y - 3 / scale, 6 / scale, 6 / scale);
        octx.strokeRect(a.x - 3 / scale, a.y - 3 / scale, 6 / scale, 6 / scale);
      }
      if (gesture && gesture.mode === "pen") {
        const lastA = d.anchors[d.anchors.length - 1];
        octx.setLineDash([4 / scale, 4 / scale]);
        octx.beginPath();
        octx.moveTo(lastA.x, lastA.y);
        octx.lineTo(gesture.end.x, gesture.end.y);
        octx.stroke();
        octx.setLineDash([]);
      }
      octx.restore();
    }
    if (state.penPath) {
      octx.save();
      octx.strokeStyle = "rgba(61,160,255,0.9)";
      octx.lineWidth = 1 / scale;
      octx.setLineDash([6 / scale, 4 / scale]);
      octx.stroke(buildPenPath(state.penPath.anchors, state.penPath.closed));
      octx.setLineDash([]);
      octx.fillStyle = "#fff";
      for (const a of state.penPath.anchors) {
        octx.fillRect(a.x - 2 / scale, a.y - 2 / scale, 4 / scale, 4 / scale);
      }
      octx.restore();
    }
  }

  function drawRulers() {
    const dpr = window.devicePixelRatio || 1;
    const { scale, ox, oy } = state.view;
    const W = overlay.width / dpr,
      H = overlay.height / dpr;
    octx.save();
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.fillStyle = "rgba(52,53,58,0.96)";
    octx.fillRect(0, 0, W, RULER);
    octx.fillRect(0, RULER, RULER, H - RULER);
    octx.strokeStyle = "rgba(255,255,255,0.22)";
    octx.lineWidth = 1;
    octx.beginPath();
    octx.moveTo(0, RULER + 0.5);
    octx.lineTo(W, RULER + 0.5);
    octx.moveTo(RULER + 0.5, RULER);
    octx.lineTo(RULER + 0.5, H);
    octx.stroke();
    const steps = [10, 25, 50, 100, 200, 500];
    const step = steps.find((s) => s * scale >= 40) || 500;
    octx.fillStyle = "#b6b9c0";
    octx.font = "9px sans-serif";
    for (
      let x = Math.ceil(-ox / scale / step) * step;
      ox + x * scale < W;
      x += step
    ) {
      const sx = ox + x * scale;
      if (sx < RULER - 1) continue;
      octx.fillRect(sx, RULER - 6, 1, 6);
      octx.fillText(String(x), sx + 3, RULER - 8);
    }
    for (
      let y = Math.ceil(-oy / scale / step) * step;
      oy + y * scale < H;
      y += step
    ) {
      const sy = oy + y * scale;
      if (sy < RULER - 1) continue;
      octx.fillRect(RULER - 6, sy, 6, 1);
    }
    octx.restore();
  }

  function drawGuides() {
    if (!state.guides.length) return;
    const dpr = window.devicePixelRatio || 1;
    const { scale, ox, oy } = state.view;
    const W = overlay.width / dpr,
      H = overlay.height / dpr;
    octx.save();
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.strokeStyle = "#4f8ef7";
    octx.lineWidth = 1;
    for (const g of state.guides) {
      if (g.axis === "y") {
        const sy = Math.round(oy + g.pos * scale) + 0.5;
        octx.beginPath();
        octx.moveTo(RULER, sy);
        octx.lineTo(W, sy);
        octx.stroke();
      } else {
        const sx = Math.round(ox + g.pos * scale) + 0.5;
        octx.beginPath();
        octx.moveTo(sx, RULER);
        octx.lineTo(sx, H);
        octx.stroke();
      }
    }
    octx.restore();
  }

  function drawShapePreview(g) {
    const c = octx;
    c.save();
    c.globalAlpha = state.opacity;
    c.strokeStyle = state.fg;
    c.fillStyle = state.bg;
    c.lineWidth = state.size;
    c.beginPath();
    if (state.tool === "line") {
      c.moveTo(g.start.x, g.start.y);
      c.lineTo(g.end.x, g.end.y);
    } else if (state.tool === "rectangle") {
      c.rect(g.start.x, g.start.y, g.end.x - g.start.x, g.end.y - g.start.y);
    } else {
      const cx = (g.start.x + g.end.x) / 2,
        cy = (g.start.y + g.end.y) / 2;
      c.ellipse(
        cx,
        cy,
        Math.abs(g.end.x - g.start.x) / 2,
        Math.abs(g.end.y - g.start.y) / 2,
        0,
        0,
        Math.PI * 2,
      );
    }
    if (state.fillMode === "fill") c.fill();
    c.stroke();
    c.restore();
  }

  function drawGradientPreview(g) {
    const c = octx;
    const grad = c.createLinearGradient(g.start.x, g.start.y, g.end.x, g.end.y);
    grad.addColorStop(0, state.fg);
    grad.addColorStop(1, state.bg);
    c.save();
    c.globalAlpha = state.opacity;
    c.strokeStyle = grad;
    c.lineWidth = Math.max(2, state.size);
    c.beginPath();
    c.moveTo(g.start.x, g.start.y);
    c.lineTo(g.end.x, g.end.y);
    c.stroke();
    c.restore();
  }

  // rAF render loop. Gestures that only touch the overlay (shape/line/
  // marquee/lasso/pen/transform previews, in-progress strokes, guide drags)
  // schedule an overlay-only frame so the display composite is skipped.
  let rafOverlayOnly = false;
  function scheduleFrame(overlayOnly) {
    if (rafId) {
      rafOverlayOnly = rafOverlayOnly && overlayOnly;
      return;
    }
    rafOverlayOnly = overlayOnly;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      const oo = rafOverlayOnly;
      rafOverlayOnly = false;
      if (!oo) {
        composite();
        drawNavigator();
      }
      drawOverlay();
    });
  }
  function requestRender() {
    scheduleFrame(false);
  }
  function requestOverlay() {
    scheduleFrame(true);
  }

  // ===== Coordinates =====
  const RULER = 18;
  const toDoc = (clientX, clientY) => {
    const r = display.getBoundingClientRect();
    const { scale, ox, oy } = state.view;
    let x = (clientX - r.left - ox) / scale;
    let y = (clientY - r.top - oy) / scale;
    if (state.snap) {
      const tol = 6 / scale;
      for (const g of state.guides) {
        if (g.axis === "x" && Math.abs(x - g.pos) < tol) x = g.pos;
        else if (g.axis === "y" && Math.abs(y - g.pos) < tol) y = g.pos;
      }
      if (state.grid) {
        const gx = Math.round(x / 50) * 50,
          gy = Math.round(y / 50) * 50;
        if (Math.abs(x - gx) < tol) x = gx;
        if (Math.abs(y - gy) < tol) y = gy;
      }
    }
    return { x, y };
  };

  function startGuideDrag(e, guide) {
    const move = (ev) => {
      const r = display.getBoundingClientRect();
      const { scale, ox, oy } = state.view;
      if (guide.axis === "y")
        guide.pos = Math.max(
          0,
          Math.min(state.doc.h, (ev.clientY - r.top - oy) / scale),
        );
      else
        guide.pos = Math.max(
          0,
          Math.min(state.doc.w, (ev.clientX - r.left - ox) / scale),
        );
      requestOverlay();
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    move(e);
  }

  // ===== History =====
  function snapshotDoc() {
    const s = {
      bg: state.bg,
      doc: { w: state.doc.w, h: state.doc.h },
      layers: state.layers.map((L) => ({
        canvas: cloneCanvas(L.canvas),
        opacity: L.opacity,
        blend: L.blend,
        visible: L.visible,
        name: L.name,
        adjust: L.adjust ? JSON.parse(JSON.stringify(L.adjust)) : null,
      })),
      active: state.active,
    };
    return s;
  }

  // 56x38 thumbnail composited straight from the layers — avoids a full
  // display composite and a PNG dataURL round-trip per history push.
  function makeThumb() {
    const tw = 56,
      th = 38;
    const t = makeCanvas(tw, th);
    const tc = t.getContext("2d");
    const s = Math.min(tw / state.doc.w, th / state.doc.h);
    const ox = (tw - state.doc.w * s) / 2,
      oy = (th - state.doc.h * s) / 2;
    tc.fillStyle = state.bg;
    tc.fillRect(0, 0, tw, th);
    for (const L of state.layers) {
      if (!L.visible) continue;
      tc.save();
      tc.globalAlpha = L.opacity;
      tc.globalCompositeOperation = L.blend;
      tc.drawImage(L.canvas, ox, oy, state.doc.w * s, state.doc.h * s);
      tc.restore();
    }
    return t;
  }

  function pushHistory(name) {
    if (historyIndex < history.length - 1) history.length = historyIndex + 1;
    const entry = { name, thumb: makeThumb(), snap: snapshotDoc() };
    history.push(entry);
    historyIndex = history.length - 1;
    if (history.length > MAX_HISTORY) {
      history.shift();
      historyIndex--;
    }
    renderHistory();
    scheduleSave();
  }

  function restoreSnap(snap) {
    state.bg = snap.bg;
    state.doc = { ...snap.doc };
    state.layers = snap.layers.map((L) => ({
      canvas: cloneCanvas(L.canvas),
      opacity: L.opacity,
      blend: L.blend,
      visible: L.visible,
      name: L.name,
      adjust: L.adjust ? JSON.parse(JSON.stringify(L.adjust)) : null,
    }));
    state.active = Math.min(snap.active, state.layers.length - 1);
    state.selection = null;
    state.selectionPath = null;
    renderLayers();
    renderProps();
    requestRender();
  }

  function undo() {
    if (historyIndex <= 0) return setStatus("Nothing to undo");
    historyIndex--;
    restoreSnap(history[historyIndex].snap);
    renderHistory();
    setStatus(`Undo (${historyIndex}/${history.length - 1})`);
  }

  function redo() {
    if (historyIndex >= history.length - 1) return setStatus("Nothing to redo");
    historyIndex++;
    restoreSnap(history[historyIndex].snap);
    renderHistory();
    setStatus(`Redo (${historyIndex}/${history.length - 1})`);
  }

  // ===== Layers =====
  function newLayer(name, canvas) {
    return {
      name: name || `Layer ${state.layers.length}`,
      canvas: canvas || makeCanvas(state.doc.w, state.doc.h),
      opacity: 1,
      blend: "source-over",
      visible: true,
    };
  }

  function addLayer(name) {
    state.layers.push(newLayer(name));
    state.active = state.layers.length - 1;
    pushHistory("New layer");
    renderLayers();
    renderProps();
  }

  function deleteLayer() {
    if (state.layers.length <= 1)
      return setStatus("Cannot delete the last layer");
    state.layers.splice(state.active, 1);
    state.active = Math.max(0, state.active - 1);
    pushHistory("Delete layer");
    renderLayers();
    renderProps();
  }

  function duplicateLayer() {
    const L = activeLayer();
    const copy = newLayer(L.name + " copy", cloneCanvas(L.canvas));
    copy.opacity = L.opacity;
    copy.blend = L.blend;
    if (L.adjust) copy.adjust = JSON.parse(JSON.stringify(L.adjust));
    state.layers.splice(state.active + 1, 0, copy);
    state.active++;
    pushHistory("Duplicate layer");
    renderLayers();
    renderProps();
  }

  function moveLayer(from, to) {
    if (
      from === to ||
      from < 0 ||
      to < 0 ||
      from >= state.layers.length ||
      to >= state.layers.length
    )
      return;
    const [L] = state.layers.splice(from, 1);
    state.layers.splice(to, 0, L);
    state.active = to;
    pushHistory("Reorder layers");
    renderLayers();
    renderProps();
  }

  // ===== Multi-document tabs =====
  function makeTab() {
    return {
      name: "Untitled-" + state.tabSeq++,
      doc: { w: DOC_W, h: DOC_H },
      layers: [newLayer("Background")],
      active: 0,
      bg: state.bg,
      fg: state.fg,
      view: { scale: 1, ox: 0, oy: 0 },
      history: [],
      historyIndex: -1,
    };
  }

  // copy live state into a tab bundle (by reference — safe, state is swapped wholesale)
  function saveStateIntoTab(tab) {
    tab.doc = state.doc;
    tab.layers = state.layers;
    tab.active = state.active;
    tab.bg = state.bg;
    tab.fg = state.fg;
    tab.view = state.view;
    tab.history = history;
    tab.historyIndex = historyIndex;
  }

  function loadTabIntoState(tab) {
    state.doc = tab.doc;
    state.layers = tab.layers;
    state.active = tab.active;
    state.bg = tab.bg;
    state.fg = tab.fg;
    state.view = tab.view;
    state.selection = null;
    state.selectionPath = null;
    state.penDraft = null;
    state.penPath = null;
    gesture = null;
    history = tab.history;
    historyIndex = tab.historyIndex;
    bgColorPicker.value = state.bg;
    colorPicker.value = state.fg;
    renderColorPanel();
  }

  function renderTabs() {
    tabBar.innerHTML = "";
    state.tabs.forEach((t, i) => {
      const el = document.createElement("div");
      el.className = "doc-tab" + (i === state.tabIndex ? " active" : "");
      const label = document.createElement("span");
      label.className = "tab-label";
      label.textContent = t.name;
      const close = document.createElement("button");
      close.className = "tab-close";
      close.textContent = "×";
      close.title = "Close document";
      close.addEventListener("click", (e) => {
        e.stopPropagation();
        closeTab(i);
      });
      el.addEventListener("click", () => switchTab(i));
      el.append(label, close);
      tabBar.append(el);
    });
    const add = document.createElement("button");
    add.className = "tab-add";
    add.textContent = "+";
    add.title = "New document";
    add.addEventListener("click", newTab);
    tabBar.append(add);
  }

  function newTab() {
    if (state.tabs.length) saveStateIntoTab(state.tabs[state.tabIndex]);
    const tab = makeTab();
    state.tabs.push(tab);
    state.tabIndex = state.tabs.length - 1;
    loadTabIntoState(tab);
    fitView();
    pushHistory("New document");
    renderTabs();
    renderLayers();
    renderProps();
    renderHistory();
    requestRender();
    scheduleSave();
  }

  function switchTab(idx) {
    if (idx === state.tabIndex || idx < 0 || idx >= state.tabs.length) return;
    saveStateIntoTab(state.tabs[state.tabIndex]);
    state.tabIndex = idx;
    loadTabIntoState(state.tabs[idx]);
    renderTabs();
    renderLayers();
    renderProps();
    renderHistory();
    requestRender();
  }

  function closeTab(idx) {
    if (state.tabs.length <= 1)
      return setStatus("Cannot close the last document");
    const t = state.tabs[idx];
    if (!confirm('Close "' + t.name + '"? Unsaved changes are lost.')) return;
    state.tabs.splice(idx, 1);
    if (idx <= state.tabIndex) {
      state.tabIndex = Math.min(state.tabIndex, state.tabs.length - 1);
      loadTabIntoState(state.tabs[state.tabIndex]);
      renderLayers();
      renderProps();
      renderHistory();
    }
    renderTabs();
    requestRender();
    scheduleSave();
  }

  // ===== Persistence =====
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 1500);
  }

  // Serialize one layer per tick so a save with many layers never blocks the
  // frame for the full toDataURL cost (each 1200x800 PNG takes ~15ms+).
  let saving = false,
    saveAgain = false;
  function saveNow() {
    if (saving) {
      saveAgain = true;
      return;
    }
    saving = true;
    let payload;
    try {
      if (state.tabs.length) saveStateIntoTab(state.tabs[state.tabIndex]);
      payload = {
        v: 2,
        tabIndex: state.tabIndex,
        tabSeq: state.tabSeq,
        fg: state.fg,
        recent: state.recent,
        tabs: state.tabs.map((t) => ({
          name: t.name,
          doc: t.doc,
          bg: t.bg,
          active: t.active,
          layers: t.layers.map((L) => ({
            name: L.name,
            opacity: L.opacity,
            blend: L.blend,
            visible: L.visible,
            adjust: L.adjust || null,
            data: null,
          })),
        })),
      };
    } catch (err) {
      saving = false;
      setStatus("Autosave failed: " + err.message);
      return;
    }
    const queue = [];
    payload.tabs.forEach((t, ti) =>
      t.layers.forEach((_, li) => queue.push([ti, li])),
    );
    let i = 0;
    const step = () => {
      try {
        if (i < queue.length) {
          const [ti, li] = queue[i++];
          const L = state.tabs[ti].layers[li];
          payload.tabs[ti].layers[li].data = L.canvas.toDataURL("image/png");
          setTimeout(step, 0);
        } else {
          localStorage.setItem(SAVE_KEY_V2, JSON.stringify(payload));
          saving = false;
          if (saveAgain) {
            saveAgain = false;
            saveNow();
          }
        }
      } catch (err) {
        saving = false;
        setStatus("Autosave failed: " + err.message);
      }
    };
    step();
  }

  async function loadTabData(t) {
    const doc = { w: t.doc?.w ?? DOC_W, h: t.doc?.h ?? DOC_H };
    const layers = await Promise.all(
      (t.layers || []).map(
        (L) =>
          new Promise((res) => {
            const img = new Image();
            img.onload = () => {
              const c = makeCanvas(doc.w, doc.h);
              c.getContext("2d").drawImage(img, 0, 0); // saved at doc size — 1:1
              res({
                name: L.name,
                canvas: c,
                opacity: L.opacity ?? 1,
                blend: L.blend || "source-over",
                visible: L.visible !== false,
                adjust: L.adjust || null,
              });
            };
            img.onerror = () => {
              res({
                name: L.name,
                canvas: makeCanvas(doc.w, doc.h),
                opacity: 1,
                blend: "source-over",
                visible: true,
                adjust: null,
              });
            };
            img.src = L.data;
          }),
      ),
    );
    return {
      name: t.name || "Untitled",
      doc,
      layers: layers.length ? layers : [newLayer("Background")],
      active: Math.min(t.active ?? 0, Math.max(0, layers.length - 1)),
      bg: t.bg || "#ffffff",
      fg: state.fg,
      view: { scale: 1, ox: 0, oy: 0 },
      history: [],
      historyIndex: -1,
    };
  }

  async function loadSaved() {
    try {
      const raw2 = localStorage.getItem(SAVE_KEY_V2);
      if (raw2) {
        const d2 = JSON.parse(raw2);
        if (d2 && Array.isArray(d2.tabs) && d2.tabs.length) {
          state.tabs = await Promise.all(d2.tabs.map((t) => loadTabData(t)));
          state.tabIndex = Math.min(d2.tabIndex ?? 0, state.tabs.length - 1);
          state.tabSeq = d2.tabSeq || state.tabs.length + 1;
          if (d2.fg) state.fg = d2.fg;
          if (Array.isArray(d2.recent)) state.recent = d2.recent.slice(0, 12);
          loadTabIntoState(state.tabs[state.tabIndex]);
          renderTabs();
          requestRender();
          setStatus("Restored autosaved documents");
          return true;
        }
      }
      // legacy single-document format
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d || !Array.isArray(d.layers) || !d.layers.length) return false;
      if (d.fg) state.fg = d.fg;
      if (Array.isArray(d.recent)) state.recent = d.recent.slice(0, 12);
      const tab = await loadTabData({
        name: "Untitled-1",
        doc: d.doc,
        bg: d.bg,
        active: d.active,
        layers: d.layers,
      });
      state.tabs = [tab];
      state.tabIndex = 0;
      state.tabSeq = 2;
      loadTabIntoState(tab);
      renderTabs();
      requestRender();
      setStatus("Restored autosaved document");
      return true;
    } catch (err) {
      setStatus("Could not restore save: " + err.message);
      return false;
    }
  }

  // ===== Status =====
  function setStatus(msg) {
    updateStatus(msg);
  }
  let lastStatus = "Ready";
  function updateStatus(msg) {
    if (msg) lastStatus = msg;
    const { x, y } = lastPointer || { x: 0, y: 0 };
    const pos = state.selection ? "Selection active" : "";
    statusBar.textContent = `${lastStatus}  |  ${Math.round(x)}, ${Math.round(y)} px  |  ${Math.round(state.view.scale * 100)}%  ${pos}`;
  }
  let lastPointer = { x: 0, y: 0 };

  // ===== Image import =====
  function importImage(file) {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(state.doc.w / img.width, state.doc.h / img.height, 1);
      const c = makeCanvas(state.doc.w, state.doc.h);
      c.getContext("2d").drawImage(img, 0, 0, img.width * s, img.height * s);
      state.layers.push(newLayer(file.name.replace(/\.[^.]+$/, ""), c));
      state.active = state.layers.length - 1;
      URL.revokeObjectURL(url);
      pushHistory("Import image");
      renderLayers();
      renderProps();
      setStatus("Imported " + file.name);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setStatus("Could not load image");
    };
    img.src = url;
  }

  // ===== Export =====
  function exportImage(format, quality) {
    const c = makeCanvas(state.doc.w, state.doc.h);
    const c2 = c.getContext("2d");
    c2.fillStyle = state.bg;
    c2.fillRect(0, 0, state.doc.w, state.doc.h);
    for (const L of state.layers) {
      if (!L.visible) continue;
      c2.save();
      c2.globalAlpha = L.opacity;
      c2.globalCompositeOperation = L.blend;
      c2.drawImage(L.canvas, 0, 0);
      c2.restore();
    }
    const mime =
      format === "jpeg"
        ? "image/jpeg"
        : format === "webp"
          ? "image/webp"
          : "image/png";
    const ext = format === "jpeg" ? "jpg" : format === "webp" ? "webp" : "png";
    const link = document.createElement("a");
    link.download = `arty-drawing.${ext}`;
    link.href = c.toDataURL(mime, quality ?? 0.92);
    link.click();
    setStatus(`Exported ${ext.toUpperCase()}`);
  }

  // ===== Tool buttons =====
  function buildTools() {
    const groups = [
      ["brush", "pencil", "eraser"],
      ["line", "rectangle", "ellipse", "pen"],
      ["text", "eyedropper", "fill", "gradient"],
      ["marquee", "wand", "lasso"],
      ["move", "transform", "clone"],
      ["heal", "dodge", "burn", "smudge"],
    ];
    let html = "";
    groups.forEach((grp, gi) => {
      if (gi) html += '<div class="tool-separator"></div>';
      for (const id of grp) {
        const t = toolById(id);
        html += `<button class="tool-btn" data-tool="${t.id}" title="${t.name} (${t.key})"><svg width="20" height="20" viewBox="0 0 24 24">${t.icon}</svg></button>`;
      }
    });
    toolButtonsEl.innerHTML = html;
    toolButtonsEl.querySelectorAll(".tool-btn").forEach((btn) => {
      btn.addEventListener("click", () => setTool(btn.dataset.tool));
    });
  }

  const TOOL_OPTIONS = {
    brush: ["size", "opacity", "hardness", "stabilizer"],
    pencil: ["size", "opacity"],
    eraser: ["size", "opacity"],
    dodge: ["size", "opacity"],
    burn: ["size", "opacity"],
    smudge: ["size", "opacity", "hardness"],
    heal: ["size", "opacity", "hardness"],
    line: ["size", "opacity", "fillmode"],
    rectangle: ["size", "opacity", "fillmode"],
    ellipse: ["size", "opacity", "fillmode"],
    pen: ["size", "opacity"],
    text: ["opacity", "font", "fontsize"],
    eyedropper: [],
    fill: ["tolerance"],
    gradient: ["size", "opacity"],
    marquee: ["marqueeshape"],
    wand: ["tolerance"],
    lasso: [],
    move: [],
    transform: [],
    clone: ["size", "opacity"],
  };

  function setTool(tool) {
    state.tool = tool;
    textInput.style.display = "none";
    toolButtonsEl
      .querySelectorAll(".tool-btn")
      .forEach((b) => b.classList.toggle("active", b.dataset.tool === tool));
    toolNameEl.textContent = toolById(tool).name;
    renderToolOptions();
    updateCursorForTool(tool);
    setStatus("Tool: " + toolById(tool).name);
  }

  function renderToolOptions() {
    const keys = TOOL_OPTIONS[state.tool] || [];
    const parts = [];
    const group = (label, inner, val) =>
      `<div class="option-group"><label>${label}</label>${inner}${val != null ? `<span class="val" id="optVal_${label.replace(/\s/g, "")}">${val}</span>` : ""}</div>`;
    if (keys.includes("size"))
      parts.push(
        group(
          "Size",
          `<input type="range" data-opt="size" min="1" max="200" value="${state.size}">`,
          state.size + "px",
        ),
      );
    if (keys.includes("opacity"))
      parts.push(
        group(
          "Opacity",
          `<input type="range" data-opt="opacity" min="1" max="100" value="${Math.round(state.opacity * 100)}">`,
          Math.round(state.opacity * 100) + "%",
        ),
      );
    if (keys.includes("hardness"))
      parts.push(
        group(
          "Hardness",
          `<input type="range" data-opt="hardness" min="0" max="100" value="${Math.round(state.hardness * 100)}">`,
          Math.round(state.hardness * 100) + "%",
        ),
      );
    if (keys.includes("stabilizer"))
      parts.push(
        group(
          "Stabilizer",
          `<input type="range" data-opt="stabilizer" min="0" max="100" value="${Math.round(state.stabilizer * 100)}">`,
          Math.round(state.stabilizer * 100) + "%",
        ),
      );
    if (keys.includes("fillmode"))
      parts.push(
        group(
          "Mode",
          `<select data-opt="fillmode"><option value="stroke"${state.fillMode === "stroke" ? " selected" : ""}>Stroke</option><option value="fill"${state.fillMode === "fill" ? " selected" : ""}>Fill (BG color)</option></select>`,
        ),
      );
    if (keys.includes("font"))
      parts.push(
        group(
          "Font",
          `<select data-opt="font">${FONTS.map((f) => `<option${state.font === f ? " selected" : ""}>${f}</option>`).join("")}</select>`,
        ),
      );
    if (keys.includes("fontsize"))
      parts.push(
        group(
          "Font size",
          `<input type="range" data-opt="fontsize" min="8" max="200" value="${state.fontSize}">`,
          state.fontSize + "px",
        ),
      );
    if (keys.includes("tolerance"))
      parts.push(
        group(
          "Tolerance",
          `<input type="range" data-opt="tolerance" min="0" max="255" value="${state.tolerance}">`,
          String(state.tolerance),
        ),
      );
    if (keys.includes("marqueeshape"))
      parts.push(
        group(
          "Shape",
          `<select data-opt="marqueeshape"><option value="rect"${state.marqueeShape === "rect" ? " selected" : ""}>Rectangle</option><option value="ellipse"${state.marqueeShape === "ellipse" ? " selected" : ""}>Ellipse</option></select>`,
        ),
      );
    if (!parts.length)
      parts.push(
        '<span class="option-group" style="color:var(--text-dim)">No options</span>',
      );
    toolOptionsEl.innerHTML = parts.join("");
    toolOptionsEl.querySelectorAll("[data-opt]").forEach((el) => {
      const key = el.dataset.opt;
      el.addEventListener("input", () => {
        const v = el.value;
        if (key === "size") state.size = +v;
        else if (key === "opacity") state.opacity = +v / 100;
        else if (key === "hardness") state.hardness = +v / 100;
        else if (key === "stabilizer") state.stabilizer = +v / 100;
        else if (key === "fillmode") state.fillMode = v;
        else if (key === "font") state.font = v;
        else if (key === "fontsize") state.fontSize = +v;
        else if (key === "tolerance") state.tolerance = +v;
        else if (key === "marqueeshape") state.marqueeShape = v;
        const valEl = el.parentElement.querySelector(".val");
        if (valEl) {
          if (key === "size") valEl.textContent = state.size + "px";
          else if (key === "opacity")
            valEl.textContent = Math.round(state.opacity * 100) + "%";
          else if (key === "hardness")
            valEl.textContent = Math.round(state.hardness * 100) + "%";
          else if (key === "stabilizer")
            valEl.textContent = Math.round(state.stabilizer * 100) + "%";
          else if (key === "fontsize")
            valEl.textContent = state.fontSize + "px";
          else if (key === "tolerance")
            valEl.textContent = String(state.tolerance);
        }
        if (key === "size") updateCursorForTool(state.tool);
      });
    });
  }

  // ===== Layers panel =====
  function renderLayers() {
    layersList.innerHTML = "";
    for (let i = state.layers.length - 1; i >= 0; i--) {
      const L = state.layers[i];
      const item = document.createElement("div");
      item.className = "layer-item" + (i === state.active ? " active" : "");
      item.draggable = true;
      item.dataset.index = String(i);

      const vis = document.createElement("input");
      vis.type = "checkbox";
      vis.className = "layer-vis";
      vis.checked = L.visible;
      vis.title = "Toggle visibility";
      vis.addEventListener("click", (e) => e.stopPropagation());
      vis.addEventListener("change", () => {
        L.visible = vis.checked;
        pushHistory("Toggle visibility");
        requestRender();
      });

      const thumb = document.createElement("canvas");
      thumb.className = "layer-thumb";
      thumb.width = 34;
      thumb.height = 24;
      const tctx = thumb.getContext("2d");
      if (L.adjust) {
        // adjustment-layer icon: half-filled circle
        tctx.fillStyle = "#2a2b30";
        tctx.fillRect(0, 0, 34, 24);
        tctx.fillStyle = "#fff";
        tctx.beginPath();
        tctx.arc(17, 12, 8, 0, Math.PI * 2);
        tctx.fill();
        tctx.fillStyle = "#111";
        tctx.beginPath();
        tctx.arc(17, 12, 8, -Math.PI / 2, Math.PI / 2);
        tctx.fill();
      } else {
        tctx.drawImage(
          L.canvas,
          0,
          0,
          L.canvas.width,
          L.canvas.height,
          0,
          0,
          34,
          24,
        );
      }

      const nameEl = document.createElement("span");
      nameEl.className = "layer-name";
      nameEl.textContent = L.name;
      nameEl.title = "Double-click to rename";
      nameEl.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        if (L.adjust) {
          editAdjustmentLayer(L);
          return;
        }
        nameEl.contentEditable = "true";
        nameEl.focus();
        document.getSelection().selectAllChildren(nameEl);
      });
      nameEl.addEventListener("blur", () => {
        nameEl.contentEditable = "false";
        L.name = nameEl.textContent.trim() || L.name;
        nameEl.textContent = L.name;
      });
      nameEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          nameEl.blur();
        }
        e.stopPropagation();
      });

      item.addEventListener("click", () => {
        state.active = i;
        renderLayers();
        renderProps();
      });
      item.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/layer-index", String(i));
        e.dataTransfer.effectAllowed = "move";
      });
      item.addEventListener("dragover", (e) => {
        e.preventDefault();
        item.classList.add("drag-over");
      });
      item.addEventListener("dragleave", () =>
        item.classList.remove("drag-over"),
      );
      item.addEventListener("drop", (e) => {
        e.preventDefault();
        item.classList.remove("drag-over");
        const from = +e.dataTransfer.getData("text/layer-index");
        const to = +item.dataset.index; // list is reversed; raw index works both directions
        moveLayer(from, to);
      });

      item.append(vis, thumb, nameEl);
      layersList.append(item);
    }
  }

  // ===== Properties panel =====
  function renderProps() {
    const L = activeLayer();
    if (!L) {
      propsContent.innerHTML = "";
      return;
    }
    propsContent.innerHTML = `
      <div class="prop-row"><label>Opacity</label><input type="range" id="layerOpacity" min="1" max="100" value="${Math.round(L.opacity * 100)}"><span class="val" id="layerOpacityVal">${Math.round(L.opacity * 100)}%</span></div>
      <div class="prop-row"><label>Blend</label><select id="layerBlend">${BLENDS.map((b) => `<option value="${b}"${L.blend === b ? " selected" : ""}>${b}</option>`).join("")}</select></div>
      <div class="prop-row" style="color:var(--text-dim);font-size:10px">Drawing applies to the active layer. Eraser paints the BG color.</div>
    `;
    const op = $("layerOpacity");
    op.addEventListener("input", () => {
      L.opacity = +op.value / 100;
      $("layerOpacityVal").textContent = op.value + "%";
      requestRender();
    });
    op.addEventListener("change", () => pushHistory("Layer opacity"));
    const bl = $("layerBlend");
    bl.addEventListener("change", () => {
      L.blend = bl.value;
      pushHistory("Layer blend mode");
      requestRender();
    });
  }

  // ===== History panel =====
  function renderHistory() {
    historyList.innerHTML = "";
    for (let i = history.length - 1; i >= 0; i--) {
      const entry = history[i];
      const el = document.createElement("button");
      el.className = "history-entry" + (i === historyIndex ? " current" : "");
      const c = document.createElement("canvas");
      c.width = 56;
      c.height = 38;
      c.getContext("2d").drawImage(entry.thumb, 0, 0);
      const span = document.createElement("span");
      span.textContent = entry.name;
      el.append(c, span);
      el.addEventListener("click", () => {
        historyIndex = i;
        restoreSnap(entry.snap);
        renderHistory();
        setStatus(entry.name);
      });
      historyList.append(el);
    }
    historyPos.textContent = historyIndex + 1 + "/" + history.length;
  }

  // ===== Navigator =====
  function drawNavigator() {
    const nw = navCanvas.width,
      nh = navCanvas.height;
    navCtx.clearRect(0, 0, nw, nh);
    const s = Math.min(nw / state.doc.w, nh / state.doc.h);
    navCtx.drawImage(
      display,
      0,
      0,
      display.width,
      display.height,
      (nw - state.doc.w * s) / 2,
      (nh - state.doc.h * s) / 2,
      state.doc.w * s,
      state.doc.h * s,
    );
    // viewport rect
    const r = workspace.getBoundingClientRect();
    const vis = {
      x: -state.view.ox / state.view.scale,
      y: -state.view.oy / state.view.scale,
      w: r.width / state.view.scale,
      h: r.height / state.view.scale,
    };
    navCtx.strokeStyle = "#3da0ff";
    navCtx.lineWidth = 1.5;
    navCtx.strokeRect(
      (nw - state.doc.w * s) / 2 + vis.x * s,
      (nh - state.doc.h * s) / 2 + vis.y * s,
      vis.w * s,
      vis.h * s,
    );
  }

  let navDrag = false;
  navCanvas.addEventListener("pointerdown", (e) => {
    navDrag = true;
    try {
      navCanvas.setPointerCapture(e.pointerId);
    } catch {
      /* best-effort */
    }
    navGoTo(e);
  });
  navCanvas.addEventListener("pointermove", (e) => {
    if (navDrag) navGoTo(e);
  });
  navCanvas.addEventListener("pointerup", () => {
    navDrag = false;
  });
  function navGoTo(e) {
    const r = navCanvas.getBoundingClientRect();
    const nw = navCanvas.width,
      nh = navCanvas.height;
    const s = Math.min(nw / state.doc.w, nh / state.doc.h);
    const dx = (e.clientX - r.left) / (r.width / nw) - nw / 2;
    const dy = (e.clientY - r.top) / (r.height / nh) - nh / 2;
    const docX = dx / s + state.doc.w / 2;
    const docY = dy / s + state.doc.h / 2;
    const wr = workspace.getBoundingClientRect();
    state.view.ox = wr.width / 2 - docX * state.view.scale;
    state.view.oy = wr.height / 2 - docY * state.view.scale;
    requestRender();
  }

  // ===== Zoom / pan =====
  function zoomAt(factor, cx, cy) {
    const { scale, ox, oy } = state.view;
    const ns = Math.min(32, Math.max(0.02, scale * factor));
    const k = ns / scale;
    state.view.ox = cx - (cx - ox) * k;
    state.view.oy = cy - (cy - oy) * k;
    state.view.scale = ns;
    requestRender();
    updateStatus();
  }
  const zoomCenter = (factor) => {
    const r = workspace.getBoundingClientRect();
    zoomAt(factor, r.width / 2, r.height / 2);
  };
  const zoom100 = () => {
    const r = workspace.getBoundingClientRect();
    state.view.scale = 1;
    state.view.ox = (r.width - state.doc.w) / 2;
    state.view.oy = (r.height - state.doc.h) / 2;
    requestRender();
  };

  display.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const r = display.getBoundingClientRect();
        zoomAt(
          e.deltaY < 0 ? 1.15 : 1 / 1.15,
          e.clientX - r.left,
          e.clientY - r.top,
        );
      } else {
        state.view.ox -= e.deltaX;
        state.view.oy -= e.deltaY;
        requestRender();
      }
    },
    { passive: false },
  );

  // ===== Cursor preview =====
  function updateCursorForTool(tool) {
    cursorPreview.style.display = "none";
    display.style.cursor = "default";
    switch (tool) {
      case "brush":
      case "pencil":
      case "dodge":
      case "burn":
      case "smudge":
      case "heal":
        cursorPreview.className = "cursor-preview brush-cursor";
        updateBrushCursor();
        break;
      case "eraser":
      case "clone":
        cursorPreview.className = "cursor-preview eraser-cursor";
        updateEraserCursor();
        break;
      case "line":
      case "rectangle":
      case "ellipse":
      case "pen":
      case "gradient":
      case "marquee":
      case "lasso":
      case "transform":
        display.style.cursor = "crosshair";
        break;
      case "text":
        display.style.cursor = "text";
        break;
      case "eyedropper":
        display.style.cursor = "crosshair";
        break;
      case "fill":
        display.style.cursor = "cell";
        break;
      case "move":
        display.style.cursor = "move";
        break;
      case "wand":
        display.style.cursor = "pointer";
        break;
    }
  }

  function updateBrushCursor() {
    const diameter =
      state.tool === "pencil" ? Math.max(1, state.size * 0.4) : state.size;
    const r = Math.max(0.5, diameter / 2);
    const size = (r + 8) * 2;
    cursorPreview.style.width = size + "px";
    cursorPreview.style.height = size + "px";
    cursorPreview.style.display = "block";
    cursorPreview.innerHTML = `<div class="brush-preview" style="width:${r * 2}px;height:${r * 2}px;"></div><div class="crosshair-h"></div><div class="crosshair-v"></div>`;
  }

  function updateEraserCursor() {
    const s = Math.max(8, state.size * 2);
    cursorPreview.style.width = s + "px";
    cursorPreview.style.height = s + "px";
    cursorPreview.style.display = "block";
    cursorPreview.innerHTML = "";
  }

  function positionCursorPreview(clientX, clientY) {
    if (cursorPreview.style.display === "none") return;
    const r = display.getBoundingClientRect(); // 1.2: position relative to canvas, not workspace
    const x = clientX - r.left;
    const y = clientY - r.top;
    const w = parseFloat(cursorPreview.style.width) || 0;
    const h = parseFloat(cursorPreview.style.height) || 0;
    cursorPreview.style.left = x - w / 2 + "px";
    cursorPreview.style.top = y - h / 2 + "px";
  }

  display.addEventListener("mousemove", (e) => {
    const p = toDoc(e.clientX, e.clientY);
    lastPointer = p;
    updateStatus();
    positionCursorPreview(e.clientX, e.clientY);
  });
  display.addEventListener("mouseleave", () => {
    cursorPreview.style.display = "none";
  });

  // ===== Commit helpers =====
  function paintOnLayer(fn) {
    const L = activeLayer();
    if (L.adjust) {
      setStatus("Adjustment layers can't be painted on");
      return false;
    }
    const c = L.canvas.getContext("2d");
    c.save();
    c.globalAlpha = state.opacity;
    c.globalCompositeOperation =
      L.blend === "source-over" ? "source-over" : L.blend;
    fn(c);
    c.restore();
  }

  function shapePath(c, start, end) {
    c.beginPath();
    if (state.tool === "line") {
      c.moveTo(start.x, start.y);
      c.lineTo(end.x, end.y);
    } else if (state.tool === "rectangle") {
      c.rect(start.x, start.y, end.x - start.x, end.y - start.y);
    } else {
      const cx = (start.x + end.x) / 2,
        cy = (start.y + end.y) / 2;
      c.ellipse(
        cx,
        cy,
        Math.abs(end.x - start.x) / 2,
        Math.abs(end.y - start.y) / 2,
        0,
        0,
        Math.PI * 2,
      );
    }
  }

  function commitShape(start, end, name) {
    paintOnLayer((c) => {
      c.strokeStyle = state.fg;
      c.fillStyle = state.bg;
      c.lineWidth = state.size;
      c.lineCap = "round";
      c.lineJoin = "round";
      shapePath(c, start, end);
      if (state.fillMode === "fill") c.fill();
      c.stroke();
    });
    pushHistory(name);
    requestRender();
  }

  // ===== Brush engine =====
  // 1.8: stroke accumulates on a temp canvas at full alpha, committed once,
  // so overlapping segments never darken the joints.
  function startStroke(p) {
    const temp = makeCanvas(state.doc.w, state.doc.h);
    const tctx = temp.getContext("2d");
    const color = state.tool === "eraser" ? state.bg : state.fg;
    const base =
      state.tool === "pencil"
        ? Math.max(1, state.size * 0.4)
        : state.tool === "eraser"
          ? state.size * 2
          : state.size;
    gesture = {
      mode: "stroke",
      temp,
      tctx,
      color,
      base,
      last: { ...p, p: p.p ?? 0.5 },
      pts: [p],
    };
    stampPoint(tctx, p.x, p.y, radiusFor(p));
  }

  function radiusFor(pt) {
    const g = gesture;
    let r = g.base / 2;
    if (state.tool !== "pencil" && state.tool !== "eraser") {
      r *= 0.4 + 0.6 * (pt.p ?? 0.5); // pressure modulates size
    }
    return Math.max(0.5, r);
  }

  function stampPoint(c, x, y, r) {
    const g = gesture;
    c.fillStyle = g.color;
    if (state.hardness >= 0.98) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    } else {
      const grad = c.createRadialGradient(x, y, r * state.hardness, x, y, r);
      grad.addColorStop(0, g.color);
      grad.addColorStop(1, g.color + "00");
      c.fillStyle = grad;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  }

  function moveStroke(p) {
    const g = gesture;
    const last = g.last;
    // 2.7: stabilizer — ease the pen position toward the pointer
    const k = 1 - state.stabilizer * 0.85;
    let x = last.x + (p.x - last.x) * k;
    let y = last.y + (p.y - last.y) * k;
    const dist = Math.hypot(x - last.x, y - last.y);
    const steps = Math.max(
      1,
      Math.min(64, Math.ceil(dist / Math.max(1, g.base / 4))),
    );
    const pr = (last.p ?? 0.5) + ((p.p ?? 0.5) - (last.p ?? 0.5)) / steps;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      stampPoint(
        g.tctx,
        last.x + (x - last.x) * t,
        last.y + (y - last.y) * t,
        radiusFor({ p: last.p + (pr - last.p) * t }),
      );
    }
    g.last = { x, y, p: p.p ?? 0.5 };
    requestOverlay();
  }

  function endStroke(g) {
    paintOnLayer((c) => c.drawImage(g.temp, 0, 0));
    pushHistory(
      state.tool === "eraser"
        ? "Eraser"
        : state.tool === "pencil"
          ? "Pencil"
          : "Brush stroke",
    );
    requestRender();
  }

  // ===== Clone stamp =====
  function startClone(p) {
    if (!state.lastClone.set) {
      state.lastClone = { x: p.x - 40, y: p.y - 40, set: true };
    }
    gesture = { mode: "clone", last: p };
  }
  function moveClone(p) {
    const g = gesture;
    const dx = p.x - g.last.x,
      dy = p.y - g.last.y;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.min(64, Math.ceil(dist / 2)));
    const L = activeLayer();
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const px = g.last.x + dx * t,
        py = g.last.y + dy * t;
      paintOnLayer((c) => {
        c.save();
        c.beginPath();
        c.arc(px, py, state.size / 2, 0, Math.PI * 2);
        c.clip();
        c.globalAlpha = 1;
        c.drawImage(L.canvas, px - state.lastClone.x, py - state.lastClone.y);
        c.restore();
      });
    }
    g.last = p;
    requestRender();
  }
  function endClone(g) {
    pushHistory("Clone stamp");
    requestRender();
  }

  // ===== Pixel tools: dodge / burn / smudge / heal =====
  function clampBox(x, y, r) {
    const W = state.doc.w,
      H = state.doc.h;
    const x0 = Math.max(0, Math.floor(x - r)),
      y0 = Math.max(0, Math.floor(y - r));
    const x1 = Math.min(W, Math.ceil(x + r)),
      y1 = Math.min(H, Math.ceil(y + r));
    return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
  }

  function startPixel(p) {
    const L = activeLayer();
    const r = Math.max(1, state.size / 2);
    gesture = {
      mode: "pixel",
      kind: state.tool,
      c: L.canvas.getContext("2d"),
      r,
      last: { x: p.x, y: p.y },
    };
    if (state.tool === "smudge") {
      const b = clampBox(p.x, p.y, r);
      gesture.patch = gesture.c.getImageData(b.x, b.y, b.w, b.h);
    }
    if (state.tool === "heal" && !state.healSource.set) {
      state.healSource = { x: p.x - 40, y: p.y - 40, set: true };
    }
    stampPixel(p, p);
  }

  function movePixel(p) {
    const g = gesture;
    const dist = Math.hypot(p.x - g.last.x, p.y - g.last.y);
    const steps = Math.max(
      1,
      Math.min(32, Math.ceil(dist / Math.max(1, g.r / 3))),
    );
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      stampPixel(
        {
          x: g.last.x + (p.x - g.last.x) * t,
          y: g.last.y + (p.y - g.last.y) * t,
        },
        g.last,
      );
    }
    g.last = { x: p.x, y: p.y };
    requestRender();
  }

  function endPixel(g) {
    const names = {
      dodge: "Dodge",
      burn: "Burn",
      smudge: "Smudge",
      heal: "Healing brush",
    };
    pushHistory(names[g.kind] || g.kind);
    requestRender();
  }

  function applySoftMask(tc, cv, r) {
    const w = cv.width,
      h = cv.height;
    const grad = tc.createRadialGradient(
      w / 2,
      h / 2,
      Math.max(0, r * state.hardness),
      w / 2,
      h / 2,
      Math.max(r, 1),
    );
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    tc.save();
    tc.globalCompositeOperation = "destination-in";
    tc.fillStyle = grad;
    tc.fillRect(0, 0, w, h);
    tc.restore();
  }

  function stampPixel(p, from) {
    const g = gesture;
    const c = g.c;
    const r = g.r;
    if (g.kind === "dodge" || g.kind === "burn") {
      const b = clampBox(p.x, p.y, r);
      const img = c.getImageData(b.x, b.y, b.w, b.h);
      const d = img.data;
      const f0 = state.opacity * 0.3;
      for (let yy = 0; yy < b.h; yy++) {
        for (let xx = 0; xx < b.w; xx++) {
          const dist = Math.hypot(xx + b.x - p.x, yy + b.y - p.y);
          if (dist > r) continue;
          const f = f0 * (1 - dist / r);
          const i = (yy * b.w + xx) * 4;
          if (g.kind === "dodge") {
            d[i] = Math.min(255, d[i] + (255 - d[i]) * f);
            d[i + 1] = Math.min(255, d[i + 1] + (255 - d[i + 1]) * f);
            d[i + 2] = Math.min(255, d[i + 2] + (255 - d[i + 2]) * f);
          } else {
            d[i] *= 1 - f;
            d[i + 1] *= 1 - f;
            d[i + 2] *= 1 - f;
          }
        }
      }
      c.putImageData(img, b.x, b.y);
    } else if (g.kind === "smudge") {
      const tmp = makeCanvas(g.patch.width, g.patch.height);
      const tc = tmp.getContext("2d");
      tc.putImageData(g.patch, 0, 0);
      applySoftMask(tc, tmp, r);
      c.save();
      c.globalAlpha = state.opacity;
      c.drawImage(
        tmp,
        Math.round(p.x - g.patch.width / 2),
        Math.round(p.y - g.patch.height / 2),
      );
      c.restore();
      const b = clampBox(p.x, p.y, r);
      g.patch = c.getImageData(b.x, b.y, b.w, b.h);
    } else if (g.kind === "heal") {
      const dx = p.x - from.x,
        dy = p.y - from.y;
      const sb = clampBox(state.healSource.x + dx, state.healSource.y + dy, r);
      const patch = c.getImageData(sb.x, sb.y, sb.w, sb.h);
      const db = clampBox(p.x, p.y, r);
      const dest = c.getImageData(db.x, db.y, db.w, db.h);
      // match the patch's visible brightness to the destination's visible
      // brightness (composited over the bg color) so source texture blends in
      const [br, bgc, bb] = hexToRgb(state.bg);
      let sp = 0,
        sw = 0,
        dp = 0,
        dn = 0;
      const n = Math.min(patch.data.length, dest.data.length);
      for (let i = 0; i < n; i += 4) {
        const pa = patch.data[i + 3] / 255;
        sp += (patch.data[i] + patch.data[i + 1] + patch.data[i + 2]) * pa;
        sw += pa;
        const da = dest.data[i + 3] / 255;
        dp +=
          dest.data[i] * da +
          br * (1 - da) +
          (dest.data[i + 1] * da + bgc * (1 - da)) +
          (dest.data[i + 2] * da + bb * (1 - da));
        dn++;
      }
      const ratio = sw > 0.05 && sp > 24 ? dp / Math.max(1, dn) / (sp / sw) : 1;
      for (let i = 0; i < patch.data.length; i += 4) {
        if (!patch.data[i + 3]) continue;
        patch.data[i] = clamp255(patch.data[i] * ratio);
        patch.data[i + 1] = clamp255(patch.data[i + 1] * ratio);
        patch.data[i + 2] = clamp255(patch.data[i + 2] * ratio);
      }
      const tmp = makeCanvas(patch.width, patch.height);
      const tc = tmp.getContext("2d");
      tc.putImageData(patch, 0, 0);
      applySoftMask(tc, tmp, r);
      c.save();
      c.globalAlpha = state.opacity;
      c.drawImage(
        tmp,
        Math.round(p.x - patch.width / 2),
        Math.round(p.y - patch.height / 2),
      );
      c.restore();
    }
  }

  // ===== Text tool =====
  // 1.5: in-canvas editing instead of prompt()
  function placeTextInput(p) {
    const { scale, ox, oy } = state.view;
    textInput.style.display = "block";
    textInput.style.left = ox + p.x * scale + "px";
    textInput.style.top = oy + (p.y - state.fontSize * 0.9) * scale + "px";
    textInput.style.fontSize = state.fontSize * scale + "px";
    textInput.style.fontFamily = state.font;
    textInput.style.color = state.fg;
    textInput.value = "";
    // focus after mousedown's default focus handling, or the browser steals it back
    setTimeout(() => {
      if (textInput.style.display !== "none") textInput.focus();
    }, 0);
  }

  function commitText() {
    const text = textInput.value;
    textInput.style.display = "none";
    textInput.value = "";
    if (!text) return;
    const { scale, ox, oy } = state.view;
    const x = (parseFloat(textInput.style.left) - ox) / scale;
    const y =
      (parseFloat(textInput.style.top) - oy) / scale + state.fontSize * 0.8;
    paintOnLayer((c) => {
      c.fillStyle = state.fg;
      c.font = `${state.fontSize}px ${state.font}`;
      c.textBaseline = "alphabetic";
      c.fillText(text, x, y);
    });
    pushHistory("Text");
    requestRender();
  }

  textInput.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter") commitText();
    else if (e.key === "Escape") textInput.style.display = "none";
  });
  textInput.addEventListener("blur", () => {
    if (textInput.style.display !== "none") commitText();
  });

  // ===== Eyedropper =====
  function sampleColor(p) {
    const dpr = window.devicePixelRatio || 1;
    const { scale, ox, oy } = state.view;
    const px = Math.round((ox + p.x * scale) * dpr);
    const py = Math.round((oy + p.y * scale) * dpr);
    const d = dctx.getImageData(
      Math.max(0, Math.min(display.width - 1, px)),
      Math.max(0, Math.min(display.height - 1, py)),
      1,
      1,
    ).data;
    const hex =
      "#" +
      [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, "0")).join("");
    state.fg = hex;
    colorPicker.value = hex;
    renderColorPanel();
    addRecent(hex);
    setStatus("Picked " + hex);
  }

  // ===== Flood fill =====
  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return [0, 0, 0];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function floodMask(x, y, tol) {
    const { w, h } = state.doc;
    const L = activeLayer();
    const d = L.canvas.getContext("2d").getImageData(0, 0, w, h).data;
    const xi = Math.round(x),
      yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= w || yi >= h) return null;
    const si = (yi * w + xi) * 4;
    const sr = d[si],
      sg = d[si + 1],
      sb = d[si + 2];
    const match = (i) =>
      Math.abs(d[i] - sr) <= tol &&
      Math.abs(d[i + 1] - sg) <= tol &&
      Math.abs(d[i + 2] - sb) <= tol;
    const mask = new Uint8Array(w * h);
    const stack = [xi + yi * w];
    mask[stack[0]] = 1;
    while (stack.length) {
      const idx = stack.pop();
      const cx = idx % w,
        cy = (idx / w) | 0;
      const nb = [idx - 1, idx + 1, idx - w, idx + w];
      for (const n of nb) {
        if (n < 0 || n >= w * h || mask[n]) continue;
        const nx = n % w;
        if (cx === 0 && nx === w - 1) continue; // no horizontal wrap
        if (cx === w - 1 && nx === 0) continue;
        if (match(n * 4)) {
          mask[n] = 1;
          stack.push(n);
        }
      }
    }
    return mask;
  }

  function applyFill(p) {
    const mask = floodMask(p.x, p.y, state.tolerance);
    if (!mask) return setStatus("No fill (tolerance too low?)");
    const { w, h } = state.doc;
    const L = activeLayer();
    const c = L.canvas.getContext("2d");
    const img = c.getImageData(0, 0, w, h);
    const d = img.data;
    const [r, g, b] = hexToRgb(state.fg);
    for (let i = 0; i < w * h; i++) {
      if (!mask[i]) continue;
      const j = i * 4;
      d[j] = r;
      d[j + 1] = g;
      d[j + 2] = b;
      d[j + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    pushHistory("Fill");
    requestRender();
  }

  // ===== Gradient =====
  function commitGradient(start, end) {
    paintOnLayer((c) => {
      const grad = c.createLinearGradient(start.x, start.y, end.x, end.y);
      grad.addColorStop(0, state.fg);
      grad.addColorStop(1, state.bg);
      c.strokeStyle = grad;
      c.lineWidth = Math.max(2, state.size);
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(start.x, start.y);
      c.lineTo(end.x, end.y);
      c.stroke();
    });
    pushHistory("Gradient");
    requestRender();
  }

  // ===== Pen tool (Bézier paths) =====
  function buildPenPath(anchors, closed) {
    const path = new Path2D();
    if (!anchors.length) return path;
    const n = anchors.length;
    path.moveTo(anchors[0].x, anchors[0].y);
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const a = anchors[i],
        b = anchors[(i + 1) % n];
      if (a.hOut || b.hIn) {
        path.bezierCurveTo(
          a.hOut ? a.hOut.x : a.x,
          a.hOut ? a.hOut.y : a.y,
          b.hIn ? b.hIn.x : b.x,
          b.hIn ? b.hIn.y : b.y,
          b.x,
          b.y,
        );
      } else {
        path.lineTo(b.x, b.y);
      }
    }
    if (closed) path.closePath();
    return path;
  }

  function endPen(g) {
    const d = state.penDraft;
    if (!d) return;
    const vec = { x: g.end.x - g.start.x, y: g.end.y - g.start.y };
    const dragged = Math.hypot(vec.x, vec.y) > 3 / state.view.scale;
    const prev = d.anchors[d.anchors.length - 1];
    const anchor = {
      x: g.start.x,
      y: g.start.y,
      hIn: null,
      hOut: null,
      userHandle: false,
    };
    if (dragged) {
      // drag sets symmetric user handles
      anchor.hOut = { x: g.start.x + vec.x, y: g.start.y + vec.y };
      anchor.hIn = { x: g.start.x - vec.x, y: g.start.y - vec.y };
      anchor.userHandle = true;
    }
    d.anchors.push(anchor);
    if (prev && !prev.userHandle) {
      // auto-handle toward the new anchor; never clobber a dragged handle
      prev.hOut = {
        x: prev.x + (anchor.x - prev.x) / 3,
        y: prev.y + (anchor.y - prev.y) / 3,
      };
    }
    requestRender();
  }

  function finishPen() {
    const d = state.penDraft;
    state.penDraft = null;
    if (!d || d.anchors.length < 2) {
      requestRender();
      return;
    }
    state.penPath = { anchors: d.anchors, closed: d.closed };
    setStatus(
      d.closed
        ? "Path closed — Edit ▸ Stroke Path / Fill Path"
        : "Path complete — Edit ▸ Stroke Path / Fill Path",
    );
    requestRender();
  }

  function strokePenPath() {
    if (!state.penPath) return;
    const path = buildPenPath(state.penPath.anchors, state.penPath.closed);
    paintOnLayer((c) => {
      c.save();
      c.strokeStyle = state.fg;
      c.lineWidth = Math.max(1, state.size);
      c.lineJoin = "round";
      c.lineCap = "round";
      c.globalAlpha = state.opacity;
      c.stroke(path);
      c.restore();
    });
    pushHistory("Stroke path");
    requestRender();
  }

  function fillPenPath() {
    if (!state.penPath) return;
    const path = buildPenPath(state.penPath.anchors, state.penPath.closed);
    paintOnLayer((c) => {
      c.save();
      c.fillStyle = state.fg;
      c.globalAlpha = state.opacity;
      c.fill(path);
      c.restore();
    });
    pushHistory("Fill path");
    requestRender();
  }

  // ===== Selections =====
  function buildMarqueePath(start, end) {
    const p = new Path2D();
    if (state.marqueeShape === "ellipse") {
      const cx = (start.x + end.x) / 2,
        cy = (start.y + end.y) / 2;
      p.ellipse(
        cx,
        cy,
        Math.abs(end.x - start.x) / 2,
        Math.abs(end.y - start.y) / 2,
        0,
        0,
        Math.PI * 2,
      );
    } else {
      p.rect(
        Math.min(start.x, end.x),
        Math.min(start.y, end.y),
        Math.abs(end.x - start.x),
        Math.abs(end.y - start.y),
      );
    }
    return p;
  }

  function rasterizePath(path) {
    const { w, h } = state.doc;
    const tmp = makeCanvas(w, h);
    const c = tmp.getContext("2d");
    c.fillStyle = "#fff";
    c.fill(path, "evenodd");
    const d = c.getImageData(0, 0, w, h).data;
    const mask = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) mask[i] = d[i * 4 + 3] > 127 ? 1 : 0;
    return mask;
  }

  function setSelection(mask, path) {
    state.selection = mask;
    state.selectionPath = path;
    requestRender();
  }

  function clearSelection() {
    state.selection = null;
    state.selectionPath = null;
    requestRender();
    setStatus("Selection cleared");
  }

  function commitMarquee(start, end) {
    const path = buildMarqueePath(start, end);
    setSelection(rasterizePath(path), path);
    setStatus("Selection made");
  }

  function commitLasso(pts) {
    if (pts.length < 3) return clearSelection();
    const p = new Path2D();
    p.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) p.lineTo(pts[i].x, pts[i].y);
    p.closePath();
    setSelection(rasterizePath(p), p);
    setStatus("Selection made");
  }

  function applyWand(p) {
    const mask = floodMask(p.x, p.y, state.tolerance);
    if (!mask) return setStatus("Wand: no match");
    // build path from mask bounds for ants (approx: bounding box)
    const { w, h } = state.doc;
    let minX = w,
      minY = h,
      maxX = -1,
      maxY = -1;
    for (let i = 0; i < w * h; i++) {
      if (!mask[i]) continue;
      const x = i % w,
        y = (i / w) | 0;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (maxX < 0) return;
    const path = new Path2D();
    path.rect(minX, minY, maxX - minX + 1, maxY - minY + 1);
    setSelection(mask, path);
    setStatus("Wand selection made");
  }

  function selectionOps(op) {
    const mask = state.selection;
    if (!mask) return setStatus("No selection");
    const { w, h } = state.doc;
    const L = activeLayer();
    const c = L.canvas.getContext("2d");
    if (op === "fill") {
      const img = c.getImageData(0, 0, w, h);
      const d = img.data;
      const [r, g, b] = hexToRgb(state.fg);
      for (let i = 0; i < w * h; i++) {
        if (!mask[i]) continue;
        const j = i * 4;
        d[j] = r;
        d[j + 1] = g;
        d[j + 2] = b;
        d[j + 3] = 255;
      }
      c.putImageData(img, 0, 0);
      pushHistory("Fill selection");
    } else if (op === "delete") {
      const img = c.getImageData(0, 0, w, h);
      const d = img.data;
      for (let i = 0; i < w * h; i++) {
        if (mask[i]) d[i * 4 + 3] = 0;
      }
      c.putImageData(img, 0, 0);
      pushHistory("Delete selection");
    } else if (op === "copy") {
      const nc = makeCanvas(w, h);
      const nc2 = nc.getContext("2d");
      nc2.drawImage(L.canvas, 0, 0);
      const img = nc2.getImageData(0, 0, w, h);
      const d = img.data;
      for (let i = 0; i < w * h; i++) {
        if (!mask[i]) d[i * 4 + 3] = 0;
      }
      nc2.putImageData(img, 0, 0);
      state.layers.push(newLayer("Copy of " + L.name, nc));
      state.active = state.layers.length - 1;
      pushHistory("Copy to new layer");
      renderLayers();
      renderProps();
    }
    requestRender();
  }

  // ===== Pointer state machine =====
  display.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    try {
      display.setPointerCapture(e.pointerId);
    } catch {
      /* capture is best-effort */
    }
    const p = toDoc(e.clientX, e.clientY);
    p.p = e.pressure && e.pressure > 0 ? e.pressure : 0.5;
    lastPointer = p;

    // Rulers / guides: drag from a ruler to create, drag a guide line to move
    if (e.button === 0) {
      const dr = display.getBoundingClientRect();
      const cx = e.clientX - dr.left,
        cy = e.clientY - dr.top;
      const { scale: vs, ox: vox, oy: voy } = state.view;
      const hitGuide = state.guides.find((g) =>
        g.axis === "y"
          ? Math.abs(cy - (voy + g.pos * vs)) < 3
          : Math.abs(cx - (vox + g.pos * vs)) < 3,
      );
      if (hitGuide) {
        startGuideDrag(e, hitGuide);
        return;
      }
      if (cy < RULER || cx < RULER) {
        const guide =
          cy < RULER
            ? { axis: "y", pos: (cy - voy) / vs }
            : { axis: "x", pos: (cx - vox) / vs };
        state.guides.push(guide);
        startGuideDrag(e, guide);
        return;
      }
    }

    if (state.spaceDown || e.button === 1) {
      gesture = { mode: "pan", lastClient: { x: e.clientX, y: e.clientY } };
      return;
    }
    if (state.tool === "eyedropper") {
      sampleColor(p);
      return;
    }
    if (activeLayer().adjust && PAINT_TOOLS.has(state.tool)) {
      setStatus("Adjustment layers can't be painted on — select a pixel layer");
      return;
    }
    if (state.tool === "fill") {
      applyFill(p);
      return;
    }
    if (state.tool === "wand") {
      applyWand(p);
      return;
    }

    switch (state.tool) {
      case "brush":
      case "pencil":
      case "eraser":
        startStroke(p);
        break;
      case "line":
      case "rectangle":
      case "ellipse":
        gesture = { mode: "shape", start: p, end: p };
        requestRender();
        break;
      case "pen": {
        if (!state.penDraft) state.penDraft = { anchors: [], closed: false };
        state.penPath = null;
        const d = state.penDraft;
        const tol = 6 / state.view.scale;
        if (
          d.anchors.length >= 3 &&
          Math.hypot(p.x - d.anchors[0].x, p.y - d.anchors[0].y) < tol
        ) {
          d.closed = true;
          finishPen();
          return;
        }
        if (d.anchors.length >= 2) {
          const lastA = d.anchors[d.anchors.length - 1];
          if (Math.hypot(p.x - lastA.x, p.y - lastA.y) < tol) {
            finishPen();
            return;
          }
        }
        gesture = { mode: "pen", start: p, end: p };
        break;
      }
      case "gradient":
        gesture = { mode: "gradient", start: p, end: p };
        requestRender();
        break;
      case "marquee":
        gesture = { mode: "marquee", start: p, end: p };
        requestRender();
        break;
      case "lasso":
        gesture = { mode: "lasso", pts: [p] };
        requestRender();
        break;
      case "text":
        placeTextInput(p);
        break;
      case "dodge":
      case "burn":
      case "smudge":
      case "heal":
        if (e.altKey && state.tool === "heal") {
          state.healSource = { x: p.x, y: p.y, set: true };
          requestRender();
          return;
        }
        startPixel(p);
        break;
      case "clone":
        if (e.altKey) {
          state.lastClone = { x: p.x, y: p.y, set: true };
          requestRender();
        } else {
          startClone(p);
        }
        break;
      case "move":
        gesture = { mode: "move", start: p, off: { x: 0, y: 0 } };
        break;
      case "transform":
        hitTransformHandle(p);
        break;
    }
  });

  display.addEventListener("pointermove", (e) => {
    const p = toDoc(e.clientX, e.clientY);
    p.p = e.pressure && e.pressure > 0 ? e.pressure : 0.5;
    if (!gesture) return;
    switch (gesture.mode) {
      case "stroke":
        moveStroke(p);
        break;
      case "clone":
        moveClone(p);
        break;
      case "pixel":
        movePixel(p);
        break;
      case "pan": {
        state.view.ox += e.clientX - gesture.lastClient.x;
        state.view.oy += e.clientY - gesture.lastClient.y;
        gesture.lastClient = { x: e.clientX, y: e.clientY };
        requestRender();
        break;
      }
      case "shape":
      case "gradient":
      case "marquee":
      case "pen":
        gesture.end = p;
        requestOverlay();
        break;
      case "lasso":
        gesture.pts.push(p);
        requestOverlay();
        break;
      case "move":
        gesture.off = moveOffset = {
          x: p.x - gesture.start.x,
          y: p.y - gesture.start.y,
        };
        requestRender();
        break;
      case "transform":
        updateTransformParams(p, e);
        requestOverlay();
        break;
    }
  });

  display.addEventListener("pointerup", (e) => {
    if (!gesture) return;
    const g = gesture;
    gesture = null;
    const p = toDoc(e.clientX, e.clientY);
    switch (g.mode) {
      case "stroke":
        endStroke(g);
        break;
      case "clone":
        endClone(g);
        break;
      case "pixel":
        endPixel(g);
        break;
      case "shape":
        commitShape(g.start, p, toolById(state.tool).name);
        break;
      case "gradient":
        commitGradient(g.start, p);
        break;
      case "pen":
        endPen(g);
        break;
      case "marquee":
        commitMarquee(g.start, p);
        break;
      case "lasso":
        commitLasso(g.pts);
        break;
      case "move":
        commitMove(g.off);
        break;
      case "transform":
        commitTransform(g);
        break;
    }
    updateStatus();
  });

  display.addEventListener("pointercancel", () => {
    gesture = null;
    requestRender();
  });

  // Move tool: preview via moveOffset (see composite), commit by translating pixels
  let moveOffset = { x: 0, y: 0 };
  function commitMove(off) {
    if (!off || (off.x === 0 && off.y === 0)) return;
    const L = activeLayer();
    const c = L.canvas.getContext("2d");
    const tmp = makeCanvas(L.canvas.width, L.canvas.height);
    tmp.getContext("2d").drawImage(L.canvas, off.x, off.y);
    c.clearRect(0, 0, L.canvas.width, L.canvas.height);
    c.drawImage(tmp, 0, 0);
    moveOffset = { x: 0, y: 0 };
    pushHistory("Move layer");
    requestRender();
  }

  // ===== Transform tool =====
  // params: scale {x,y}, rotate (rad), skewX (rad), around active-layer bbox center
  let tfBox = null; // {x, y, w, h} of active layer content
  function computeTfBox() {
    const L = activeLayer();
    const w = L.canvas.width,
      h = L.canvas.height;
    const d = L.canvas.getContext("2d").getImageData(0, 0, w, h).data;
    let minX = w,
      minY = h,
      maxX = -1,
      maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return { x: 0, y: 0, w: state.doc.w, h: state.doc.h }; // empty layer
    return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  }

  function tfMatrix(g) {
    const cos = Math.cos(g.rotate),
      sin = Math.sin(g.rotate);
    const tan = Math.tan(g.skewX);
    // rotate * skewX * scale
    return [
      cos * g.scale.x,
      sin * g.scale.x,
      tan * cos * g.scale.x - sin * g.scale.y,
      tan * sin * g.scale.x + cos * g.scale.y,
    ];
  }

  function tfCenter(g) {
    const b = g.box;
    const m = tfMatrix(g);
    const cx = b.x + b.w / 2,
      cy = b.y + b.h / 2;
    return {
      x: m[0] * (cx - cx) + m[2] * (cy - cy) + cx,
      y: m[1] * (cx - cx) + m[3] * (cy - cy) + cy,
    };
  }

  function drawTransformOverlay(g) {
    const c = octx;
    const b = g.box;
    const m = tfMatrix(g);
    const cx = b.x + b.w / 2,
      cy = b.y + b.h / 2;
    const pts = [
      [b.x, b.y],
      [b.x + b.w, b.y],
      [b.x + b.w, b.y + b.h],
      [b.x, b.y + b.h],
    ].map(([px, py]) => ({
      x: m[0] * (px - cx) + m[2] * (py - cy) + cx,
      y: m[1] * (px - cx) + m[3] * (py - cy) + cy,
    }));
    c.save();
    c.strokeStyle = "#3da0ff";
    c.lineWidth = 1.5 / state.view.scale;
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.closePath();
    c.stroke();
    // rotation handle
    const topMid = {
      x: (pts[0].x + pts[1].x) / 2,
      y: (pts[0].y + pts[1].y) / 2,
    };
    const rotPt = {
      x: topMid.x + (Math.sin(-g.rotate) * 30) / state.view.scale,
      y: topMid.y + (Math.cos(-g.rotate) * -30) / state.view.scale,
    };
    c.beginPath();
    c.moveTo(topMid.x, topMid.y);
    c.lineTo(rotPt.x, rotPt.y);
    c.stroke();
    const hs = 5 / state.view.scale;
    c.fillStyle = "#fff";
    for (const p of pts) {
      c.fillRect(p.x - hs, p.y - hs, hs * 2, hs * 2);
    }
    c.beginPath();
    c.arc(rotPt.x, rotPt.y, hs, 0, Math.PI * 2);
    c.fill();
    c.restore();
    g.screenPts = pts;
    g.rotPt = rotPt;
    g.topMid = topMid;
  }

  function hitTransformHandle(p) {
    tfBox = computeTfBox();
    const g = {
      mode: "transform",
      box: tfBox,
      scale: { x: 1, y: 1 },
      rotate: 0,
      skewX: 0,
    };
    drawTransformOverlay(g);
    const tol = 10 / state.view.scale;
    const near = (q) => Math.hypot(p.x - q.x, p.y - q.y) <= tol;
    if (near(g.rotPt)) {
      g.handle = "rotate";
      gesture = g;
      return;
    }
    const idx = g.screenPts.findIndex(near);
    if (idx >= 0) {
      g.handle = ["nw", "ne", "se", "sw"][idx];
      gesture = g;
      return;
    }
    if (near(g.topMid)) {
      g.handle = "skew";
      gesture = g;
      return;
    }
    if (
      p.x >= g.box.x &&
      p.x <= g.box.x + g.box.w &&
      p.y >= g.box.y &&
      p.y <= g.box.y + g.box.h
    ) {
      g.handle = "move";
      g.grab = { x: p.x, y: p.y };
      gesture = g;
      return;
    }
    gesture = null;
  }

  function updateTransformParams(p, e) {
    const g = gesture;
    const b = g.box;
    const cx = b.x + b.w / 2,
      cy = b.y + b.h / 2;
    if (g.handle === "rotate") {
      let ang = Math.atan2(p.y - cy, p.x - cx) + Math.PI / 2;
      if (e.shiftKey) ang = Math.round(ang / (Math.PI / 4)) * (Math.PI / 4);
      g.rotate = ang;
    } else if (g.handle === "skew") {
      g.skewX = Math.max(
        -1.2,
        Math.min(1.2, Math.atan2(p.y - cy, p.x - cx) * 0.5),
      );
    } else if (g.handle === "move") {
      g.offX = p.x - g.grab.x || 0;
      g.offY = p.y - g.grab.y || 0;
    } else if (g.handle) {
      // scale: distance from center in pre-transform space
      const m = tfMatrix({
        ...g,
        scale: { x: 1, y: 1 },
        rotate: g.rotate,
        skewX: g.skewX,
      });
      const inv = invert2x2([m[0], m[1], m[2], m[3]]);
      const lx = inv[0] * (p.x - cx) + inv[1] * (p.y - cy);
      const ly = inv[2] * (p.x - cx) + inv[3] * (p.y - cy);
      const sx = Math.max(0.02, Math.min(20, Math.abs(lx) / (b.w / 2)));
      const sy = Math.max(0.02, Math.min(20, Math.abs(ly) / (b.h / 2)));
      g.scale.x = sx;
      g.scale.y = sy; // all four corners scale both axes
    }
  }

  function invert2x2(m) {
    const det = m[0] * m[3] - m[2] * m[1];
    return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det];
  }

  function commitTransform(g) {
    const changed =
      g.scale.x !== 1 ||
      g.scale.y !== 1 ||
      g.rotate !== 0 ||
      g.skewX !== 0 ||
      g.offX ||
      g.offY;
    if (!changed) return;
    const L = activeLayer();
    const out = makeCanvas(state.doc.w, state.doc.h);
    const oc = out.getContext("2d");
    const b = g.box;
    const cx = b.x + b.w / 2,
      cy = b.y + b.h / 2;
    const m = tfMatrix(g);
    oc.setTransform(
      m[0],
      m[1],
      m[2],
      m[3],
      (g.offX || 0) + cx - (m[0] * cx + m[2] * cy),
      (g.offY || 0) + cy - (m[1] * cx + m[3] * cy),
    );
    oc.drawImage(L.canvas, 0, 0);
    L.canvas = out;
    pushHistory("Transform");
    renderLayers();
    requestRender();
  }

  // ===== Crop =====
  function cropDialog() {
    openModal(
      "Crop",
      [
        {
          key: "w",
          label: "Width",
          type: "range",
          min: 100,
          max: state.doc.w,
          value: state.doc.w,
        },
        {
          key: "h",
          label: "Height",
          type: "range",
          min: 100,
          max: state.doc.h,
          value: state.doc.h,
        },
      ],
      (vals) => {
        const w = Math.round(vals.w),
          h = Math.round(vals.h);
        for (const L of state.layers) {
          const nc = makeCanvas(w, h);
          nc.getContext("2d").drawImage(L.canvas, 0, 0, w, h, 0, 0, w, h);
          L.canvas = nc;
        }
        state.doc = { w, h };
        pushHistory("Crop");
        renderLayers();
        requestRender();
      },
    );
  }

  // ===== Modal system =====
  let modalCtx = null;
  function openModal(title, controls, onApply, previewFn) {
    modalTitle.textContent = title;
    modalBody.innerHTML = "";
    const preview = makeCanvas(state.doc.w, state.doc.h);
    const pctx = preview.getContext("2d");
    const pv = document.createElement("canvas");
    pv.className = "preview";
    pv.width = 400;
    pv.height = Math.round((400 * state.doc.h) / state.doc.w);
    modalBody.append(pv);
    const vals = {};
    const controlsEl = document.createElement("div");
    modalBody.append(controlsEl);
    for (const ctl of controls) {
      const row = document.createElement("div");
      row.className = "prop-row";
      const lab = document.createElement("label");
      lab.textContent = ctl.label;
      const inp = document.createElement("input");
      inp.type = ctl.type || "range";
      inp.min = ctl.min;
      inp.max = ctl.max;
      inp.value = ctl.value;
      const val = document.createElement("span");
      val.className = "val";
      val.textContent = String(ctl.value);
      inp.addEventListener("input", () => {
        vals[ctl.key] = +inp.value;
        val.textContent = String(inp.value);
        refresh();
      });
      row.append(lab, inp, val);
      controlsEl.append(row);
      vals[ctl.key] = ctl.value;
    }
    const pctx2 = pv.getContext("2d");
    function refresh() {
      pctx.clearRect(0, 0, preview.width, preview.height);
      pctx.fillStyle = state.bg;
      pctx.fillRect(0, 0, state.doc.w, state.doc.h);
      for (const L of state.layers) {
        if (!L.visible) continue;
        pctx.save();
        pctx.globalAlpha = L.opacity;
        pctx.globalCompositeOperation = L.blend;
        pctx.drawImage(L.canvas, 0, 0);
        pctx.restore();
      }
      if (previewFn) previewFn(pctx, vals);
      pctx2.clearRect(0, 0, pv.width, pv.height);
      pctx2.drawImage(preview, 0, 0);
    }
    modalCtx = { onApply, vals, refresh };
    try {
      refresh();
    } catch {
      /* preview fns may need post-open state */
    }
    modal.hidden = false;
  }
  function closeModal() {
    modal.hidden = true;
    modalCtx = null;
  }
  modalApplyBtn.addEventListener("click", () => {
    if (!modalCtx) return;
    modalCtx.onApply(modalCtx.vals);
    closeModal();
  });
  modalCancelBtn.addEventListener("click", closeModal);
  modalCloseBtn.addEventListener("click", closeModal);

  // ===== Adjustments (CSS-filter based) =====
  function applyAdjustment(filter, name) {
    const L = activeLayer();
    const tmp = makeCanvas(L.canvas.width, L.canvas.height);
    const t = tmp.getContext("2d");
    t.filter = filter;
    t.drawImage(L.canvas, 0, 0);
    L.canvas = tmp;
    pushHistory(name);
    renderLayers();
    requestRender();
  }

  const ADJ_KINDS = {
    brightness: {
      title: "Brightness / Contrast",
      controls: [
        { key: "b", label: "Brightness", min: -100, max: 100, value: 0 },
        { key: "c", label: "Contrast", min: -100, max: 100, value: 0 },
      ],
      filter: (v) => `brightness(${100 + v.b}%) contrast(${100 + v.c}%)`,
    },
    hue: {
      title: "Hue / Saturation",
      controls: [
        { key: "h", label: "Hue", min: -180, max: 180, value: 0 },
        { key: "s", label: "Saturation", min: -100, max: 100, value: 0 },
      ],
      filter: (v) => `hue-rotate(${v.h}deg) saturate(${100 + v.s}%)`,
    },
    colorize: {
      title: "Colorize",
      controls: [
        { key: "h", label: "Hue", min: 0, max: 360, value: 200 },
        { key: "s", label: "Amount", min: 0, max: 100, value: 60 },
      ],
      filter: (v) => `saturate(${100 + v.s * 3}%) hue-rotate(${v.h - 200}deg)`,
    },
    grayscale: {
      title: "Black & White",
      controls: [{ key: "a", label: "Amount", min: 0, max: 100, value: 100 }],
      filter: (v) => `grayscale(${v.a}%)`,
    },
    sepia: {
      title: "Sepia",
      controls: [{ key: "a", label: "Amount", min: 0, max: 100, value: 100 }],
      filter: (v) => `sepia(${v.a}%)`,
    },
    invert: {
      title: "Invert",
      controls: [{ key: "a", label: "Amount", min: 0, max: 100, value: 100 }],
      filter: (v) => `invert(${v.a}%)`,
    },
  };

  function previewAdjustment(pctx, cfg, vals) {
    const tmp = makeCanvas(state.doc.w, state.doc.h);
    const tctx = tmp.getContext("2d");
    tctx.filter = cfg.filter(vals);
    tctx.drawImage(pctx.canvas, 0, 0);
    pctx.clearRect(0, 0, state.doc.w, state.doc.h);
    pctx.fillStyle = state.bg;
    pctx.fillRect(0, 0, state.doc.w, state.doc.h);
    pctx.drawImage(tmp, 0, 0);
  }

  function adjustmentDialog(kind) {
    const cfg = ADJ_KINDS[kind];
    openModal(
      cfg.title,
      cfg.controls,
      (vals) => {
        applyAdjustment(cfg.filter(vals), cfg.title);
      },
      (pctx, vals) => {
        // preview: draw filtered version over base (base already drawn by refresh)
        previewAdjustment(pctx, cfg, vals);
      },
    );
  }

  function addAdjustmentLayer(kind) {
    if (kind === "curves") {
      curvesDialog("create");
      return;
    }
    const cfg = ADJ_KINDS[kind];
    const controls = cfg.controls.map((c) => ({ ...c }));
    openModal(
      cfg.title,
      controls,
      (vals) => {
        const L = newLayer(cfg.title);
        L.adjust = { kind, params: { ...vals } };
        state.layers.splice(state.active + 1, 0, L);
        state.active = state.layers.indexOf(L);
        pushHistory("Adjustment: " + cfg.title);
        renderLayers();
        renderProps();
        requestRender();
      },
      (pctx, vals) => previewAdjustment(pctx, cfg, vals),
    );
  }

  function editAdjustmentLayer(L) {
    if (L.adjust.kind === "curves") {
      curvesDialog(L);
      return;
    }
    const cfg = ADJ_KINDS[L.adjust.kind];
    if (!cfg) return;
    const controls = cfg.controls.map((c) => ({
      ...c,
      value: L.adjust.params[c.key] ?? c.value,
    }));
    openModal(
      cfg.title,
      controls,
      (vals) => {
        L.adjust.params = { ...vals };
        pushHistory("Adjust " + cfg.title);
        requestRender();
      },
      (pctx, vals) => previewAdjustment(pctx, cfg, vals),
    );
  }

  // Curves (single LUT applied to all channels)
  function curvesDialog(adjLayer) {
    openModal(
      "Curves",
      [],
      (vals) => {
        const lut = vals.lut;
        if (!lut) return;
        if (adjLayer === "create") {
          const L = newLayer("Curves");
          L.adjust = { kind: "curves", lut: [...lut] };
          state.layers.splice(state.active + 1, 0, L);
          state.active = state.layers.indexOf(L);
          pushHistory("Adjustment: Curves");
          renderLayers();
          renderProps();
        } else if (adjLayer) {
          adjLayer.adjust = { kind: "curves", lut: [...lut] };
          pushHistory("Adjust Curves");
          renderLayers();
        } else {
          const L = activeLayer();
          const c = L.canvas.getContext("2d");
          const img = c.getImageData(0, 0, L.canvas.width, L.canvas.height);
          const d = img.data;
          for (let i = 0; i < d.length; i += 4) {
            d[i] = lut[d[i]];
            d[i + 1] = lut[d[i + 1]];
            d[i + 2] = lut[d[i + 2]];
          }
          c.putImageData(img, 0, 0);
          pushHistory("Curves");
        }
        requestRender();
      },
      (pctx, vals) => {
        const lut = vals.lut;
        if (!lut) return;
        const img = pctx.getImageData(0, 0, state.doc.w, state.doc.h);
        const d = img.data;
        for (let i = 0; i < d.length; i += 4) {
          d[i] = lut[d[i]];
          d[i + 1] = lut[d[i + 1]];
          d[i + 2] = lut[d[i + 2]];
        }
        pctx.putImageData(img, 0, 0);
      },
    );
    // interactive curve control
    const lut = Array.from({ length: 256 }, (_, i) => i);
    modalCtx.vals.lut = lut;
    const curveCanvas = makeCanvas(160, 160);
    curveCanvas.style.width = "100%";
    curveCanvas.className = "preview curve-canvas";
    const cctx = curveCanvas.getContext("2d");
    modalBody.insertBefore(curveCanvas, modalBody.lastElementChild);
    let cp = { x: 0.5, y: 0.5 };
    function bezier(t) {
      const u = 1 - t;
      const p0 = 0,
        p1 = 0.5,
        p2 = cp.x,
        p3 = 1;
      const q0 = 0,
        q1 = 0.5,
        q2 = cp.y,
        q3 = 1;
      return {
        x:
          u * u * u * p0 +
          3 * u * u * t * p1 +
          3 * u * t * t * p2 +
          t * t * t * p3,
        y:
          u * u * u * q0 +
          3 * u * u * t * q1 +
          3 * u * t * t * q2 +
          t * t * t * q3,
      };
    }
    function clamp01(v) {
      return Math.max(0, Math.min(1, v));
    }
    function drawCurve() {
      cctx.clearRect(0, 0, 160, 160);
      cctx.strokeStyle = "#6e717a";
      cctx.strokeRect(0.5, 0.5, 159, 159);
      cctx.strokeStyle = "#3da0ff";
      cctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const pt = bezier(i / 64);
        const px = 159 - pt.x * 159,
          py = 159 - pt.y * 159;
        i ? cctx.lineTo(px, py) : cctx.moveTo(px, py);
      }
      cctx.stroke();
      cctx.fillStyle = "#fff";
      cctx.beginPath();
      cctx.arc(159 - cp.x * 159, 159 - cp.y * 159, 5, 0, Math.PI * 2);
      cctx.fill();
    }
    // numeric solve for t given x (bisection)
    function solveT(x) {
      let lo = 0,
        hi = 1;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (bezier(mid).x < x) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    }
    function rebuildLut2() {
      for (let i = 0; i < 256; i++) {
        const t = solveT(i / 255);
        lut[i] = Math.round(255 * clamp01(bezier(t).y));
      }
    }
    rebuildLut2();
    drawCurve();
    modalCtx.refresh(); // initial refresh ran before lut existed
    let dragging = false;
    curveCanvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      try {
        curveCanvas.setPointerCapture(e.pointerId);
      } catch {
        /* best-effort */
      }
      curveMove(e);
    });
    curveCanvas.addEventListener("pointermove", (e) => {
      if (dragging) curveMove(e);
    });
    curveCanvas.addEventListener("pointerup", () => {
      dragging = false;
    });
    function curveMove(e) {
      const r = curveCanvas.getBoundingClientRect();
      cp.x = clamp01((e.clientX - r.left) / r.width);
      cp.y = clamp01(1 - (e.clientY - r.top) / r.height);
      rebuildLut2();
      drawCurve();
      modalCtx.refresh();
    }
  }

  // ===== Filters (pixel ops) =====
  // ===== WebGL filter pipeline (GPU blur/noise, 2D fallback) =====
  let glState = null;
  function glCtx() {
    if (glState) return glState.gl;
    try {
      const cv = document.createElement("canvas");
      cv.width = 1;
      cv.height = 1;
      const gl = cv.getContext("webgl") || cv.getContext("experimental-webgl");
      if (!gl) {
        glState = { gl: null };
        return null;
      }
      glState = { gl, progs: {} };
      return gl;
    } catch {
      glState = { gl: null };
      return null;
    }
  }
  const GL_VS =
    "attribute vec2 a_pos;varying vec2 v_uv;void main(){v_uv=vec2(a_pos.x*0.5+0.5,0.5-a_pos.y*0.5);gl_Position=vec4(a_pos,0.0,1.0);}";
  const GL_FS_BLUR =
    "precision highp float;varying vec2 v_uv;uniform sampler2D u_tex;uniform float u_texel;uniform float u_radius;uniform float u_dir;void main(){float sigma=max(u_radius*0.5,0.5);float tx=u_dir==0.0?u_texel:0.0;float ty=u_dir==0.0?0.0:u_texel;float total=0.0;vec4 sum=vec4(0.0);for(int i=-16;i<=16;i++){float x=float(i);float w=exp(-(x*x)/(2.0*sigma*sigma));sum+=texture2D(u_tex,v_uv+vec2(tx,ty)*x)*w;total+=w;}gl_FragColor=sum/total;}";
  const GL_FS_NOISE =
    "precision highp float;varying vec2 v_uv;uniform sampler2D u_tex;uniform float u_amount;uniform float u_seed;float rand(vec2 co){return fract(sin(dot(co,vec2(12.9898,78.233))+u_seed)*43758.5453);}void main(){vec4 c=texture2D(u_tex,v_uv);float n=(rand(v_uv*vec2(1234.5,987.6))-0.5)*u_amount;gl_FragColor=vec4(c.rgb+n,c.a);}";
  function glCreateProgram(gl, fsSrc) {
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, GL_VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(prog));
    return prog;
  }
  function glGetProgram(kind) {
    const gl = glCtx();
    if (!gl) return null;
    if (!glState.progs[kind]) {
      let p;
      try {
        p = glCreateProgram(gl, kind === "blur" ? GL_FS_BLUR : GL_FS_NOISE);
      } catch {
        return null;
      }
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW,
      );
      glState.progs[kind] = {
        prog: p,
        vbo,
        a_pos: gl.getAttribLocation(p, "a_pos"),
        u_tex: gl.getUniformLocation(p, "u_tex"),
        u_texel: gl.getUniformLocation(p, "u_texel"),
        u_radius: gl.getUniformLocation(p, "u_radius"),
        u_dir: gl.getUniformLocation(p, "u_dir"),
        u_amount: gl.getUniformLocation(p, "u_amount"),
        u_seed: gl.getUniformLocation(p, "u_seed"),
      };
    }
    return glState.progs[kind];
  }
  function glMakeFBO(gl, w, h) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      w,
      h,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      tex,
      0,
    );
    return { tex, fbo };
  }
  function glUpload(gl, src) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    return tex;
  }
  function glRenderPass(pi, tex, target, w, h, uniforms) {
    const gl = glState.gl;
    gl.useProgram(pi.prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.viewport(0, 0, w, h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(pi.u_tex, 0);
    for (const k in uniforms) gl.uniform1f(pi[k], uniforms[k]);
    gl.bindBuffer(gl.ARRAY_BUFFER, pi.vbo);
    gl.enableVertexAttribArray(pi.a_pos);
    gl.vertexAttribPointer(pi.a_pos, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function glReadBack(gl, fbo, w, h) {
    const buf = new Uint8Array(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    const out = makeCanvas(w, h);
    const octx = out.getContext("2d");
    const img = octx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      img.data.set(
        buf.subarray(y * w * 4, (y + 1) * w * 4),
        (h - 1 - y) * w * 4,
      );
    }
    octx.putImageData(img, 0, 0);
    return out;
  }
  function webglBlur(src, radius) {
    const gl = glCtx();
    const pi = glGetProgram("blur");
    if (!gl || !pi) return null;
    try {
      const w = src.width,
        h = src.height;
      const srcTex = glUpload(gl, src);
      const fboA = glMakeFBO(gl, w, h);
      const fboB = glMakeFBO(gl, w, h);
      glRenderPass(pi, srcTex, fboA, w, h, {
        u_texel: 1 / w,
        u_radius: radius,
        u_dir: 0,
      });
      glRenderPass(pi, fboA.tex, fboB, w, h, {
        u_texel: 1 / h,
        u_radius: radius,
        u_dir: 1,
      });
      const out = glReadBack(gl, fboB.fbo, w, h);
      gl.deleteTexture(srcTex);
      gl.deleteTexture(fboA.tex);
      gl.deleteFramebuffer(fboA.fbo);
      gl.deleteTexture(fboB.tex);
      gl.deleteFramebuffer(fboB.fbo);
      return out;
    } catch {
      return null;
    }
  }
  function webglNoise(src, amount) {
    const gl = glCtx();
    const pi = glGetProgram("noise");
    if (!gl || !pi) return null;
    try {
      const w = src.width,
        h = src.height;
      const srcTex = glUpload(gl, src);
      const fbo = glMakeFBO(gl, w, h);
      // shader: n = (hash-0.5)*u_amount in normalized [0,1] space; 2D fallback
      // gives n = (rand-0.5)*2*amount, so match with u_amount = 2*amount/255
      glRenderPass(pi, srcTex, fbo, w, h, {
        u_amount: (2 * amount) / 255,
        u_seed: Math.random() * 100,
      });
      const out = glReadBack(gl, fbo.fbo, w, h);
      gl.deleteTexture(srcTex);
      gl.deleteTexture(fbo.tex);
      gl.deleteFramebuffer(fbo.fbo);
      return out;
    } catch {
      return null;
    }
  }

  function filterDialog(kind) {
    // each apply(ctx, vals) mutates ctx in place; ctx must already contain the image
    const cfg = {
      blur: {
        title: "Gaussian Blur",
        controls: [{ key: "r", label: "Radius", min: 1, max: 30, value: 4 }],
        apply: (c, v) => {
          const gpu = webglBlur(c.canvas, v.r);
          if (gpu) {
            c.clearRect(0, 0, c.canvas.width, c.canvas.height);
            c.drawImage(gpu, 0, 0);
            return;
          }
          const tmp = makeCanvas(c.canvas.width, c.canvas.height);
          const t = tmp.getContext("2d");
          t.filter = `blur(${v.r}px)`;
          t.drawImage(c.canvas, 0, 0);
          c.clearRect(0, 0, c.canvas.width, c.canvas.height);
          c.drawImage(tmp, 0, 0);
        },
      },
      noise: {
        title: "Add Noise",
        controls: [{ key: "a", label: "Amount", min: 1, max: 100, value: 25 }],
        apply: (c, v) => {
          const gpu = webglNoise(c.canvas, v.a / 2);
          if (gpu) {
            c.clearRect(0, 0, c.canvas.width, c.canvas.height);
            c.drawImage(gpu, 0, 0);
            return;
          }
          const img = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
          const d = img.data;
          const a = v.a / 2;
          for (let i = 0; i < d.length; i += 4) {
            const n = (Math.random() - 0.5) * 2 * a;
            d[i] = clamp255(d[i] + n);
            d[i + 1] = clamp255(d[i + 1] + n);
            d[i + 2] = clamp255(d[i + 2] + n);
          }
          c.putImageData(img, 0, 0);
        },
      },
      sharpen: {
        title: "Sharpen",
        controls: [{ key: "a", label: "Amount", min: 1, max: 100, value: 50 }],
        apply: (c, v) => {
          const tmp = makeCanvas(c.canvas.width, c.canvas.height);
          const t = tmp.getContext("2d");
          t.filter = `contrast(${100 + v.a * 0.3}%) brightness(${100 + v.a * 0.05}%)`;
          t.drawImage(c.canvas, 0, 0);
          c.clearRect(0, 0, c.canvas.width, c.canvas.height);
          c.drawImage(tmp, 0, 0);
        },
      },
      pixelate: {
        title: "Pixelate",
        controls: [
          { key: "s", label: "Block size", min: 2, max: 40, value: 8 },
        ],
        apply: (c, v) => {
          const w = c.canvas.width,
            h = c.canvas.height;
          const s = v.s;
          const small = makeCanvas(Math.ceil(w / s), Math.ceil(h / s));
          small
            .getContext("2d")
            .drawImage(c.canvas, 0, 0, small.width, small.height);
          c.imageSmoothingEnabled = false;
          c.clearRect(0, 0, w, h);
          c.drawImage(small, 0, 0, small.width, small.height, 0, 0, w, h);
          c.imageSmoothingEnabled = true;
        },
      },
      emboss: {
        title: "Emboss",
        controls: [
          { key: "a", label: "Strength", min: 1, max: 100, value: 50 },
        ],
        apply: (c, v) => {
          const w = c.canvas.width,
            h = c.canvas.height;
          const src = c.getImageData(0, 0, w, h).data;
          const out = c.createImageData(w, h);
          const d = out.data;
          const k = v.a / 100;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const i = (y * w + x) * 4;
              const l = src[(y * w + Math.max(0, x - 1)) * 4];
              const t = src[Math.max(0, y - 1) * w * 4 + x * 4];
              const val = clamp255(128 + (src[i] - l) * k + (src[i] - t) * k);
              d[i] = d[i + 1] = d[i + 2] = val;
              d[i + 3] = src[i + 3];
            }
          }
          c.putImageData(out, 0, 0);
        },
      },
    }[kind];
    openModal(
      cfg.title,
      cfg.controls,
      (vals) => {
        const L = activeLayer();
        const tmp = makeCanvas(L.canvas.width, L.canvas.height);
        const tctx = tmp.getContext("2d");
        tctx.drawImage(L.canvas, 0, 0);
        cfg.apply(tctx, vals);
        L.canvas = tmp;
        pushHistory(cfg.title);
        renderLayers();
        requestRender();
      },
      (pctx, vals) => {
        const tmp = makeCanvas(state.doc.w, state.doc.h);
        const tctx = tmp.getContext("2d");
        tctx.drawImage(pctx.canvas, 0, 0);
        cfg.apply(tctx, vals);
        pctx.clearRect(0, 0, state.doc.w, state.doc.h);
        pctx.fillStyle = state.bg;
        pctx.fillRect(0, 0, state.doc.w, state.doc.h);
        pctx.drawImage(tmp, 0, 0);
      },
    );
  }
  function clamp255(v) {
    return Math.max(0, Math.min(255, Math.round(v)));
  }

  // ===== Color panel =====
  function rgbToHsl([r, g, b]) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b),
      min = Math.min(r, g, b);
    let h = 0,
      s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
  }

  function hslToHex(h, s, l) {
    s /= 100;
    l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) =>
      l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return (
      "#" +
      [f(0), f(8), f(4)]
        .map((v) =>
          Math.round(v * 255)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")
    );
  }

  function setFg(hex) {
    state.fg = hex;
    colorPicker.value = hex;
    renderColorPanel();
    scheduleSave();
  }

  function setBg(hex) {
    state.bg = hex;
    bgColorPicker.value = hex;
    requestRender();
    scheduleSave();
  }

  function renderColorPanel() {
    const [h, s, l] = rgbToHsl(hexToRgb(state.fg));
    hSlider.value = h;
    sSlider.value = s;
    lSlider.value = l;
    hVal.textContent = h;
    sVal.textContent = s;
    lVal.textContent = l;
    hexInput.value = state.fg;
    recentColorsEl.innerHTML = "";
    for (const c of state.recent) {
      const b = document.createElement("button");
      b.className = "recent-swatch";
      b.style.background = c;
      b.title = c;
      b.addEventListener("click", () => {
        setFg(c);
        addRecent(c);
      });
      recentColorsEl.append(b);
    }
  }

  function addRecent(hex) {
    state.recent = [hex, ...state.recent.filter((c) => c !== hex)].slice(0, 12);
    renderColorPanel();
    scheduleSave();
  }

  function syncHslFromFg() {
    const [h, s, l] = rgbToHsl(hexToRgb(state.fg));
    hSlider.value = h;
    sSlider.value = s;
    lSlider.value = l;
    hVal.textContent = h;
    sVal.textContent = s;
    lVal.textContent = l;
  }

  for (const [slider, valEl, idx] of [
    [hSlider, hVal, 0],
    [sSlider, sVal, 1],
    [lSlider, lVal, 2],
  ]) {
    slider.addEventListener("input", () => {
      const [h, s, l] = [hSlider, sSlider, lSlider].map((x) => +x.value);
      valEl.textContent = slider.value;
      setFg(hslToHex(h, s, l));
      syncHslFromFg();
    });
  }

  hexInput.addEventListener("change", () => {
    const v = hexInput.value.trim();
    if (/^#?[0-9a-f]{6}$/i.test(v)) setFg(v.startsWith("#") ? v : "#" + v);
    else hexInput.value = state.fg;
  });

  colorPicker.addEventListener("input", (e) => {
    setFg(e.target.value);
  });
  colorPicker.addEventListener("change", () => addRecent(state.fg));
  bgColorPicker.addEventListener("input", (e) => {
    setBg(e.target.value);
  });

  $("swapColorBtn").addEventListener("click", swapColors);
  $("defaultColorBtn").addEventListener("click", () => {
    setFg("#000000");
    setBg("#ffffff");
  });
  function swapColors() {
    const t = state.fg;
    setFg(state.bg);
    setBg(t);
  }

  // ===== File actions =====

  function clearActiveLayer() {
    const L = activeLayer();
    L.canvas.getContext("2d").clearRect(0, 0, L.canvas.width, L.canvas.height);
    pushHistory("Clear layer"); // 1.10: history is kept
    renderLayers();
    requestRender();
  }

  function exportDialog() {
    openModal(
      "Export",
      [{ key: "q", label: "Quality", min: 10, max: 100, value: 92 }],
      (vals) => {
        const fmt = $("exportFormat");
        exportImage(fmt ? fmt.value : "png", vals.q / 100);
      },
    );
    const row = document.createElement("div");
    row.className = "prop-row";
    row.innerHTML =
      '<label>Format</label><select id="exportFormat"><option value="png">PNG</option><option value="jpeg">JPG</option><option value="webp">WebP</option></select>';
    modalBody.append(row);
  }

  // ===== Menus =====
  const MENU_DEFS = [
    {
      id: "file",
      entries: [
        { label: "New", kbd: "", act: newTab },
        { label: "Open…", kbd: "", act: () => fileInput.click() },
        { sep: true },
        {
          label: "Save",
          kbd: "",
          act: () => {
            saveNow();
            setStatus("Saved");
          },
        },
        { label: "Export…", kbd: "", act: exportDialog },
      ],
    },
    {
      id: "edit",
      entries: [
        { label: "Undo", kbd: "Ctrl+Z", act: undo },
        { label: "Redo", kbd: "Ctrl+Y", act: redo },
        { sep: true },
        { label: "Fill Selection", kbd: "", act: () => selectionOps("fill") },
        {
          label: "Delete Selection",
          kbd: "Del",
          act: () => selectionOps("delete"),
        },
        {
          label: "Copy Selection to New Layer",
          kbd: "",
          act: () => selectionOps("copy"),
        },
        { label: "Deselect", kbd: "Ctrl+D", act: clearSelection },
        { sep: true },
        { label: "Stroke Path", kbd: "", act: strokePenPath },
        { label: "Fill Path", kbd: "", act: fillPenPath },
        {
          label: "Cancel Path",
          kbd: "Esc",
          act: () => {
            state.penDraft = null;
            state.penPath = null;
            requestRender();
          },
        },
        { sep: true },
        { label: "Clear Layer", kbd: "", act: clearActiveLayer },
      ],
    },
    {
      id: "view",
      entries: [
        { label: "Zoom In", kbd: "Ctrl+=", act: () => zoomCenter(1.25) },
        { label: "Zoom Out", kbd: "Ctrl+-", act: () => zoomCenter(0.8) },
        {
          label: "Fit to Window",
          kbd: "Ctrl+0",
          act: () => {
            fitView();
            requestRender();
          },
        },
        { label: "Actual Size (100%)", kbd: "Ctrl+1", act: zoom100 },
        { sep: true },
        {
          label: "Grid",
          kbd: "",
          act: () => {
            state.grid = !state.grid;
            requestRender();
          },
        },
        {
          label: "Snap to Guides/Grid",
          kbd: "",
          act: () => {
            state.snap = !state.snap;
            requestRender();
          },
        },
        {
          label: "Clear Guides",
          kbd: "",
          act: () => {
            state.guides = [];
            requestRender();
          },
        },
      ],
    },
    {
      id: "image",
      entries: [
        { label: "Crop…", kbd: "", act: cropDialog },
        {
          sub: "Adjustments",
          entries: [
            {
              label: "Brightness / Contrast…",
              act: () => adjustmentDialog("brightness"),
            },
            { label: "Hue / Saturation…", act: () => adjustmentDialog("hue") },
            { label: "Colorize…", act: () => adjustmentDialog("colorize") },
            {
              label: "Black & White…",
              act: () => adjustmentDialog("grayscale"),
            },
            { label: "Sepia…", act: () => adjustmentDialog("sepia") },
            { label: "Invert…", act: () => adjustmentDialog("invert") },
            { label: "Curves…", act: curvesDialog },
          ],
        },
        {
          sub: "New Adjustment Layer",
          entries: [
            {
              label: "Brightness / Contrast…",
              act: () => addAdjustmentLayer("brightness"),
            },
            {
              label: "Hue / Saturation…",
              act: () => addAdjustmentLayer("hue"),
            },
            { label: "Colorize…", act: () => addAdjustmentLayer("colorize") },
            {
              label: "Black & White…",
              act: () => addAdjustmentLayer("grayscale"),
            },
            { label: "Sepia…", act: () => addAdjustmentLayer("sepia") },
            { label: "Invert…", act: () => addAdjustmentLayer("invert") },
            { label: "Curves…", act: () => addAdjustmentLayer("curves") },
          ],
        },
        {
          sub: "Filters",
          entries: [
            { label: "Gaussian Blur…", act: () => filterDialog("blur") },
            { label: "Add Noise…", act: () => filterDialog("noise") },
            { label: "Sharpen…", act: () => filterDialog("sharpen") },
            { label: "Pixelate…", act: () => filterDialog("pixelate") },
            { label: "Emboss…", act: () => filterDialog("emboss") },
          ],
        },
      ],
    },
  ];

  function buildMenus() {
    for (const m of MENU_DEFS) {
      const dd = $("menu-" + m.id);
      for (const e of m.entries) {
        if (e.sep) {
          const s = document.createElement("div");
          s.className = "menu-sep";
          dd.append(s);
          continue;
        }
        if (e.sub) {
          const wrap = document.createElement("div");
          wrap.className = "menu-sub";
          const btn = document.createElement("button");
          btn.className = "menu-entry";
          btn.textContent = e.sub;
          const sub = document.createElement("div");
          sub.className = "menu-dropdown";
          for (const se of e.entries) {
            const b2 = document.createElement("button");
            b2.className = "menu-entry";
            b2.textContent = se.label;
            b2.addEventListener("click", () => {
              closeMenus();
              se.act();
            });
            sub.append(b2);
          }
          wrap.append(btn, sub);
          dd.append(wrap);
          continue;
        }
        const btn = document.createElement("button");
        btn.className = "menu-entry";
        btn.innerHTML = `<span>${e.label}</span><span class="kbd">${e.kbd || ""}</span>`;
        btn.addEventListener("click", () => {
          closeMenus();
          e.act();
        });
        dd.append(btn);
      }
    }
    document.querySelectorAll(".menu-wrap > .menu-item").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const wrap = btn.parentElement;
        const wasOpen = wrap.classList.contains("open");
        closeMenus();
        if (!wasOpen) wrap.classList.add("open");
      });
    });
    document.addEventListener("click", closeMenus);
  }
  function closeMenus() {
    document
      .querySelectorAll(".menu-wrap.open")
      .forEach((w) => w.classList.remove("open"));
  }

  // ===== Keyboard shortcuts =====
  document.addEventListener("keydown", (e) => {
    const tag = e.target.tagName;
    if (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      e.target.isContentEditable
    )
      return;

    if (e.key === " ") {
      state.spaceDown = true;
      display.style.cursor = "grab";
      e.preventDefault();
      return;
    }

    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      switch (key) {
        case "z":
          e.preventDefault();
          e.shiftKey ? redo() : undo();
          return;
        case "y":
          e.preventDefault();
          redo();
          return;
        case "d":
          e.preventDefault();
          clearSelection();
          return;
        case "=":
        case "+":
          e.preventDefault();
          zoomCenter(1.25);
          return;
        case "-":
          e.preventDefault();
          zoomCenter(0.8);
          return;
        case "0":
          e.preventDefault();
          fitView();
          requestRender();
          return;
        case "1":
          e.preventDefault();
          zoom100();
          return;
      }
    }
    if (e.ctrlKey || e.metaKey) return;

    switch (key) {
      case "x":
        swapColors();
        break;
      case "d":
        setFg("#000000");
        setBg("#ffffff");
        break;
      case "enter":
        if (state.penDraft) finishPen();
        break;
      case "escape":
        state.penDraft = null;
        state.penPath = null;
        requestRender();
        break;
      case "delete":
      case "backspace":
        selectionOps("delete");
        break;
      case "[":
        state.size = Math.max(1, state.size - 2);
        renderToolOptions();
        updateCursorForTool(state.tool);
        break;
      case "]":
        state.size = Math.min(200, state.size + 2);
        renderToolOptions();
        updateCursorForTool(state.tool);
        break;
      default: {
        const t = TOOLS.find((t) => t.key.toLowerCase() === key);
        if (t) setTool(t.id);
      }
    }
  });

  document.addEventListener("keyup", (e) => {
    if (e.key === " ") {
      state.spaceDown = false;
      updateCursorForTool(state.tool);
    }
  });

  // ===== Drag & drop image import =====
  workspace.addEventListener("dragover", (e) => e.preventDefault());
  workspace.addEventListener("drop", (e) => {
    e.preventDefault();
    if (e.dataTransfer.files.length) importImage(e.dataTransfer.files[0]);
  });
  fileInput.addEventListener("change", () => {
    if (fileInput.files.length) importImage(fileInput.files[0]);
    fileInput.value = "";
  });

  // ===== Layer buttons =====
  $("addLayerBtn").addEventListener("click", () => addLayer());
  $("dupLayerBtn").addEventListener("click", duplicateLayer);
  $("delLayerBtn").addEventListener("click", deleteLayer);
  $("undoBtn").addEventListener("click", undo);
  $("redoBtn").addEventListener("click", redo);

  // ===== Resize =====
  window.addEventListener("resize", () => {
    sizeDisplay();
    requestRender();
  });

  // test/debug hook (read-only)
  window.__arty = {
    get doc() {
      return state.doc;
    },
    get view() {
      return { ...state.view };
    },
    get tool() {
      return state.tool;
    },
    get snap() {
      return state.snap;
    },
    get grid() {
      return state.grid;
    },
    get guides() {
      return state.guides.map((g) => ({ ...g }));
    },
    get webgl() {
      return !!glCtx();
    },
    glBlur: (src, r) => webglBlur(src, r),
    glNoise: (src, a) => webglNoise(src, a),
    layerCanvas: () => state.layers[state.active].canvas,
  };

  // ===== Init =====
  (async function init() {
    buildTools();
    buildMenus();
    sizeDisplay();
    fitView();
    renderColorPanel();
    setTool("brush");
    const loaded = await loadSaved();
    if (!loaded) {
      state.tabs = [makeTab()];
      state.tabIndex = 0;
      loadTabIntoState(state.tabs[0]);
      renderTabs();
    }
    fitView(); // refit to restored doc size
    renderLayers();
    renderProps();
    pushHistory("Document");
    requestRender();
  })();
})();
