import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";

/* ───────────────────────── THEMES ─────────────────────────────────────────
   Three dark palettes plus Light. "system" is not a palette: it follows the
   device (Light by day, Charcoal when the device is in dark mode) and is the
   default for new players. A theme may override the accents (Light deepens
   gold and sage so they read on a pale ground) and sets inkRGB, the base for
   ink-on-surface tints that used to be hard-coded white. */
const ACCENTS = { gold:"#C9A84C", goldB:"#e0c068", sage:"#7d9a6a", sageB:"#a3c089",
  goldRGB:"201,168,76", sageRGB:"163,192,137", glowRGB:"120,160,96" };
const THEMES = {
  forest:   { label:"Forest",   bg:"#0d140f", bg2:"#101a13", surf:"#16211a", surf2:"#1d2a20", bord:"#27362b", txt:"#e6e1d2", cream:"#d9d1bb", muted:"#8b9684", dim:"#46523f", slate:"#6f8088" },
  navy:     { label:"Navy",     bg:"#0c1018", bg2:"#0e1622", surf:"#141d2b", surf2:"#1b2638", bord:"#283446", txt:"#e2e5ee", cream:"#cfd5e2", muted:"#838ea2", dim:"#3c465a", slate:"#6f8094" },
  charcoal: { label:"Charcoal", bg:"#101011", bg2:"#141416", surf:"#1a1b1d", surf2:"#222426", bord:"#313234", txt:"#e6e3df", cream:"#d6d2ca", muted:"#8d8c88", dim:"#4a4a48", slate:"#76787c" },
  light:    { label:"Light",    bg:"#f3efe6", bg2:"#ebe6da", surf:"#fbf9f4", surf2:"#efe9dd", bord:"#d6cdbb", txt:"#2b2a25", cream:"#35322b", muted:"#655f53", dim:"#7d7668", slate:"#56636b",
              light:true, inkRGB:"40,36,28", gold:"#8a6a16", goldB:"#77590e", sage:"#5a7a48", sageB:"#4f7340", goldRGB:"156,122,34", sageRGB:"79,115,64", glowRGB:"90,122,72" },
};
const THEME_CHOICES = ["system","forest","navy","charcoal","light"];
const systemPrefersDark = () => { try { return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches); } catch(e){ return true; } };
const resolveTheme = key => key==="system" ? (systemPrefersDark() ? "charcoal" : "light") : (THEMES[key] ? key : "forest");
const C = {};
function applyTheme(key){
  const t = THEMES[resolveTheme(key)];
  for(const k of Object.keys(C)) delete C[k];
  Object.assign(C, ACCENTS, { light:false, inkRGB:"255,255,255" }, t, {
    goldDim:`rgba(${t.goldRGB||ACCENTS.goldRGB},0.28)`,
    goldFt:`rgba(${t.goldRGB||ACCENTS.goldRGB},0.08)`,
    glow:`rgba(${t.glowRGB||ACCENTS.glowRGB},0.45)`,
  });
  // Update status bar color on mobile
  const meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.setAttribute('content', t.bg);
}
applyTheme("forest");
const W = a => `rgba(230,225,210,${a})`;
/* Glow art (the silhouette) was painted for dark grounds: on Light it is
   luminance-inverted with its hue kept, so pale light becomes deep colour. */
const LIGHT_GLOW_FILTER = "invert(1) hue-rotate(180deg) saturate(1.3)";
/* Scene palette: the cinematic screens (chapter readers, the Act finale, the
   onboarding scenes, the Quest header) sit on fixed dark art, so their text
   uses this fixed dark-ground palette in every theme rather than C. */
const SC = Object.freeze({ ...THEMES.forest, ...ACCENTS, light:false, inkRGB:"255,255,255",
  goldDim:`rgba(${ACCENTS.goldRGB},0.28)`, goldFt:`rgba(${ACCENTS.goldRGB},0.08)`, glow:`rgba(${ACCENTS.glowRGB},0.45)` });
/* AC(hex): a class/stat accent as it should be drawn on the current ground.
   Accents were chosen for dark grounds; on Light they are deepened just enough
   (mixed toward black) to keep at least 4:1 contrast with the page. Cached. */
const _acCache = {};
function _lum(h){ const n=parseInt(h.slice(1,7),16), c=[n>>16&255,n>>8&255,n&255].map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);}); return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]; }
function AC(hex){
  if(!C.light || typeof hex!=="string" || !/^#[0-9a-fA-F]{6}/.test(hex)) return hex;
  const key=hex+C.bg; if(_acCache[key]) return _acCache[key];
  const base=hex.slice(0,7), Lb=_lum(C.bg);
  let out=base;
  for(let t=0;t<=0.8;t+=0.05){
    const n=parseInt(base.slice(1),16), mix=v=>Math.round(v*(1-t)).toString(16).padStart(2,"0");
    out="#"+mix(n>>16&255)+mix(n>>8&255)+mix(n&255);
    if((Lb+0.05)/(_lum(out)+0.05)>=4) break;
  }
  return (_acCache[key]=out+hex.slice(7));
}
const INK = a => `rgba(${C.inkRGB||"255,255,255"},${a})`;   // ink-on-surface tint, theme-aware
const PANEL = a => `${C.bg}${Math.round(Math.max(0,Math.min(1,a))*255).toString(16).padStart(2,"0")}`; // translucent page-colour panel
let FONT_SCALE = 1.0;
const dsp = (s,c=C.cream,w=400,ls="0.1em") => ({fontFamily:"Cinzel,serif",fontSize:`${parseFloat(s)*FONT_SCALE}px`,color:c,fontWeight:w,letterSpacing:ls});
const body= (s,c=C.txt) => ({fontFamily:"'Crimson Pro',Georgia,serif",fontSize:`${parseFloat(s)*FONT_SCALE}px`,color:c});
const sec = s => `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;
const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));

/* ───────────────────────── DATA ──────────────────────────────────────────── */
const TYPES = [
  {id:"sitting",label:"Sit"},{id:"standing",label:"Stand"},{id:"walking",label:"Walk"},
];
const STAT_MAP = {
  sitting:{wis:1,vit:1}, standing:{str:1,ali:1}, walking:{wil:1,hrt:1},
  serving:{wil:1,hrt:1},
  train:{str:1,vit:1}, restore:{hrt:1,voi:1},
  default:{wil:1},
};
const STATS = [
  {k:"str", l:"Root",        s:"STR"},
  {k:"vit", l:"Energy",      s:"VIT"},
  {k:"wil", l:"Will",        s:"WIL"},
  {k:"hrt", l:"Openness",    s:"HRT"},
  {k:"voi", l:"Voice",       s:"VOI"},
  {k:"wis", l:"Clarity",     s:"WIS"},
  {k:"ali", l:"Alignment",   s:"ALI"},
];
const STATE_TAGS = ["Grounded","Clear","Energized","Connected","Open","Alive","Resistant","Distracted","Emotional","Heavy","Tired","Neutral"];
const MOODS = ["Unsettled","Neutral","Calm","Clear","Grounded","Open"];
const BODY  = ["Tense","Tired","Neutral","Relaxed","Alive","Still"];
const TRACKERS = ["Breaths","Steps","Reps","Custom"];

/* ════════════════════════════════════════════════════════════════════════
   ASCEND — CLASS SYSTEM (v1)
   Pure design data consumed by AscendApp.jsx.

   Unlock gate: Presence Level >= 10 AND Act I complete (final chapter "Making
   Contact"). At the gate the player chooses one of three classes, then performs
   that class's enforced Foundation Trial (3 × 3-min sessions, each stat-tagged),
   which opens the class's practice/skill chain. Quests unlock skills one at a
   time; quest N reveals skill N. No class XP in v1 — the quest chain IS the
   progression. No titles in v1.

   Skill targets:
     - "practiceType" + "activity" → unlocks a logged activity under a practice
       type (Train is a new type; some skills attach under existing Sit/Stand/Walk)
     - "journal" → unlocks a journal add-on (Tend for Healer, Inquire for Sage)
     - "epilogue" → revealed after the chain completes (e.g. Cold Exposure)
   ════════════════════════════════════════════════════════════════════════ */

const CLASS_UNLOCK_LEVEL = 10;

/* The Act I chapter whose completion satisfies the "Act I complete" gate. */
const ACT1_FINAL_CHAPTER = 7; // "Making Contact" / final Act I chapter
const ACT2_FINAL_CHAPTER = 12; // "Forging the Way" / final Act II chapter
const FORGE_CHAPTER = 12;      // chapter whose activation ignites the Forge

/* ── Moon — synodic approximation, accurate to within hours for decades.
   No API: known new moon epoch (2000-01-06 18:14 UTC) + mean synodic month. */
const SYNODIC_DAYS = 29.530588853;
const NEW_MOON_EPOCH = Date.UTC(2000,0,6,18,14,0);
const moonAgeDays = (d=new Date()) => {
  const days = (d.getTime()-NEW_MOON_EPOCH)/86400000;
  return ((days % SYNODIC_DAYS)+SYNODIC_DAYS)%SYNODIC_DAYS;
};
const moonPhaseFrac = (d=new Date()) => moonAgeDays(d)/SYNODIC_DAYS; // 0 new → 0.5 full → 1 new
const nextNewMoon = (d=new Date()) => new Date(d.getTime() + (SYNODIC_DAYS-moonAgeDays(d))*86400000);
const moonPhaseName = (d=new Date()) => {
  const f=moonPhaseFrac(d);
  if(f<0.03||f>0.97) return "New Moon";
  if(f<0.22) return "Waxing Crescent";
  if(f<0.28) return "First Quarter";
  if(f<0.47) return "Waxing Gibbous";
  if(f<0.53) return "Full Moon";
  if(f<0.72) return "Waning Gibbous";
  if(f<0.78) return "Last Quarter";
  return "Waning Crescent";
};

/* ── The Way — now just the holder of the player's Story (see below). */
const freshWay = () => ({ forged:false, story:freshStory() });

/* ── The Story — what the player forges first: up to five values, the one name
   they all point to, and an ideal self or world. Practices hang from values
   (optionally training a capacity). Stored inside `way` so it rides the
   existing save, sync and import paths with no new top-level state. */
const VALUE_CHOICES = ["Love","Truth","Freedom","Courage","Peace","Wisdom","Beauty","Strength","Compassion","Joy","Presence","Integrity",
  "Creativity","Family","Health","Growth","Service","Harmony","Adventure","Faith","Justice","Simplicity","Connection","Mastery"];
const STORY_MAX_VALUES = 5;
const freshStory = () => ({ values:[], name:"", ideal:"", forgedAt:null, reforged:[], practices:[] });
const migrateStory = (s) => {
  if(!s || typeof s!=="object") return freshStory();
  const values=(Array.isArray(s.values)?s.values:[]).filter(v=>typeof v==="string"&&v.trim()).slice(0,STORY_MAX_VALUES);
  return { ...freshStory(), ...s, values,
    name: typeof s.name==="string" ? s.name : "",
    ideal: typeof s.ideal==="string" ? s.ideal : "",
    reforged: Array.isArray(s.reforged) ? s.reforged : [],
    practices: (Array.isArray(s.practices)?s.practices:[]).filter(p=>p&&p.id&&p.name) };
};
const storyForged = w => !!(w?.story?.forgedAt && w.story.name);
/* A practice, as the session screen sees it — an activity that shows in every
   practice type, carries its value, and adds a capacity only when one is set. */
const PRACTICE_MODES = [{id:"sitting",label:"Sit"},{id:"standing",label:"Stand"},{id:"walking",label:"Walk"},{id:"train",label:"Train"},{id:"restore",label:"Restore"}];
const practiceActId = p => `pr_${p.id}`;
const practiceActivity = p => ({ id:practiceActId(p), name:p.name, stat:p.stat||null, practiceType:"any",
  unit:p.unit||"minutes", practice:true, value:p.value });
function practiceHistory(p, sessions=[]){
  const id=practiceActId(p), timeBased=(p.unit||"minutes")==="minutes";
  const rows=[]; const days=new Set(); let total=0, best=0;
  (sessions||[]).forEach(s=>{
    if(!(s.activities||[]).some(a=>a.id===id)) return;
    const amt = Number(s.loggedCounts?.[id]) || (timeBased ? (s.elapsed||0)/60 : 0);
    rows.push({date:s.date, amt, type:s.type});
    if(s.date) days.add(s.date);
    total+=amt; best=Math.max(best,amt);
  });
  return { rows, days:days.size, sessions:rows.length, total, best, unit: timeBased ? "min" : (p.unit||"times") };
}
const fmtAmt = (n, unit) => unit==="min" ? `${Math.round(n)} min` : `${Math.round(n*10)/10} ${unit}`;
/* Reforge glow — a week-long window around each new moon, brightest on the day. */
const REFORGE_HALF_WINDOW = 3.5;
const daysFromNewMoon = (d=new Date()) => { const a=moonAgeDays(d); return Math.min(a, SYNODIC_DAYS-a); };
const reforgeGlow = (d=new Date()) => { const x=daysFromNewMoon(d); return x>=REFORGE_HALF_WINDOW ? 0 : 0.5+0.5*Math.cos(Math.PI*x/REFORGE_HALF_WINDOW); };
const migrateWay = (w) => {
  if(!w || typeof w!=="object") return freshWay();
  /* the old Act II Way fields (commitments, strikes, completions…) are dropped */
  return { forged:!!w.forged, story:migrateStory(w.story) };
};
const localDateStr = (d=new Date()) => {
  const y=d.getFullYear(), m=String(d.getMonth()+1).padStart(2,"0"), da=String(d.getDate()).padStart(2,"0");
  return `${y}-${m}-${da}`;
};
/* Monday-anchored key for the current week — weekly commitments reset on it. */
const weekKey = (d=new Date()) => {
  const t=new Date(d); const day=(t.getDay()+6)%7; t.setDate(t.getDate()-day);
  return localDateStr(t);
};
/* Chant is hidden for now (quest text overhaul). All data and code stay; flip
   to true to bring the Voice quest line back. */
const CHANT_ENABLED = false;
const CHANT_UNLOCK_CHAPTER = 5; // unlocks after "The Living World"

/* Chant — a universal voice modifier, foundational, not class-gated.
   Sits before the three centers: available to everyone once Ch.5 completes. */
const CHANT_QUEST = {
  id: "chant_unlock",
  title: "Find Your Voice",
  myth: "Sit, Stand, Walk — three doors into stillness, three ways the body learns presence. There is a fourth thing, older than any of them, that travels through all three without needing a door of its own: the voice.\n\nEvery culture that has ever practiced stillness has, at some point, discovered the same thing — that sound, repeated and let go of expectation, deepens the silence rather than breaking it. A single tone, held without performance. A word, repeated until it stops being a word and becomes only vibration. This is not new. It may be older than language itself — humans were almost certainly humming before they had names for anything.\n\nChant is not its own practice. It travels with you — into Sit, into Stand, into Walk — asking nothing except that you let a sound rise and stay with it a while. Some days it will be a hum. Some days a single repeated word. Some days nothing more than a long, slow exhale with a little voice riding on top of it.\n\nTry it once, in whichever stillness you already know. Let a sound rise. Don't perform it. Just let it be there.\n\nFind it under Activities the next time you Sit, Stand, or Walk.",
  libId: "lib_chant",
  criteria: "Accumulate 3 minutes practicing Chant.",
  target: 3,
  unit: "minutes",
};
const CHANT_LIBRARY_STUB = {
  id: "lib_chant", unlock: 0, section: "Practices", title: "Find Your Voice",
  sub: "Chant · Sit, Stand, or Walk", skillUnlockQuest: "chant_unlock",
  sc: "voi",
  body: [
    "Chant travels with the other practices instead of standing on its own. Bring it into a Sit, a Stand or a Walk.",
    "Start with a hum. Breathe in, then let a low, easy tone ride out on the exhale until the breath runs out. Feel where it vibrates: chest, throat, face. Breathe in and begin again.",
    "When the hum comes easily, try a single open vowel, ah or oh, or a short word repeated softly. Let it lose its meaning and become only sound.",
    "There is no performance and no right note. If it strains, go quieter. Let the silence after each tone be part of the practice.",
  ],
  practice: "When you Sit, Stand or Walk, choose Chant under Activities. Hum or tone softly on each exhale. Three minutes total.",
};

const CLASSES = [
  {
    id: "warrior",
    name: "Warrior",
    verb: "Train",
    blurb: "Cultivate strength, courage, discipline, and embodied action.",
    primaryStats: ["str", "wil", "vit"],
    accent: "#b06a52",
    /* Class-specific Foundation Trial — 3 enforced 3-min sessions. */
    trial: [
      { type: "sitting",  label: "Sit",   minutes: 3, stat: "vit" },
      { type: "standing", label: "Stand", minutes: 3, stat: "str" },
      { type: "walking",  label: "Walk",  minutes: 3, stat: "wil" },
    ],
  },
  {
    id: "healer",
    name: "Healer",
    verb: "Restore",
    blurb: "Cultivate compassion, connection, restoration, and care.",
    primaryStats: ["hrt", "voi", "wil"],
    accent: "#6b9e8e",
    trial: [
      { type: "sitting",  label: "Sit",   minutes: 3, stat: "hrt" },
      { type: "standing", label: "Stand", minutes: 3, stat: "voi" },
      { type: "walking",  label: "Walk",  minutes: 3, stat: "wil" },
    ],
  },
  {
    id: "sage",
    name: "Sage",
    verb: "Observe",
    blurb: "Cultivate wisdom, clarity, perception, and understanding.",
    primaryStats: ["wis", "ali", "voi"],
    accent: "#7c8fb0",
    trial: [
      { type: "sitting",  label: "Sit",   minutes: 3, stat: "wis" },
      { type: "standing", label: "Stand", minutes: 3, stat: "ali" },
      { type: "walking",  label: "Walk",  minutes: 3, stat: "voi" },
    ],
  },
  {
    id: "mystic",
    name: "Mystic",
    verb: "Unite",
    blurb: "Cultivate union, unity, and the dissolving of the boundary between self and all things.",
    primaryStats: ["ali", "hrt", "vit"],
    accent: "#9c84b8",
    trial: [
      { type: "sitting",  label: "Sit",   minutes: 3, stat: "ali" },
      { type: "standing", label: "Stand", minutes: 3, stat: "hrt" },
      { type: "walking",  label: "Walk",  minutes: 3, stat: "vit" },
    ],
  },
];

/* Advanced classes fuse two foundation paths. Battlemage: Warrior's power
   directed by Sage's attention, held by the heart. */
CLASSES.push({
  id: "martial",
  name: "Martial Artist",
  verb: "Form",
  blurb: "Cultivate stance, movement, and technique: power given form.",
  primaryStats: ["str", "wil", "wis"],
  accent: "#9a6f3e",
  /* One long Stand: attention moves from the crown to the ground; both centers
     must be selected afterward. (`centers` = center ids required on the review screen.) */
  trial: [
    { type: "standing", label: "Stand", minutes: 10, stat: "str", centers: ["top","root"] },
  ],
});
CLASSES.push({
  id: "battlemage",
  name: "Battlemage",
  verb: "Channel",
  blurb: "Cultivate power, focus, and the field — the three centers working as one.",
  primaryStats: ["hrt", "wis", "vit"],
  accent: "#a85068",
  trial: [
    { type: "standing", label: "Stand", minutes: 3, stat: "hrt" },
    { type: "sitting",  label: "Sit",   minutes: 3, stat: "wis" },
    { type: "walking",  label: "Walk",  minutes: 3, stat: "vit" },
  ],
});

CLASSES.push({
  id: "herbalist",
  name: "Herbalist",
  verb: "Brew",
  blurb: "Cultivate knowledge of plants: gathering, preparing, and taking what restores.",
  primaryStats: ["wis", "vit", "hrt"],
  accent: "#A8C66C",
  trial: [
    { type: "standing", label: "Stand", minutes: 3, stat: "vit" },
    { type: "sitting",  label: "Sit",   minutes: 3, stat: "wis" },
    { type: "walking",  label: "Walk",  minutes: 3, stat: "hrt" },
  ],
});

CLASSES.push({
  id: "wizard",
  name: "Wizard",
  verb: "Manifest",
  blurb: "Understand how reality works. Will it into form. Surrender it to Source.",
  primaryStats: ["wis", "wil", "ali"],
  accent: "#9FB4F2",
  trial: [
    { type: "standing", label: "Stand", minutes: 3, stat: "wil" },
    { type: "sitting",  label: "Sit",   minutes: 3, stat: "ali" },
    { type: "walking",  label: "Walk",  minutes: 3, stat: "wis" },
  ],
});

CLASSES.push({
  id: "sword",
  name: "Sword Saint",
  verb: "Wield",
  blurb: "Feel the Divine in yourself, and let it move through the sword.",
  primaryStats: ["ali", "hrt", "str"],
  accent: "#8FD0D6",
  /* Ten minutes each, with all three centers selected afterward. */
  trial: [
    { type: "sitting",  label: "Sit",   minutes: 10, stat: "ali", centers: ["belly","chest","head"] },
    { type: "standing", label: "Stand", minutes: 10, stat: "str", centers: ["belly","chest","head"] },
  ],
});

const CLASS_BY_ID = Object.fromEntries(CLASSES.map(c => [c.id, c]));

/* ── QUEST CHAINS ──────────────────────────────────────────────────────────
   Each quest:
     id, title, myth (full quest prose), libId (library entry it links to),
     unlocks: [{kind, ...}]  — what completing the quest opens
        kind "activity"  → {practiceType, name, stat}
        kind "journal"   → {feature:"tend"|"inquire"}
        kind "practiceType" → {practiceType} (first quest opens the new type)
     criteria: short human-readable completion requirement (mechanics wired in app)
   The first quest of each chain is the Foundation Trial gate itself.
   Library prose is intentionally a one-line stub for now (fill later). */

const QUEST_CHAINS = {
  warrior: [
    {
      id: "w_trial",
      title: "Warrior Trial",
      isTrial: true,
      myth: "Prepare for the trial of the Warrior.\n\nSit with attention on the belly, the seat of vitality and energy. To use it you must first feel it.\nStand and focus on your root: your legs, your feet, and the ground supporting you. This is the foundation of your strength.\nWalk and be aware of your solar plexus, the seat of will, which propels you in motion.\n\nAfter your practice, select the center you focused on to complete the trial.",
      libId: "lib_w_trial",
      criteria: "Complete the Warrior Foundation Trial: 3-min Sit, Stand, Walk.",
      unlocks: [{ kind: "practiceType", practiceType: "train" }],
    },
    {
      id: "w_strength",
      title: "Strength Training",
      myth: "Welcome to the way of the Warrior.\n\nIt is now time to forge the body.\n\nThree exercises: Pushups, Squats, Core.\n\nRemember the principles: align, relax, and breathe, as these principles are what allow you to build depth and mastery into your training.",
      libId: "lib_w_strength",
      criteria: "Accumulate 100 pushups, 100 squats, and complete Core sessions.",
      unlocks: [
        { kind: "activity", practiceType: "train", name: "Pushups", stat: "str", target: 100, unit: "reps", category: "w_strengthen" },
        { kind: "activity", practiceType: "train", name: "Squats",  stat: "str", target: 100, unit: "reps", category: "w_strengthen" },
        { kind: "activity", practiceType: "train", name: "Core",    stat: "vit", target: 50, unit: "reps", category: "w_strengthen" },
      ],
    },
    {
      id: "w_run",
      title: "Light Footed",
      myth: "Run 10 km.",
      libId: "lib_w_run",
      criteria: "Accumulate 10 km of running.",
      unlocks: [{ kind: "activity", practiceType: "train", name: "Run", stat: "wil", target: 10, unit: "km", category: "w_endure" }],
    },
    {
      id: "w_discipline",
      title: "Discipline",
      myth: "The warrior is measured by what they refuse.\n\nSet a Do not under Daily. Keep it.",
      libId: "lib_w_discipline",
      criteria: "Keep a Do not for 3 days. Set it in the Quest tab, under Daily, Warrior.",
      unlocks: [{ kind: "vowDays", target: 3, cid: "warrior" }],
    },
    {
      id: "w_measure",
      title: "The Measure",
      myth: "Record your continuous maximum.",
      libId: "lib_w_measure",
      criteria: "Log a continuous max for each: Pushups, Squats, Core and Run.",
      unlocks: [{ kind: "groups", scope: "since", recordBaseline: true, groups: [
        { label: "Pushups", names: ["Pushups","Arms"] },
        { label: "Squats",  names: ["Squats","Legs"] },
        { label: "Core",    names: ["Core"] },
        { label: "Run",     names: ["Run","Endure"], cat: "w_endure" },
      ] }],
    },
    {
      id: "w_cold",
      title: "Cold Exposure",
      minMastery: 1,
      myth: "Enter the cold. Swim, shower, cold air: expand your comfort zone.",
      libId: "lib_w_cold",
      criteria: "Practice Cold Exposure, then mark it complete.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Cold Exposure", stat: "wil" }],
    },
    {
      id: "w_proving",
      title: "The Proving",
      minMastery: 2,
      isCapstone: true,
      myth: "Record your continuous max for each exercise in one session.\n\nGolden completion for training on top of a mountain or hill and pinning it on your map.",
      libId: "lib_w_proving",
      criteria: "Log a continuous max for Pushups, Squats, Core and Run in a single session.",
      unlocks: [{ kind: "groups", scope: "single", groups: [
        { label: "Pushups", names: ["Pushups","Arms"] },
        { label: "Squats",  names: ["Squats","Legs"] },
        { label: "Core",    names: ["Core"] },
        { label: "Run",     names: ["Run","Endure"], cat: "w_endure" },
      ] }],
    },
  ],

  healer: [
    {
      id: "h_trial",
      title: "Healer Trial",
      isTrial: true,
      myth: "Prepare for the trial of the Healer.\n\nSit with attention on your heart, the seat of compassion and connection.\nStand and focus on your throat: the voice and channel for communication.\nWalk and be aware of your solar plexus, the seat of will, which propels you in motion.\n\nAfter your practice, select the center you focused on to complete the trial.",
      libId: "lib_h_trial",
      criteria: "Complete the Healer Foundation Trial: 3-min Sit, Stand, Walk.",
      unlocks: [{ kind: "practiceType", practiceType: "restore" }],
    },
    {
      id: "h_heart",
      title: "Heart Listening",
      myth: "You've taken your first steps as a Healer, the way of the open heart.\n\nTo open, we must first feel.\n\nListen to your heart. Look under the Restore practice.",
      libId: "lib_h_heart",
      criteria: "Accumulate 15 minutes practicing Heart Listening.",
      unlocks: [{ kind: "activity", practiceType: "restore", name: "Heart Listening", stat: "hrt", target: 15, unit: "minutes" }],
    },
    {
      id: "h_forgive",
      title: "Forgiveness",
      myth: "Now that you can feel, it's time to let go. Find an old wound and forgive, either yourself or another. The more you can forgive, the more pain you can let go.\n\nPractice and journal under Restore.",
      libId: "lib_h_forgive",
      criteria: "Accumulate 8 minutes practicing Forgiveness, and write one Forgiveness entry in Restore.",
      unlocks: [
        { kind: "activity", practiceType: "restore", name: "Forgiveness", stat: "hrt", target: 8, unit: "minutes" },
        { kind: "journal", feature: "release" },
        { kind: "journalEntry", entryKind: "Forgiveness" },
      ],
    },
    {
      id: "h_gratitude",
      title: "Gratitude",
      myth: "After forgiveness, we can fill our hearts with gratitude. This also is a practice with infinite depth. The more practiced and skilled we are, the richer and more powerful gratitude becomes, and it shows in our lives.\n\nPractice and journal under Restore.",
      libId: "lib_h_gratitude",
      criteria: "Accumulate 8 minutes practicing Gratitude, and write one Gratitude entry in Restore.",
      unlocks: [
        { kind: "activity", practiceType: "restore", name: "Gratitude", stat: "hrt", target: 8, unit: "minutes" },
        { kind: "journalEntry", entryKind: "Gratitude" },
      ],
    },
    {
      id: "h_stretch",
      title: "Stretch",
      myth: "Stretch for 15 minutes. Use stretches from the library or do your own.\n\nStretch unlocked. Find it under Release.",
      libId: "lib_h_stretch",
      criteria: "Accumulate 15 minutes of Stretch.",
      unlocks: [{ kind: "activity", practiceType: "restore", name: "Stretch", stat: "vit", target: 15, unit: "minutes", category: "h_release" }],
    },
    {
      id: "h_tension",
      title: "Tension Release",
      myth: "In order to fill the vessel with healing qualities, we must release the destructive ones.\n\nIn this practice, we feel tension in the body and release it.\n\nBreath, massage, stretch: whichever method works best for you.",
      libId: "lib_h_tension",
      criteria: "Accumulate 30 minutes practicing Tension Release.",
      unlocks: [{ kind: "activity", practiceType: "restore", name: "Tension Release", stat: "vit", target: 30, unit: "minutes" }],
    },
    {
      id: "h_voice",
      title: "Voice Work",
      myth: "It's time to find the magic in your voice. This is not a performance. It is a tool to increase your internal sensitivity and freedom.\n\nAs you hum, chant, and sound, use different parts of your body to resonate the sound. Use the vibrations like sonar to feel and release what's happening inside you.",
      libId: "lib_h_voice",
      criteria: "Accumulate 20 minutes practicing Voice Work.",
      unlocks: [{ kind: "activity", practiceType: "restore", name: "Voice Work", stat: "voi", target: 20, unit: "minutes" }],
    },
    {
      id: "h_commune",
      title: "Commune",
      myth: "Connect with something larger than yourself: the divine, the field, the universe, God, the source… A healer heals from a place of abundant love.\n\nConnect and share all of yourself: your desires, your worries, your questions. Share, and then listen. In any good conversation there is a two-way dialogue.",
      libId: "lib_h_commune",
      criteria: "Accumulate 30 minutes practicing Commune.",
      unlocks: [{ kind: "activity", practiceType: "restore", name: "Commune", stat: "ali", target: 30, unit: "minutes" }],
    },
    {
      id: "h_listen",
      title: "Deep Listening",
      myth: "People carry pain, and sometimes it's hard to just listen. We often try to deflect, defend, fix, or escape, without just being there and really listening and feeling what the person is sharing.\n\nThis practice is to do just that: listen deeply.\n\nWrite your experience in the journal under Deep Listening.",
      libId: "lib_h_listen",
      criteria: "Accumulate 30 minutes of Deep Listening, logged in Restore.",
      unlocks: [
        { kind: "journal", feature: "tend" },
        { kind: "tend", tendKind: "Deep Listening", target: 30, unit: "minutes" },
      ],
    },
    {
      id: "h_service",
      title: "Service",
      isCapstone: true,
      myth: "Help others without expectation of reward.",
      libId: "lib_h_service",
      criteria: "Accumulate 45 minutes of Service, logged in Restore.",
      unlocks: [
        { kind: "tend", tendKind: "Service", target: 45, unit: "minutes" },
      ],
    },
  ],

  sage: [
    {
      id: "s_trial",
      title: "Sage Trial",
      isTrial: true,
      myth: "This trial will initiate you as a Sage.\n\nSit and focus on the tip of your nose to develop one-pointed concentration.\n\nStand and feel the top of your head, imagine a golden thread setting your alignment.\n\nWalk and feel your throat, surrendering knowledge to the wisdom of the body.\n\nAfter cultivating, select the part of the body you focused on to complete the trial.",
      libId: "lib_s_trial",
      criteria: "Complete the Sage Foundation Trial: 3-min Sit, Stand, Walk.",
      unlocks: [{ kind: "reflect" }],
    },
    {
      id: "s_reflect",
      title: "Reflect",
      myth: "Know thyself.\n\nSit, observe, and reflect on your experience.\n\nAnswer in the Reflect box after your sit.",
      libId: "lib_s_reflect",
      criteria: "Sit for at least 5 minutes, then write a Reflect entry.",
      unlocks: [{ kind: "reflect", minDuration: 5 }],
    },
    {
      id: "s_sound",
      title: "Observe Sound",
      myth: "Open your ears to what is actually happening: not the meaning of words, or the names of sounds, but the vibration of everything happening in and around you.\n\nObserve Sound unlocked. Find it under Sit.",
      libId: "lib_s_sound",
      criteria: "Accumulate 5 minutes of Observe Sound.",
      unlocks: [{ kind: "activity", practiceType: "sitting", name: "Observe Sound", stat: "wis", target: 5, unit: "minutes" }],
    },
    {
      id: "s_thought",
      title: "Observe Thought",
      myth: "Observe your thoughts.",
      libId: "lib_s_thought",
      criteria: "Accumulate 8 minutes of Observe Thought.",
      unlocks: [{ kind: "activity", practiceType: "sitting", name: "Observe Thought", stat: "wis", target: 8, unit: "minutes" }],
    },
    {
      id: "s_emotion",
      title: "Observe Emotion",
      myth: "Observe your emotions.",
      libId: "lib_s_emotion",
      criteria: "Accumulate 10 minutes of Observe Emotion.",
      unlocks: [{ kind: "activity", practiceType: "sitting", name: "Observe Emotion", stat: "wis", target: 10, unit: "minutes" }],
    },
    {
      id: "s_body",
      title: "Observe Body",
      myth: "Feel your body.\n\nPain, tension, anything you feel.\n\nScan from top to bottom, then bottom to top.\n\nObserve Body unlocked.",
      libId: "lib_s_body",
      criteria: "Accumulate 15 minutes of Observe Body.",
      unlocks: [{ kind: "activity", practiceType: "sitting", name: "Observe Body", stat: "wis", target: 15, unit: "minutes" }],
    },
    {
      id: "s_attention",
      title: "Observe Attention",
      myth: "Now we turn to attention itself.\n\nWhere is it? How is it moving? What shape does attention have?\n\nObserve your attention for 20 minutes.",
      libId: "lib_s_attention",
      criteria: "Accumulate 20 minutes of Observe Attention.",
      unlocks: [{ kind: "activity", practiceType: "sitting", name: "Observe Attention", stat: "ali", target: 20, unit: "minutes" }],
    },
    {
      id: "s_inquire",
      title: "Inquire",
      isCapstone: true,
      myth: "Questions direct our mind to places previously not possible. Inquire is the shovel with which we may dig into reality.\n\nBelow are 5 questions to help you get started.",
      libId: "lib_s_inquire",
      criteria: "Answer all five Inquiry questions in the journal.",
      /* Inquire's quest completes only when all five seed questions answered. */
      inquireQuestions: [
        "What am I resisting?",
        "What assumption am I making?",
        "What am I attached to?",
        "What am I defending?",
        "Is this true?",
      ],
      unlocks: [{ kind: "journal", feature: "inquire" }],
    },
  ],

  mystic: [
    {
      id: "m_trial",
      title: "Mystic Trial",
      isTrial: true,
      myth: "Every class begins the same way: not with a technique, but with a vow.\n\nBefore you unite with anything else, you sit, you stand, you walk. Three minutes each. The body has its own way of agreeing to a thing, deeper than the mind's. This is that agreement, spoken in the only language the body trusts: presence, held on purpose.\n\nBut this trial asks one thing more. As you practice each form, bring your attention to a specific place — and on the Ascend screen, after the timer, choose that center as where your awareness landed.\n\nSit, and rest your attention in the crown — alignment, the still point where separateness first loosens.\nStand, and bring it to the chest — the heart, opened rather than guarded.\nWalk, and let it settle in the belly — vitality, the aliveness that needs no permission to simply be.\n\nThree forms. Three centers. One vow. Walk through it, and the Mystic's way opens.",
      libId: "lib_m_trial",
      criteria: "Complete the Mystic Foundation Trial: 3-min Sit, Stand, Walk.",
      unlocks: [],
    },
    {
      id: "m_pulse",
      title: "Pulse",
      myth: "Every tradition that has ever produced a mystic has, in its own language, pointed at the same underlying claim: the boundary between you and what you're looking at is thinner than it appears, and can be felt to thin further with practice. You aren't asked to believe that yet. You're only asked to start somewhere small enough to actually test it.\n\nNothing is smaller, or closer, or more constantly available than your own pulse. It has been beating since before you had a self to notice it, and it will keep beating whether you notice it or not. Right now, it is the closest thing there is to you that you have probably never once fully met.\n\nSettle. Go still enough, for long enough, that you begin to feel it — in the chest, the throat, the wrists, wherever it first becomes findable. Don't watch it from a distance the way you might watch a thought passing. Let the noticing and the beat stop feeling like two things. There is no clean line between 'you' and 'your heartbeat.' See if you can feel that directly, even for a moment.\n\nIf you don't find it today, that's fine. The settling itself is the practice. The finding comes when it comes.",
      libId: "lib_m_pulse",
      criteria: "Accumulate 10 minutes settling into your own pulse.",
      unlocks: [{ kind: "activity", practiceType: "sitting", name: "Pulse", stat: "ali", target: 10, unit: "minutes" }],
    },
    {
      id: "m_breath",
      title: "Breath",
      myth: "Pulse taught the first lesson: something can be both completely yours and not under your control at all. Breath teaches the second, stranger one — it can be both.\n\nBreathe normally, and the breath simply happens, the way the pulse simply happens. Reach for it, try to direct it, and suddenly it's you doing the breathing. Most people live entirely on one side of that line or the other — either breath is automatic and ignored, or breath is a task being performed. The space between those two — where breath is happening and you are not separate from its happening — is what this practice is actually after.\n\nDon't control it. Don't entirely ignore it either. Simply ride it, the way you'd ride a wave without trying to steer the ocean. At some point, usually without announcing itself, the sense of 'me, breathing' can soften into something closer to 'breathing, happening, here.' That softening is the union. It rarely lasts long the first dozen times. It doesn't need to.",
      libId: "lib_m_breath",
      criteria: "Accumulate 10 minutes uniting with the breath.",
      unlocks: [{ kind: "activity", practiceType: "sitting", name: "Breath", stat: "vit", target: 10, unit: "minutes" }],
    },
    {
      id: "m_thought",
      title: "Thought",
      myth: "The Sage on this same ground learns to step back from a thought and watch it pass, the way you'd watch a wave from the shore. That is real, valuable, and not what this practice asks for. This practice asks you to walk into the water.\n\nA thought arises. Instead of stepping back to observe it, let the gap between watcher and watched go slack. Don't follow the thought's content — that's just thinking, the thing both classes agree isn't the point. Instead, notice that the thinking and the awareness of thinking have never actually been two separate events happening side by side. They have always been one continuous thing, artificially split by the habit of believing there's a watcher standing apart from what's watched.\n\nThis is subtle, and it will mostly fail at first — the mind is very good at re-installing the gap the instant you notice it's gone. That's fine. Each time you notice the gap reappear, you've also, for a moment, noticed it wasn't there. That noticing is the practice working, even when it looks like failing.",
      libId: "lib_m_thought",
      criteria: "Accumulate 15 minutes uniting with thought.",
      unlocks: [{ kind: "activity", practiceType: "sitting", name: "Thought", stat: "wis", target: 15, unit: "minutes" }],
    },
    {
      id: "m_senses",
      title: "The Senses",
      myth: "Sound, sight, the air on your skin — ordinarily, these arrive, and then a second step happens almost instantly: you register them as things happening to a 'you' that exists separately from them. This practice asks you to notice that the second step is optional.\n\nLet a sound arrive. Don't ask whose it is. The hearing and the heard have always occurred in the same place, at the same moment — the apparent distance between 'the sound out there' and 'me hearing it in here' is added afterward, not given at the start. The same is true of a color, a texture, a temperature. Right before the mind sorts the world into self and world, there is just contact, undivided.\n\nThis is not a technique you master and then perform on command. It's closer to a noticing that gets easier to return to the more often you've genuinely tasted it. Each sense is its own small doorway into the same room.",
      libId: "lib_m_senses",
      criteria: "Accumulate 15 minutes uniting with the senses.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "The Senses", stat: "wis", target: 15, unit: "minutes" }],
    },
    {
      id: "m_other",
      title: "Another Person",
      myth: "Everything so far has been practiced on something that never talks back. This is the first time the boundary you're working with belongs to someone else too.\n\nThis is not Deep Listening, and it doesn't require anyone's participation or even their knowledge. Sit or stand somewhere another person happens to be — a stranger on a bench, someone across a café, anyone at all. Don't engage them, don't perform compassion at them. Just let your attention rest in their direction, and notice the place where 'me' is quietly assumed to end and 'them' is quietly assumed to begin.\n\nThat line is real enough to be useful — you are not asked to forget where your body ends and another's begins. But it is also thinner than habit suggests. See if you can feel both at once: the practical, undeniable separateness, and underneath it, the plain fact that you are both, right now, simply here, breathing the same air, made of the same kind of aliveness. Most people brush past that fact a thousand times a day without once actually feeling it.",
      libId: "lib_m_other",
      criteria: "Accumulate 20 minutes uniting with another person's presence.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Another Person", stat: "hrt", target: 20, unit: "minutes" }],
    },
    {
      id: "m_moment",
      title: "The Moment",
      myth: "Pulse, breath, thought, the senses, another person — each was a small rehearsal of the same move, applied to something progressively larger. This one is larger still: not a thing inside time, but time itself.\n\nMost suffering involves leaving now — replaying what already happened, rehearsing what hasn't. This practice asks you to let this exact moment be the only one that exists, not as a discipline of staying focused, but as a direct noticing that it's already true. The past is a memory occurring now. The future is an imagining occurring now. There has never actually been any moment available to you except this one, and there never will be.\n\nLet the sense of time passing — of moving from one moment toward the next — soften into something closer to a single, continuous present that simply keeps revealing more of itself. You are not trying to stop time. You are noticing that the stream you thought you were standing in is the same water, everywhere, always now.",
      libId: "lib_m_moment",
      criteria: "Accumulate 25 minutes uniting with the present moment.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "The Moment", stat: "ali", target: 25, unit: "minutes" }],
    },
    {
      id: "m_henosis",
      title: "Henosis",
      isCapstone: true,
      myth: "There is an old Greek word, older than any of the traditions that later borrowed its shape: henosis. Oneness. Unity. Not a feeling about the world, but a direct, unmediated contact with the fact that it was never actually divided in the first place.\n\nYou have been practicing this all along, in small, deliberately manageable doses — a pulse, a breath, a thought, a sound, a stranger, a single moment. None of those were warm-ups for something different. They were this, in miniature. Henosis is what happens when the boundary that softened in each of them stops being rebuilt in between.\n\nThis is not an escape from the world, however it might look from outside. The deepest accounts across every tradition that has ever taken this seriously insist on the same correction: real union returns you to ordinary life changed, not absent from it — contemplative in action, not fled from it. If this practice ever starts to feel like a way to avoid your own life rather than meet it more completely, that is the signal to step back, not lean in further.\n\nSit, with nothing to achieve and nothing to avoid. Let everything you've practiced — the pulse, the breath, the thought, the world, the other, the moment — stop being separate exercises and become one continuous fact you are resting inside of, rather than performing.",
      libId: "lib_m_henosis",
      criteria: "Accumulate 45 minutes practicing Henosis.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Henosis", stat: "ali", target: 45, unit: "minutes" }],
    },
  ],
  martial: [
    {
      id: "ma_trial",
      title: "Martial Artist Trial",
      isTrial: true,
      myth: "You stand before the trial of the Martial Artist. Before you strike, you must stand.\n\nStand while moving your attention from the top of your head to the ground beneath your feet.\n\nSelect both centers after your standing meditation to complete the trial.",
      libId: "lib_ma_trial",
      criteria: "Complete the Martial Artist Trial: Stand for 10 minutes, then select Crown and Ground.",
      unlocks: [],
    },
    {
      id: "w_horse",
      title: "Stance",
      myth: "Horse Stance develops the foundation for deep stability and power.\n\nIn days of old, practitioners practiced only Horse Stance for months or years before learning a single technique.",
      libId: "lib_w_horse",
      criteria: "Accumulate 10 minutes of Horse Stance.",
      unlocks: [{ kind: "activity", practiceType: "standing", name: "Horse Stance", stat: "str", target: 10, unit: "minutes" }],
    },
    {
      id: "w_footwork",
      title: "Footwork",
      myth: "After learning to stand you must learn to move.\n\nDevelop accuracy, control, and stability, and the ability to strike at any moment.",
      libId: "lib_w_footwork",
      criteria: "Accumulate 5 minutes of Footwork.",
      unlocks: [{ kind: "activity", practiceType: "train", name: "Footwork", stat: "wil", target: 5, unit: "minutes" }],
    },
    {
      id: "w_punch",
      title: "Punch",
      myth: "Punch 100 times.\n\nPunch unlocked. Find it under Strike.",
      libId: "lib_w_punch",
      criteria: "Punch 100 times.",
      unlocks: [{ kind: "activity", practiceType: "train", name: "Punch", stat: "str", target: 100, unit: "reps" }],
    },
    {
      id: "w_kick",
      title: "Kick",
      myth: "Kick 100 times.\n\nKick unlocked. Find it under Strike.",
      libId: "lib_w_kick",
      criteria: "Kick 100 times.",
      unlocks: [{ kind: "activity", practiceType: "train", name: "Kick", stat: "str", target: 100, unit: "reps" }],
    },
    {
      id: "w_flow",
      title: "Martial Flow",
      isCapstone: true,
      myth: "Combine it all together.\n\nShadowbox with kicks, perform Martial Flow for 15 minutes.\n\nMusic is great here.",
      libId: "lib_w_flow",
      criteria: "Accumulate 15 minutes of Martial Flow.",
      unlocks: [{ kind: "activity", practiceType: "train", name: "Martial Flow", stat: "wil", target: 15, unit: "minutes" }],
    },
  ],
  herbalist: [
    {
      id: "he_trial",
      title: "Herbalist Trial",
      isTrial: true,
      myth: "You stand at the edge of the green world. Before you gather anything, you must be a place where it can land.\n\nAs you practice each form, bring your attention to a specific place. On the review screen, after the timer, choose that center as where your awareness landed.\n\nStand, and rest your attention in the feet and the ground beneath them: where every plant begins.\nSit, and bring it to the belly: the center that receives.\nWalk, and let it settle in the chest: the heart, where care becomes action.\n\nThree forms. Three centers. Gather, prepare, consume. Walk through it, and the Herbalist's way opens.",
      libId: "lib_he_trial",
      criteria: "Complete the Herbalist Foundation Trial: 3-min Stand, Sit, Walk.",
      unlocks: [],
    },
    {
      id: "he_identify",
      title: "Know It",
      myth: "Before you gather, you must know.\n\nFind three plants near you and learn their names. Not from a photo: the plant itself, in front of you.\n\nIdentify unlocked. Find it under Gather.",
      libId: "lib_he_identify",
      criteria: "Identify 3 plants in person.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Identify", stat: "wis", target: 3, unit: "plants" }],
    },
    {
      id: "he_infuse",
      title: "Infuse",
      myth: "Hot water. A plant. Patience.\n\nMake ginger tea: slice it, cover it with hot water, let it steep. Drink it slowly and notice what it does.\n\nMake three. Infuse unlocked. Find it under Prepare.",
      libId: "lib_he_infuse",
      criteria: "Make 3 infusions.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Infuse", stat: "hrt", target: 3, unit: "preparations" }],
    },
    {
      id: "he_tea",
      title: "Sit with It",
      myth: "Some plants wake you without hurrying you.\n\nMake green tea. Drink it, then sit for ten minutes. Notice what the tea did, and what it didn't.\n\nSit with Tea unlocked. Find it under Consume.",
      libId: "lib_he_greentea",
      criteria: "Accumulate 10 minutes of Sit with Tea.",
      unlocks: [{ kind: "activity", practiceType: "sitting", name: "Sit with Tea", stat: "vit", target: 10, unit: "minutes" }],
    },
    {
      id: "he_decoct",
      title: "Decoct",
      myth: "Some plants give nothing to a quick steep. Roots, bark and mushrooms must be simmered.\n\nGather turkey tail if you know it, or source it well. Simmer it low and slow, then drink what it gave.\n\nMake two. Decoct unlocked. Find it under Prepare.",
      libId: "lib_he_decoct",
      criteria: "Make 2 decoctions.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Decoct", stat: "hrt", target: 2, unit: "preparations" }],
    },
    {
      id: "he_cacao",
      title: "Cacao",
      myth: "Not chocolate. The seed, older than the bar.\n\nPrepare real cacao as a warm drink. Hold the cup. Drink it slowly, for ten minutes, with nothing else asking for you.\n\nTaste unlocked. Find it under Consume.",
      libId: "lib_he_cacao",
      criteria: "Accumulate 10 minutes of Taste.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Taste", stat: "vit", target: 10, unit: "minutes" }],
    },
    {
      id: "he_blend",
      title: "Blend",
      isCapstone: true,
      myth: "Two plants in one cup. Turmeric and ginger, together. Then a third, of your own choosing.\n\nNotice how they change each other.\n\nMake three blends. Blend unlocked. Find it under Prepare.",
      libId: "lib_he_blend",
      criteria: "Make 3 blends.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Blend", stat: "wis", target: 3, unit: "preparations" }],
    },
    {
      id: "he_settle", title: "Settle", minMastery: 2,
      myth: "A stomach that needs settling. Choose your herbs for a reason.\n\nBlend peppermint, fennel and chamomile, or a mix of your own, and notice what changes.\n\nSettle unlocked. Find it under Prepare.",
      libId: "lib_he_settle", criteria: "Make 3 blends to settle digestion.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Settle", stat: "hrt", target: 3, unit: "preparations" }],
    },
    {
      id: "he_steady", title: "Steady", minMastery: 3,
      myth: "You have drunk the tea and sat. Now choose the herb for the sit you want: settled, clear, or both.\n\nPrepare it, then sit for twenty minutes.\n\nHerbal Sit unlocked. Find it under Consume.",
      libId: "lib_he_steady", criteria: "Accumulate 20 minutes of Herbal Sit.",
      unlocks: [{ kind: "activity", practiceType: "sitting", name: "Herbal Sit", stat: "wis", target: 20, unit: "minutes" }],
    },
    {
      id: "he_syrup", title: "Sweeten", minMastery: 4,
      myth: "A strong decoction, reduced, and kept in honey.\n\nMake a warming syrup you can reach for in the cold months.\n\nMake two. Syrup unlocked. Find it under Prepare.",
      libId: "lib_he_syrup", criteria: "Make 2 syrups.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Syrup", stat: "hrt", target: 2, unit: "preparations" }],
    },
    {
      id: "he_tincture", title: "Extract", minMastery: 5,
      myth: "Time does what heat cannot.\n\nCover a plant you know well with spirit, and wait.\n\nMake one. Tincture unlocked. Find it under Prepare.",
      libId: "lib_he_tincture", criteria: "Make 1 tincture.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Tincture", stat: "wil", target: 1, unit: "preparations" }],
    },
    {
      id: "he_tonic", title: "Tonic", minMastery: 6,
      myth: "Some plants work like water on stone.\n\nPrepare a tonic and take it each day for a week. Notice what is slow, and what is lasting.\n\nTonic unlocked. Find it under Prepare.",
      libId: "lib_he_tonic", criteria: "Prepare and take a tonic on 7 occasions.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Tonic", stat: "vit", target: 7, unit: "preparations" }],
    },
    {
      id: "he_concentrate", title: "Concentrate", minMastery: 7,
      myth: "Strength is not wisdom.\n\nMake one concentrated preparation, and treat it with more respect than all the others.\n\nMake one. Concentrate unlocked. Find it under Prepare.",
      libId: "lib_he_concentrate", criteria: "Make 1 concentrated preparation.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Concentrate", stat: "wil", target: 1, unit: "preparations" }],
    },
    {
      id: "he_formula", title: "Formulate", minMastery: 8,
      myth: "A formula is a question the plants can answer.\n\nName what you want. Choose one plant to lead, one to support, one to bring the rest together.\n\nMake three. Formula unlocked. Find it under Prepare.",
      libId: "lib_he_formula", criteria: "Make 3 formulas, each for a stated aim.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Formula", stat: "wis", target: 3, unit: "preparations" }],
    },
    {
      id: "he_ferment", title: "Ferment", minMastery: 9,
      myth: "Living things change what they touch.\n\nStart a ginger bug, feed it, and let it make something new.\n\nMake two. Ferment unlocked. Find it under Prepare.",
      libId: "lib_he_ferment", criteria: "Make 2 ferments.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Ferment", stat: "hrt", target: 2, unit: "preparations" }],
    },
    {
      id: "he_alchemy", title: "The Alchemist", minMastery: 10,
      myth: "Transformation is the oldest craft, and it has two sides.\n\nOuter alchemy works with substances. Inner alchemy works with you.\n\nFind a teacher, or follow the questions yourself. Come back when you have begun.",
      libId: "lib_he_alchemy", criteria: "Begin your study of alchemy, inner and outer, then mark it complete.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Alchemy", stat: "wis" }],
    },
  ],
  wizard: [
    {
      id: "wz_trial",
      title: "Wizard Trial",
      isTrial: true,
      myth: "Thought becomes form through three doors: understanding, will, and surrender.\n\nAs you practice each form, bring your attention to a specific place. On the review screen, after the timer, choose that center as where your awareness landed.\n\nStand, and gather your attention in the belly: where will is held.\nSit, and let it rise to the crown: where you open to Source.\nWalk, and rest it at the brow: where you see how things move.\n\nThree forms. Three centers. Walk through it, and the Wizard's way opens.",
      libId: "lib_wz_trial",
      criteria: "Complete the Wizard Foundation Trial: 3-min Stand, Sit, Walk.",
      unlocks: [],
    },
    {
      id: "wz_why",
      title: "Why",
      myth: "Choose one ordinary thing. Fire, a seed, a thought.\n\nAsk why. Then ask why again, and keep going, until you reach what no one fully knows.\n\nStudy unlocked. Find it under Understand.",
      libId: "lib_wz_why",
      criteria: "Accumulate 20 minutes of Study.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Study", stat: "wis", target: 20, unit: "minutes" }],
    },
    {
      id: "wz_pattern",
      title: "As Above, So Below",
      myth: "The same shapes return at every scale.\n\nFind one pattern that repeats, in a shell and a galaxy, a river and a vein, and study it in both.\n\nPattern unlocked. Find it under Understand.",
      libId: "lib_wz_pattern",
      criteria: "Accumulate 20 minutes of Pattern.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Pattern", stat: "wis", target: 20, unit: "minutes" }],
    },
    {
      id: "wz_vision",
      title: "Vision",
      myth: "What you cannot see, you cannot build.\n\nMake a vision board of what you truly want. A few images, no more. Put it where you will see it every day.\n\nVision Board unlocked. Find it under Will.",
      libId: "lib_wz_vision",
      criteria: "Make your vision board, then mark it complete.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Vision Board", stat: "wil" }],
    },
    {
      id: "wz_intend",
      title: "Intention",
      myth: "Choose one thing from your board. Small, clear, real.\n\nAct on it every day for a week. Will is not wanting. Will is the step.\n\nIntend unlocked. Find it under Will.",
      libId: "lib_wz_intend",
      criteria: "Take 7 actions toward one intention.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Intend", stat: "wil", target: 7, unit: "actions" }],
    },
    {
      id: "wz_surrender",
      title: "Surrender",
      myth: "You have seen it. You have acted. Now let it go.\n\nSit with your intention and offer it to Source. Thy will, in whatever words are yours.\n\nSurrender unlocked.",
      libId: "lib_wz_surrender",
      criteria: "Accumulate 20 minutes of Surrender.",
      unlocks: [{ kind: "activity", practiceType: "sitting", name: "Surrender", stat: "ali", target: 20, unit: "minutes" }],
    },
    {
      id: "wz_ledger",
      title: "The Ledger",
      myth: "The Wizard learns from what happens, not from what was hoped.\n\nWrite down what you intend. Come back when something moves, whether in a week or in ten years. Some things take a decade to fall into place.\n\nOpen three intentions.",
      libId: "lib_wz_ledger",
      criteria: "Open 3 intentions in the Ledger.",
      unlocks: [{ kind: "ledger", target: 3 }],
    },
    {
      id: "wz_work",
      title: "The Work",
      isCapstone: true,
      myth: "Bring one thing from thought into form.\n\nUnderstand what it takes. Will it. Surrender it. Finish it. A shelf, a garden bed, a letter sent, something broken made whole.\n\nWhen it exists, mark it complete.",
      libId: "lib_wz_work",
      criteria: "Bring one thing into form, then mark it complete.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "The Work", stat: "wil" }],
    },
    {
      id: "wz_dream", title: "Dream", minMastery: 2,
      myth: "In dreams, thought becomes form at once.\n\nKeep a dream journal. Check, through the day, whether you are dreaming. One night, you will know.",
      libId: "lib_wz_dream", criteria: "Keep a dream journal and practice reality checks, then mark it complete.", unlocks: [],
    },
    {
      id: "wz_matter", title: "Matter and Energy", minMastery: 3,
      myth: "What is a thing made of?\n\nStudy what the sciences say, and where they stop.",
      libId: "lib_wz_matter", criteria: "Study matter and energy, then mark it complete.", unlocks: [],
    },
    {
      id: "wz_season", title: "A Season", minMastery: 4,
      myth: "Hold one intention for a season.\n\nOpen it in the Ledger. Act on it every week. Surrender it every week.",
      libId: "lib_wz_season", criteria: "Hold one intention for a season, then mark it complete.", unlocks: [],
    },
    {
      id: "wz_mind", title: "Mind", minMastery: 5,
      myth: "The instrument studies itself.\n\nWhat is a thought? What is awareness? Study what is known, and sit with what is not.",
      libId: "lib_wz_mind", criteria: "Study consciousness, then mark it complete.", unlocks: [],
    },
    {
      id: "wz_wuwei", title: "Wu Wei", minMastery: 6,
      myth: "Surrender is not only for the sit.\n\nDo the work fully, and let go of its fruit while your hands are still moving.",
      libId: "lib_wz_wuwei", criteria: "Practice surrender in action, then mark it complete.", unlocks: [],
    },
    {
      id: "wz_hermetic", title: "The Hermetic Principles", minMastery: 7,
      myth: "An old map of how reality works.\n\nStudy it. Test it against your life. Find a teacher, or follow the questions yourself.",
      libId: "lib_wz_hermetic", criteria: "Study the Hermetic principles, then mark it complete.", unlocks: [],
    },
    {
      id: "wz_maps", title: "The Maps", minMastery: 8,
      myth: "Every tradition drew the territory.\n\nStudy two of their maps side by side. Notice where they agree.",
      libId: "lib_wz_maps", criteria: "Study two maps of reality, then mark it complete.", unlocks: [],
    },
    {
      id: "wz_year", title: "A Year", minMastery: 9,
      myth: "Hold one intention for a year.\n\nUnderstand it. Will it. Surrender it, again and again.",
      libId: "lib_wz_year", criteria: "Hold one intention for a year, then mark it complete.", unlocks: [],
    },
    {
      id: "wz_onewill", title: "One Will", minMastery: 10,
      myth: "There was never your will and Source's will.\n\nThere is one will, moving through you.",
      libId: "lib_wz_onewill", criteria: "Mark it complete when you are ready.", unlocks: [],
    },
  ],
  sword: [
    {
      id: "ss_trial",
      title: "Sword Saint Trial",
      isTrial: true,
      myth: "Before the sword, the one who holds it.\n\nSit for ten minutes. Stand for ten minutes. In each, bring your attention to all three centers at once: the belly, the heart, the head. Let them line up, one above the other, until they feel like a single column.\n\nAfter each session, choose all three centers on the review screen.\n\nWalk through it, and the Sword Saint's way opens.",
      libId: "lib_ss_trial",
      criteria: "Complete the Sword Saint Trial: 10-min Sit and 10-min Stand, with belly, heart and head.",
      unlocks: [],
    },
    {
      id: "ss_sense",
      title: "Divine Sense",
      myth: "Line up the three centers. Then let go of effort.\n\nLet will rest, and let attention sink into the belly. Feel what is there when you stop pushing. Feel the Divine in yourself.\n\nDivine Sense unlocked. Find it under Divine Sword.",
      libId: "lib_ss_sense",
      criteria: "Accumulate 10 minutes of Divine Sense.",
      unlocks: [{ kind: "activity", practiceType: "sitting", name: "Divine Sense", stat: "ali", target: 10, unit: "minutes" }],
    },
    {
      id: "ss_breath",
      title: "Divine Breath",
      myth: "Now breathe it.\n\nFind the Divine Sense in the belly. With each breath, let it widen: into the chest, the limbs, the skin, until the whole body is filled.\n\nDivine Breath unlocked. Find it under Divine Sword.",
      libId: "lib_ss_breath",
      criteria: "Accumulate 10 minutes of Divine Breath.",
      unlocks: [{ kind: "activity", practiceType: "standing", name: "Divine Breath", stat: "vit", target: 10, unit: "minutes" }],
    },
    {
      id: "ss_sword",
      title: "Divine Sword",
      myth: "Take up the sword. Stand in guard.\n\nLet the Divine Sense flow from the three centers, through the arms and the hands, into the blade, to its tip. Stand still and let it fill the sword.\n\nDivine Sword unlocked.",
      libId: "lib_ss_sword",
      criteria: "Accumulate 10 minutes of Divine Sword, standing still.",
      unlocks: [{ kind: "activity", practiceType: "standing", name: "Divine Sword", stat: "ali", target: 10, unit: "minutes" }],
    },
    {
      id: "ss_motion",
      title: "Sword in Motion",
      myth: "Now let the sword move, and keep the current flowing.\n\nRaise. Cut. Return. Five hundred times, and not one of them empty.\n\nSword in Motion unlocked. Find it under Divine Sword.",
      libId: "lib_ss_motion",
      criteria: "Make 500 cuts of Sword in Motion.",
      unlocks: [{ kind: "activity", practiceType: "train", name: "Sword in Motion", stat: "str", target: 500, unit: "reps" }],
    },
    {
      id: "ss_intent",
      title: "Intent Action",
      myth: "Every cut has a purpose behind it.\n\nHold your direction in life. Let it live in the heart and the gut, and move straight from there. Heart, body, action and purpose, as one.\n\nOne thousand cuts. Intent Action unlocked.",
      libId: "lib_ss_intent",
      criteria: "Make 1000 cuts of Intent Action.",
      unlocks: [{ kind: "activity", practiceType: "train", name: "Intent Action", stat: "wil", target: 1000, unit: "reps" }],
    },
    {
      id: "ss_unity",
      title: "Sword Unity",
      myth: "The current and the purpose, in one sword.\n\nLet the Divine Sword fill the blade, and let Intent Action move it. Until you cannot tell which is which.\n\nSword Unity unlocked. Find it under Divine Sword.",
      libId: "lib_ss_unity",
      criteria: "Accumulate 15 minutes of Sword Unity.",
      unlocks: [{ kind: "activity", practiceType: "train", name: "Sword Unity", stat: "ali", target: 15, unit: "minutes" }],
    },
    {
      id: "ss_future",
      title: "Feel Future",
      isCapstone: true,
      myth: "Feel the direction you are going. Then compare it with the Divine Sense.\n\nHold one path, then another, and feel each. Some feel like the Divine. Some do not. Change direction when you need to.\n\nPractice it on the long path of a life, and in the moment of training, with a partner if you can. When you have, mark it complete.\n\nFeel Future unlocked.",
      libId: "lib_ss_future",
      criteria: "Practice Feel Future, then mark it complete.",
      unlocks: [{ kind: "activity", practiceType: "any", name: "Feel Future", stat: "wis" }],
    },
  ],
  battlemage: [
    {
      id: "b_trial",
      title: "Battlemage Trial",
      isTrial: true,
      myth: "You have trained the body to act and the mind to see. Each class asked for its own vow. This one asks for both at once.\n\nThe Battlemage works with three centers, and they are not three separate things to master. They are one body learning to move as a single current — power from below, clarity from above, and the heart in between, holding the shape of it all.\n\nAs you practice each form, bring your attention to its center — and on the Ascend screen, after the timer, choose that center as where your awareness landed.\n\nStand, and rest your attention in the chest — the heart, the center that holds.\nSit, and bring it to the head — clarity, the center that directs.\nWalk, and let it sink into the belly — vitality, the center that drives.\n\nThree forms. Three centers. One current. Walk through it, and the Battlemage's way opens.",
      libId: "lib_b_trial",
      criteria: "Complete the Battlemage Foundation Trial: 3-min Stand, Sit, Walk.",
      unlocks: [],
    },
    {
      id: "b_stoke",
      title: "Stoke the Furnace",
      myth: "Every old tradition that worked with inner energy put the furnace in the same place: low in the belly, a few fingers below the navel, behind the soft wall of the abdomen. Not a metaphor for courage. A place you can find with your breath.\n\nStand. Let the knees soften and the weight settle. Breathe low, so the belly moves before the chest does. With each breath, gather the warmth there a little more — not by straining, but by returning, the way you'd feed a fire one stick at a time instead of throwing on the whole pile.\n\nWhen the session ends, let the fire bank down. Breathe normally. Feel your feet. If you ever feel light-headed or pressured, stop gathering and simply stand — the furnace is tended, not forced.\n\nYou are learning where your power lives before you ask it to do anything.",
      libId: "lib_b_stoke",
      criteria: "Accumulate 10 minutes of Stoke the Furnace.",
      unlocks: [{ kind: "activity", practiceType: "standing", name: "Stoke the Furnace", stat: "vit", target: 10, unit: "minutes" }],
    },
    {
      id: "b_core",
      title: "Move from Core",
      myth: "A fire that only warms the room it's in is half a fire. Now the furnace learns to drive something.\n\nStoke, then move. A strike, a turn, a step, a push — whatever form you choose, let it begin in the belly and travel outward, instead of starting at the hand and hoping the body follows. You'll feel the difference the first time it's right: the movement stops feeling like effort from the limbs and starts feeling like something released from the center.\n\nFive sets of ten. Slow enough to feel where each one starts. Count the movements that truly began at the core.\n\nThe Warrior learned to be strong. You are learning where strength comes from.",
      libId: "lib_b_core",
      criteria: "Complete 50 movements from the core — five sets of ten.",
      unlocks: [{ kind: "activity", practiceType: "train", name: "Move from Core", stat: "vit", target: 50, unit: "movements" }],
    },
    {
      id: "b_flow",
      title: "Core Flow",
      myth: "Single movements are sparks. This is the fire kept burning.\n\nMove continuously for twenty minutes, every motion drawing from the same center — forms, shadowboxing, flowing drills, a dance if that's what your body knows. The task is not to move impressively. It is to never lose the source. When you notice a movement has started from the arms or the head instead of the belly, don't stop. Just return to the furnace, and let the next one begin there.\n\nTwenty minutes, one sitting. Let it end as quietly as it began.\n\nPower that can be sustained is power you actually own.",
      libId: "lib_b_flow",
      criteria: "Move from the core continuously for 20 minutes in one session.",
      unlocks: [{ kind: "activity", practiceType: "train", name: "Core Flow", stat: "wil", target: 20, unit: "minutes", singleSession: true }],
    },
    {
      id: "b_accel",
      title: "Hyper Focus",
      myth: "The Sage learned to watch attention. The Battlemage learns to drive it.\n\nSit. Feel the warmth of the furnace below, and draw it upward — not literally, but the way you'd lean your whole weight into something. Then narrow your attention to a single point: the breath at the nostrils, a sound, a spot in front of you. For ten seconds, hold it there with everything you have. Sharp. Bright. Nothing else gets in.\n\nThen release completely, and rest before the next round. The release is half the practice. Attention that can't let go is only tension wearing a sharper face.\n\nTen rounds. Count each one honestly.\n\nYou are learning that focus isn't something you have. It's something you can do.",
      libId: "lib_b_accel",
      criteria: "Complete 10 rounds of 10-second acceleration.",
      unlocks: [{ kind: "activity", practiceType: "sitting", name: "Hyper Focus", stat: "wis", target: 10, unit: "rounds" }],
    },
    {
      id: "b_barrier",
      title: "Barrier",
      myth: "There is a space around your body that you already know, even if you've never named it. You feel it when someone stands too close, when a room changes as you walk into it, when you're watched from behind.\n\nStand. Let your attention settle in the chest, then let it widen — not out of the body, but around it, until you can sense the whole shape of the space you occupy. Front, sides, back, above. The heart is its center. You are not building anything yet. You are only becoming aware of what's already there.\n\nIt takes practice to hold it for even a minute. That's the whole task for now: notice the field, lose it, find it again.\n\nThe barrier begins as awareness. Everything it becomes later grows from this.",
      libId: "lib_b_barrier",
      criteria: "Accumulate 5 minutes of Barrier awareness.",
      unlocks: [{ kind: "activity", practiceType: "standing", name: "Barrier", stat: "hrt", target: 5, unit: "minutes" }],
    },
    {
      id: "b_field",
      title: "The Shifting Field",
      myth: "A field that only holds in a quiet room hasn't been tested yet.\n\nTake Barrier outside. Walk with the field around you, centered in the heart, and let the world move through it — wind, rain, a passing car, a dog, a stranger's glance, a branch you have to duck. Notice what happens at the edge when something crosses it. Does the field flinch? Collapse? Hold? There's no right answer yet. There's only what you notice.\n\nWhen you lose the field, and you will, simply find it again and keep walking.\n\nThe world is not an interruption to the practice. It's the material.",
      libId: "lib_b_field",
      criteria: "Accumulate 15 minutes holding the field while walking in a changing world.",
      unlocks: [{ kind: "activity", practiceType: "walking", name: "The Shifting Field", stat: "ali", target: 15, unit: "minutes" }],
    },
    {
      id: "b_proving",
      title: "The Proving Ground",
      isCapstone: true,
      myth: "Everything so far, you've practiced alone. Now the field meets something that moves back.\n\nFind a partner, a game, a ball, a sparring drill — anything with another body in it and an element you can't predict. Hold the Barrier from the heart. Bring the acceleration to the moment something comes toward you. Notice what you see before you think, what your body does before you decide, what the field registers that your eyes haven't yet.\n\nPlay. Keep it light enough to stay safe, and real enough to matter. Afterward, write a few lines: what met the field, and what happened when it did.\n\nThree centers, working as one, with someone else in the room. This is the way of the Battlemage.",
      libId: "lib_b_proving",
      criteria: "Accumulate 30 minutes of Barrier and Hyper Focus in practice with others, and write a reflection after one of those sessions.",
      unlocks: [
        { kind: "activity", practiceType: "train", name: "The Proving Ground", stat: "wil", target: 30, unit: "minutes" },
        { kind: "sessionNote", activity: "The Proving Ground" },
      ],
    },
  ],
};

/* Convenience: the verb shown for each unlocked practice type. */
const PRACTICE_TYPE_LABEL = {
  train: "Train",
  restore: "Restore",
};

/* Helper: is the class system unlockable for this player? */
function classGateMet(presenceLevel, completedChapters) {
  /* Presence Level requirement removed — Act I completion alone is the gate.
     The Foundation Trial (enforced, real sessions) and the 7-quest chain that
     follows already pace "how deep are you in this path" on their own; the
     level gate was a redundant second check on top of that, and keeping it
     would make Act I's own closing promise ("the paths now stand open")
     potentially false for anyone who finishes Act I before reaching level 10. */
  return Array.isArray(completedChapters) && completedChapters.includes(ACT1_FINAL_CHAPTER);
}

/* Advanced classes and the classes each one grows from (used for the map
   layout and the reveal rules). Whether one can be CHOSEN is decided by the
   Mastery bar in ADVANCED_CLASS_MASTERY below. */
const ADVANCED_CLASS_REQS = {
  mystic:     ["healer", "sage"],
  battlemage: ["warrior", "sage"],
  martial:    ["warrior"],
  herbalist:  ["healer"],
  wizard:     ["sage"],
  sword:      ["healer", "warrior"],
};
/* The Mastery level each prerequisite class must reach before an advanced
   class can be chosen. Mastery 1 = that class's quest chain complete.
   Planned classes (Sword Saint, Wizard, Herbalist) are listed too, so their
   bar is ready when their quests are written. */
const ADVANCED_CLASS_MASTERY = {
  mystic:     { healer:10, sage:10 },
  battlemage: { warrior:1, sage:1 },
  martial:    { warrior:3 },
  sword:      { healer:10, warrior:10 },
  wizard:     { sage:10 },
  herbalist:  { healer:3 },
};
/* A class's current Mastery level: 0 until its quest chain is complete. */
function classMasteryLevel(cid, questProgress={}, mastery={}){
  if(!chainComplete(cid, questProgress)) return 0;
  return masteryLevelFromXP(cid, mastery?.[cid]?.xp||0);
}
function advancedReqs(classId){
  return ADVANCED_CLASS_MASTERY[classId] || Object.fromEntries((ADVANCED_CLASS_REQS[classId]||[]).map(c=>[c,1]));
}
function advancedGateMet(classId, questProgress={}, mastery={}){
  return Object.entries(advancedReqs(classId)).every(([cid,lvl])=>classMasteryLevel(cid, questProgress, mastery)>=lvl);
}
function mysticGateMet(classState){
  if(!classState) return false;
  return advancedGateMet("mystic", classState.questProgress, classState.mastery);
}

/* ── PROGRESSIVE CONTROL UNLOCKS ──────────────────────────────────────────
   Anchor/Ascend controls reveal as Act I chapters are reached. A control tied
   to chapter N becomes available once chapter N is active — i.e. chapter N-1 is
   complete (mirrors the Library's chapterActive logic). The first session, before
   any chapter is complete, shows only the guide text and the Ascend button. */
const CONTROL_UNLOCK_CHAPTER = {
  modifiers: 2,   // Align/Relax/Breathe header + (future) modifier controls
  pause:     2,   // pause button during a session
  pin:       3,   // pin this session on the map
  practiceType: 4,// Sit / Stand / Walk type picker
  activities: 5,  // Activities picker (Chant + class skills live here)
  centers:   6,   // "where did your attention land" center selection
};
function controlUnlocked(name, completedChapters=[]) {
  const ch = CONTROL_UNLOCK_CHAPTER[name];
  if(ch==null) return true;
  // available once chapter `ch` is active: chapter ch-1 complete (or ch itself)
  return completedChapters.includes(ch-1) || completedChapters.includes(ch);
}
function anchorUnlocks(completedChapters=[]) {
  return {
    modifiers:    controlUnlocked("modifiers", completedChapters),
    pause:        controlUnlocked("pause", completedChapters),
    pin:          controlUnlocked("pin", completedChapters),
    practiceType: controlUnlocked("practiceType", completedChapters),
    activities:   controlUnlocked("activities", completedChapters),
    centers:      controlUnlocked("centers", completedChapters),
  };
}

/* Helper: fresh class-system state attached to player. */
function freshClassState() {
  return {
    unlocked: false,      // gate met & acknowledged
    activeClass: null,    // "warrior" | "healer" | "sage"
    chosenClasses: [],    // supports future multiclass; order chosen
    trialProgress: {},    // { warrior: {sitting:bool, standing:bool, walking:bool}, ... }
    questProgress: {},    // { questId: true } once a quest is complete
    inquireAnswered: {},  // { "What am I resisting?": true, ... }
    epilogueRevealed: {}, // { warrior: bool } once chain complete
    mastery: {},           // { warrior: { xp: 0 }, ... } — exists only once chain is complete
    trialCelebrated: {},  // { warrior: bool } — has the Trial Complete screen been shown for this class yet
  };
}

/* ── CLASS MASTERY ─────────────────────────────────────────────────────────
   The 7-quest chain is each path's foundation, not its ceiling. The moment the
   chain completes, the player is granted Mastery 1 outright (a flat milestone,
   no retroactive XP math), and mastery XP begins counting toward Mastery 2.

   Earning, once a path has reached Mastery 1:
     - Continues accruing from that path's relevant practice FOREVER, even
       while a different path is active (practice is practice).
     - Mastery BONUSES (small unlocks like Cold Exposure) only activate while
       that path is the active one — established ≠ in-use.
   Before Mastery 1 (during the 7-quest chain), only the active path earns. */
/* Flat for now: every Mastery level costs the same XP (360 XP = 1 hour of
   qualifying practice at the base rate of 1 XP per 10 s). Per class so one
   can be tuned on its own later (Sage earns most easily, via plain Sit). */
const MASTERY_XP_PER_LEVEL = { warrior: 360, healer: 360, sage: 360, mystic: 360, battlemage: 360, martial: 360, herbalist: 360, wizard: 360, sword: 360 };
const masteryTotalXPForLevel = (classId, L) => (MASTERY_XP_PER_LEVEL[classId]??360) * Math.max(0,L-1);
const masteryLevelFromXP = (classId, xp) => {
  let L=1;
  while(masteryTotalXPForLevel(classId, L+1) <= Math.max(0,xp)) L++;
  return L;
};

/* Per-activity XP multipliers — applies to BOTH Presence and mastery XP, and
   is tracked TIME-SEGMENTED within a session (toggling Horse Stance on/off
   mid-Stand only multiplies the minutes it was actually active). If more than
   one multiplier-activity is ever active at once, the highest applies, not
   stacked. Default 1x for everything not listed, including future
   user-created activities unless explicitly given their own multiplier later. */
const ACTIVITY_MULTIPLIERS = {
  "Run": 2,
  "Horse Stance": 3,
};
function multiplierFor(activityName){ return ACTIVITY_MULTIPLIERS[activityName] ?? 1; }

/* Given a chronological log of {ts, id, on} toggle events (ts in elapsed
   seconds, NOT wall-clock — so paused time is automatically excluded, same
   units as the session's own pause-aware timer) and the session's total
   elapsed seconds, compute the multiplier-weighted "effective seconds" for
   XP purposes. If multiple multiplier activities were ever on at once, the
   highest one applies for that stretch, not stacked. No events at all (the
   overwhelming majority of sessions) → weighted === raw elapsed, unchanged. */
function weightedElapsedSeconds(events, totalElapsed, activities){
  const byId = {}; activities.forEach(a=>{ byId[a.id]=a; });
  const sorted = [...events].sort((a,b)=>a.ts-b.ts);
  let activeSet = new Set(), cursor = 0, weighted = 0;
  const currentMult = () => activeSet.size===0 ? 1 : Math.max(...[...activeSet].map(id=>multiplierFor(byId[id]?.name)));
  for(const ev of sorted){
    weighted += Math.max(0, ev.ts-cursor) * currentMult();
    cursor = ev.ts;
    if(ev.on) activeSet.add(ev.id); else activeSet.delete(ev.id);
  }
  weighted += Math.max(0, totalElapsed-cursor) * currentMult();
  return weighted;
}

/* Flat, deliberately small bonus per logged unit (rep, km, or any future
   countable unit) — same formula regardless of unit type. Kept modest so it
   reads as a nice bonus for real effort, not a second economy worth gaming by
   mashing +10. Does NOT apply to unit:"minutes" activities, since those are
   already paid via session duration × multiplier — counting their minutes
   again here would double-pay the same time. */
const COUNT_BONUS_PER_UNIT = 0.08; // ~0.08 XP per rep/km — e.g. 100 pushups ≈ 8 XP, a few minutes' worth
/* Unused since Nov 2026: session XP is now time or counts, whichever is more (see handleDone). */
function countBonusXP(loggedCounts, activitiesById){
  let bonus=0;
  Object.entries(loggedCounts).forEach(([id,v])=>{
    const act=activitiesById[id];
    if(act && act.unit!=="minutes") bonus += v*COUNT_BONUS_PER_UNIT;
  });
  return bonus;
}

/* Mastery bonuses — small unlocks granted at a given mastery level for a given
   path. Intentionally a short, easy-to-extend list; add a line, nothing else
   to wire. Only active (selectable) while that path is the player's active one. */
/* Shown once per class, right after the Foundation Trial finishes and before
   the quest chain takes over — a brief threshold moment so the trial's end
   doesn't pass in silence. Distinct voice per class, matching each path's
   established register (forge/vow for Warrior, wound/compassion for Healer,
   witnessing/question for Sage, dissolving/union for Mystic). */
const TRIAL_WELCOME = {
  warrior: {
    title: "Let's Burn Some Muscle",
    body: "Discipline. Strength. Endurance.\n\nIt's time to push it to the limit, and grow beyond.",
  },
  healer: {
    title: "The Heart of Mystery",
    body: "Feel. Release. Nourish.\n\nIt's time to restore what has been lost, coming back to wholeness.",
  },
  sage: {
    title: "The Question Is Asked",
    body: "Who am I?\n\nKnow thyself.",
  },
  martial: {
    title: "Form of the Formless",
    body: "Power. Range. Control.\n\nExpress your potential.",
  },
  battlemage: {
    title: "Wisdom and Power Combine",
    body: "These techniques require a solid foundation.\n\nInternal mastery shows externally.",
  },
  sword: {
    title: "The Living Blade",
    body: "Divine Sword. Intent Action. Feel Future.\n\nWhat you feel within, the sword carries out.",
  },
  wizard: {
    title: "Thought into Form",
    body: "Understand. Will. Surrender.\n\nSee how it works. Act on it. Offer it to Source.",
  },
  herbalist: {
    title: "The Green Teachers",
    body: "Gather. Prepare. Consume.\n\nLearn what the earth already offers.",
  },
  mystic: {
    title: "Commune with the Divine",
    body: "Become one.",
  },
};

const MASTERY_BONUSES = {
  warrior: [],   // Cold Exposure moved into the Warrior chain (quest 4)
  martial: [],
  healer: [],
  sage: [],
  mystic: [],
  battlemage: [],
  herbalist: [],
  wizard: [],
  sword: [],
};

/* Shared: has this path's 7-quest foundation chain been fully completed? */
/* Self-healing migration: whenever activities are loaded (initial hydration,
   cloud restore, import, dev-mode disable), re-sync every class-skill
   activity's metadata (target/unit/stat/practiceType/singleSession) against
   whatever the CURRENT quest data actually says. This matters because
   activities are only ever created ONCE, the first time their quest becomes
   active — if a quest's numbers get tuned later (as we've done repeatedly
   throughout this build), anyone who already has that activity from before
   the change is silently left with the OLD metadata forever, since nothing
   ever re-creates or re-checks it otherwise. This NEVER touches `count` —
   real, earned progress is never reset just because a definition changed. */
/* Renamed practices: old name -> new. Applied to activities, sessions and
   dailies on load and import, so history and quest progress carry over. */
const ACTIVITY_RENAMES = { "Mind Acceleration":"Hyper Focus" };
const renameAct = n => ACTIVITY_RENAMES[n] || n;
function migrateSessionNames(sessions){
  if(!Array.isArray(sessions)) return sessions;
  return sessions.map(x=>{
    if(!Array.isArray(x?.activities) || !x.activities.some(a=>ACTIVITY_RENAMES[a?.name])) return x;
    return { ...x, activities: x.activities.map(a=>ACTIVITY_RENAMES[a?.name] ? { ...a, name: renameAct(a.name) } : a) };
  });
}
function migrateActivityMetadata(activities){
  if(!Array.isArray(activities)) return activities;
  activities = activities.map(a=>ACTIVITY_RENAMES[a?.name] ? { ...a, name: renameAct(a.name) } : a);
  const unlockByName = {};
  Object.values(QUEST_CHAINS).forEach(chain=>{
    chain.forEach(q=>(q.unlocks||[]).forEach(u=>{
      if(u.kind==="activity") unlockByName[u.name]=u;
    }));
  });
  const RETIRED_FUND = ["fund_w_arms","fund_w_legs","fund_w_core","fund_w_endure","fund_h_body","fund_h_heart","fund_h_rel","fund_h_world"];
  return activities.filter(a=>!(a && RETIRED_FUND.includes(a.id))).map(a=>{
    /* One-time rename: "Communion" was renamed to "Commune" — anyone who
       already has the old-named activity gets it renamed in place (id and
       name updated to match), with count fully preserved, rather than ending
       up with an orphaned old activity AND a fresh duplicate at count 0. */
    if(a.name==="Communion"){
      a = {...a, id:"cls_commune", name:"Commune"};
    }
    /* Fundamentals redesign: Arms/Legs/Core merged into Strengthen; the
       Healer's "Forgiveness & Gratitude" became Forgiveness (id and count kept). */
    if(a.category==="w_arms"||a.category==="w_legs"||a.category==="w_core"){
      a = {...a, category:"w_strengthen"};
    }
    if(a.name==="Forgiveness & Gratitude"){
      a = {...a, name:"Forgiveness"};
    }
    if(a.id==="bonus_w_cold" && a.masteryBonus){
      const { masteryBonus, bonusPath, ...rest } = a;
      a = rest;
    }
    if(a.id==="chant_voi"){
      const inSync = a.target===CHANT_QUEST.target && a.unit===CHANT_QUEST.unit && a.practiceType==="core";
      return inSync ? a : {...a, practiceType:"core", target:CHANT_QUEST.target, unit:CHANT_QUEST.unit};
    }
    if(!a.classSkill) return a; // never touch user-created activities
    const u = unlockByName[a.name];
    if(!u) return a; // no current quest defines this skill (shouldn't normally happen)
    const target = u.target ?? null, unit = u.unit ?? null, singleSession = !!u.singleSession;
    const category = u.category ?? a.category ?? null;
    const inSync = a.target===target && a.unit===unit && a.stat===u.stat &&
                   a.practiceType===u.practiceType && a.singleSession===singleSession && (a.category??null)===category;
    return inSync ? a : {...a, stat:u.stat, practiceType:u.practiceType, target, unit, singleSession, ...(category?{category}:{})};
  });
}

/* One-time rename migration: the Healer quest "Communion" was renamed to
   "Commune" (id h_communion -> h_commune). Anyone who already completed it
   under the old id would otherwise show it as incomplete forever, since the
   new code only ever checks questProgress.h_commune. */
/* One-time credits for quests inserted into a chain after launch: anyone already
   past the quest that now follows is credited, so nobody is pushed backwards.
   Order matters (run top to bottom). Add a line here for the next insertion. */
const QUEST_CREDIT_MIGRATIONS = [
  { flag:"warriorStretchAdded",    past:["w_measure"],                    credit:"w_stretch" },   // w_stretch has since moved to Healer; kept so old saves resolve the same
  { flag:"healerGratitudeAdded",   past:["h_forgive"],                    credit:"h_gratitude" },
  { flag:"stretchToHealer",        past:["h_tension"],                    credit:"h_stretch" },
  { flag:"warriorDisciplineAdded", past:["w_measure","w_cold","w_proving"], credit:"w_discipline" },
];
function migrateClassState(cs, activities){
  if(!cs || typeof cs!=="object") return cs;
  let out = splitAnchorDaily(cs);
  /* Nov 2026: check dailies count (×N) in dailyAmounts; move old once-a-day marks over. */
  const chk=(out.dailies||[]).filter(d=>d.kind==="check" && (out.dailyChecks?.[d.id]||[]).length);
  if(chk.length){
    const amts={...(out.dailyAmounts||{})}, checks={...(out.dailyChecks||{})};
    chk.forEach(d=>{ const m={...(amts[d.id]||{})}; checks[d.id].forEach(day=>{ m[day]=Math.max(m[day]||0,1); }); amts[d.id]=m; delete checks[d.id]; });
    out={...out, dailyAmounts:amts, dailyChecks:checks};
  }
  /* Nov 2026: a check is a count of times (target 1); one kind instead of two. */
  if((out.dailies||[]).some(d=>d.kind==="check")) out={...out, dailies:out.dailies.map(d=>d.kind==="check" ? {...d, kind:"amount", unit:"times", target:d.target||1} : d)};
  const qp = out.questProgress;
  if(qp && qp.h_communion!==undefined && qp.h_commune===undefined){
    const { h_communion, ...rest } = qp;
    out = { ...out, questProgress: { ...rest, h_commune: h_communion } };
  }
  /* Warrior restructure (Oct 2026): the martial quests (Stance/Horse,
     Punch, Kick, Footwork, Flow) moved to the Martial Arts path, keeping
     their ids, so any progress on them carries straight across. Anyone who
     had COMPLETED the old seven-quest Warrior chain is credited with the new
     chain too (The Measure, Cold Exposure, The Proving), so their Warrior
     mastery and every gate built on it (Battlemage, Martial Arts) stay open. */
  const q2 = out.questProgress || {};
  const OLD_WARRIOR = ["w_strength","w_run","w_horse","w_punch","w_kick","w_footwork","w_flow"];
  if(!out.warriorRestructured){
    const legacyDone = OLD_WARRIOR.every(id=>q2[id]);
    out = { ...out, warriorRestructured:true,
      questProgress: legacyDone ? { ...q2, w_measure:true, w_cold:true, w_proving:true } : q2 };
  }
  /* Stretch (Warrior) and Gratitude (Healer) were added to their chains:
     anyone already past the quest just before them is credited, so nobody is
     pushed back behind a quest they have effectively outgrown. */
  QUEST_CREDIT_MIGRATIONS.forEach(m=>{
    if(out[m.flag]) return;
    const q = out.questProgress || {};
    out = { ...out, [m.flag]:true,
      questProgress: (m.past.some(id=>q[id]) && !q[m.credit]) ? { ...q, [m.credit]:true } : q };
  });
  if(Array.isArray(out.dailies) && out.dailies.some(d=>ACTIVITY_RENAMES[d.match]||ACTIVITY_RENAMES[d.label])){
    out = { ...out, dailies: out.dailies.map(d=>({ ...d,
      ...(ACTIVITY_RENAMES[d.match]?{match:renameAct(d.match)}:{}),
      ...(ACTIVITY_RENAMES[d.label]?{label:renameAct(d.label)}:{}) })) };
  }
  return migrateDailies(out, activities);
}

/* ── Quest requirement checks: the ONE place that decides whether a quest's
   activity targets, journal entries and session notes are met. Used by the
   session handler, the journal handler and the quest page. `loggedCounts` is
   this session's counts; without it a singleSession target falls back to the
   lifetime count. */
const questTargetUnlocks = q => (q.unlocks||[]).filter(u=>u.kind==="activity" && u.target);
function questTargetsMet(q, activities=[], loggedCounts=null){
  return questTargetUnlocks(q).every(u=>{
    const act=activities.find(a=>a.name===u.name);
    if(!act) return false;
    if(u.singleSession && loggedCounts) return (loggedCounts[act.id]||0) >= u.target;
    return (act.count||0) >= u.target;
  });
}
const questEntryUnlocks = q => (q.unlocks||[]).filter(u=>u.kind==="journalEntry");
const questEntriesMet = (q, jEnt=[]) => questEntryUnlocks(q).every(u=>jEnt.some(e=>e.tag==="release" && e.releaseKind===u.entryKind));
const questNotesMet = (q, sessions=[]) => (q.unlocks||[]).filter(u=>u.kind==="sessionNote").every(u=>
  sessions.some(x=>(x.activities||[]).some(a=>a.name===u.activity) && x.reflection && String(x.reflection).trim()));

/* Mastery quests (minMastery) sit outside the numbered chain: they open once
   the chain is complete and the path's mastery reaches their level. */
function isChainQuest(q){ return !q.isTrial && !q.isEpilogue && !q.minMastery; }
function masteryQuestsOf(classId){ return (QUEST_CHAINS[classId]||[]).filter(q=>q.minMastery); }
function chainComplete(classId, questProgress={}){
  const numbered = (QUEST_CHAINS[classId]||[]).filter(isChainQuest);
  return numbered.length>0 && numbered.every(q=>questProgress[q.id]);
}

/* Shared: is a given quest either already complete, or the CURRENTLY ACTIVE
   quest in its chain (trial done, and every quest before it already done)?
   This is what a quest's own unlock should gate on — never on the quest's
   OWN completion, or nothing could ever reach the completion that requires
   using the very thing the quest unlocks (e.g. Tend must be usable while
   Deep Listening is active, not only after Deep Listening is already done). */
function questActiveOrDone(classId, questId, questProgress={}, trialDoneFn=()=>true, masteryXP=0){
  if(questProgress?.[questId]) return true;
  if(!trialDoneFn(classId)) return false;
  const mq=(QUEST_CHAINS[classId]||[]).find(q=>q.id===questId && q.minMastery);
  if(mq) return chainComplete(classId, questProgress) && masteryLevelFromXP(classId, masteryXP) >= mq.minMastery;
  const numbered = (QUEST_CHAINS[classId]||[]).filter(isChainQuest);
  const idx = numbered.findIndex(q=>q.id===questId);
  if(idx===-1) return false;
  if(idx===0) return true;
  return numbered.slice(0,idx).every(q=>questProgress?.[q.id]);
}

/* Reverse lookup: which activity NAMES belong to each path (its own quest-chain
   skills, plus its mastery-bonus skills like Cold Exposure) — used to credit
   mastery XP to a path whenever one of its skills is actually used in a
   session, regardless of which session TYPE that skill happens to live under
   (e.g. Run is a Warrior skill even though it's logged under a Walk session). */
/* ─── FUNDAMENTALS ────────────────────────────────────────────────────────
   The repeatable core of each path — the basics returned to for life, after
   the quest chain has taught them. The chain is learned once; Fundamentals
   are walked forever.
   Counting: a DAY counts once per Fundamental when it is trained at all, in
   any honest amount — no quota. Growth shows as a personal best (longest
   session for minute-based ones, biggest single-session total otherwise).
   Everything is computed from session + journal history, so existing
   players start with their real record, not zero.
     name         also the loggable activity's name (reused if one exists)
     sources      other activity names whose use counts for this Fundamental
     journal      journal entries that count ({tag, tendKind?, releaseKind?})
     reflectSit   a Sit with a written reflection counts (Sage's Reflect)
     activity     false = counted only from journal/reflection, nothing to pick
     unlockQuest  the activity becomes pickable once this quest is active
                  (omitted = once the path's trial is complete)            */
const FUNDAMENTALS = {
  warrior: [
    /* Categories, not activities: each holds its exercises (Pushups under
       Arms…) and whatever the player adds. `legacy` names count old history
       logged under the category's own name. */
    { id:"w_strengthen", name:"Strengthen", activity:false, category:true, unit:"reps",    stat:"str", practiceType:"train", variations:"Pushups, squats, core, chin-ups, lunges", sources:["Pushups","Squats","Core"], legacy:["Arms","Legs"], unlockQuest:"w_strength" },
    { id:"w_endure",    name:"Endure",     activity:false, category:true, unit:"minutes", stat:"wil", practiceType:"train", variations:"Run, hike, swim, cycle",                   sources:["Run"],                      legacy:["Endure"],       unlockQuest:"w_run" },
    { id:"w_discipline", name:"Discipline", activity:false, vow:true, variations:"Do nots, kept day by day", unlockQuest:"w_discipline" },
  ],
  healer: [
    { id:"h_feel",    name:"Feel",    unit:"minutes", stat:"hrt", practiceType:"any", variations:"Heart listening, commune, deep listening", sources:["Heart Listening","Commune"], legacy:["Heart","Relationships"], journal:[{tag:"tend", tendKind:"Deep Listening"}] },
    { id:"h_release", name:"Release", unit:"minutes", stat:"vit", practiceType:"any", variations:"Stretch, tension release, voice work, forgiveness", sources:["Stretch","Tension Release","Voice Work","Forgiveness"], legacy:["Forgiveness & Gratitude","Body"], journal:[{tag:"release", releaseKind:"Forgiveness"}] },
    { id:"h_nourish", name:"Nourish", unit:"minutes", stat:"hrt", practiceType:"any", variations:"Gratitude, service, tending people and places", sources:["Gratitude"], legacy:["World"], journal:[{tag:"release", releaseKind:"Gratitude"},{tag:"tend", tendKind:"Service"}] },
  ],
  sage: [
    { id:"s_observe", name:"Observe", unit:"minutes", stat:"wis", practiceType:"sitting", variations:"Sound, thought, emotion, body, attention", sources:["Observe Sound","Observe Thought","Observe Emotion","Observe Body","Observe Attention"], unlockQuest:"s_sound" },
    { id:"s_reflect", name:"Reflect", activity:false, stat:"wis", variations:"A sit, then a written reflection", reflectSit:true },
    { id:"s_inquire", name:"Inquire", activity:false, stat:"ali", variations:"A question sat with, answered in the journal", journal:[{tag:"inquire"}] },
  ],
  mystic: [
    { id:"m_devotion",  name:"Devotion",  unit:"minutes", stat:"hrt", practiceType:"any",     variations:"Chant, prayer, gratitude offered outward", sources:["Chant"] },
    { id:"m_communion", name:"Communion", unit:"minutes", stat:"ali", practiceType:"any",     variations:"With the living world, or another person",  sources:["The Senses","Another Person"], unlockQuest:"m_senses" },
    { id:"m_henosis",   name:"Henosis",   unit:"minutes", stat:"ali", practiceType:"any",     variations:"Resting with no object",                    sources:["Pulse","Breath","Thought","The Moment"], unlockQuest:"m_henosis" },
  ],
  martial: [
    { id:"ma_stance",   name:"Stance",       activity:false, unit:"minutes", stat:"str", variations:"Horse stance and the stances of your art",  sources:["Horse Stance"] },
    { id:"ma_strike",   name:"Strike",       activity:false, unit:"reps", stat:"str", variations:"Punches, kicks, elbows, knees",  sources:["Punch","Kick"], unlockQuest:"w_punch" },
    { id:"ma_throw",    name:"Throw",        unit:"minutes", stat:"str", practiceType:"train", variations:"Breakfalls and rolls first; grips, off-balancing and throws later", sources:[], minMastery:2 },
    { id:"ma_flow",     name:"Flow",         activity:false, unit:"minutes", stat:"wil", variations:"Footwork, forms, shadow work, free movement",  sources:["Footwork","Martial Flow"], legacy:["Martial Flow"], unlockQuest:"w_footwork" },
  ],
  sword: [
    { id:"ss_divine", name:"Divine Sword",  activity:false, category:true, unit:"minutes", stat:"ali", practiceType:"standing", variations:"Divine Sense, Divine Breath, the sword still and in motion", sources:["Divine Sense","Divine Breath","Divine Sword","Sword in Motion","Sword Unity"], unlockQuest:"ss_sense" },
    { id:"ss_intentf", name:"Intent Action", activity:false, category:true, unit:"reps",    stat:"wil", practiceType:"train",    variations:"Cuts moving straight from the heart and gut",                sources:["Intent Action","Sword Unity"], unlockQuest:"ss_intent" },
    { id:"ss_futuref", name:"Feel Future",   activity:false, category:true, stat:"wis", practiceType:"any",      variations:"The long path of a life, and the moment of training",        sources:["Feel Future"], unlockQuest:"ss_future" },
  ],
  wizard: [
    { id:"wz_understand", name:"Understand", activity:false, category:true, unit:"minutes", stat:"wis", practiceType:"any",     variations:"Study, follow the why, find the pattern", sources:["Study","Pattern"],                 unlockQuest:"wz_why" },
    { id:"wz_will",       name:"Will",       activity:false, category:true, unit:"actions", stat:"wil", practiceType:"any",     variations:"Vision, intention, action",              sources:["Intend","Vision Board","The Work"], unlockQuest:"wz_vision" },
    { id:"wz_surrender",  name:"Surrender",  activity:false, category:true, unit:"minutes", stat:"ali", practiceType:"sitting", variations:"Offer the outcome to Source",            sources:["Surrender"],                         unlockQuest:"wz_surrender" },
  ],
  herbalist: [
    { id:"he_gather",  name:"Gather",  activity:false, category:true, unit:"plants",       stat:"wis", practiceType:"any", variations:"Identify, grow, forage, source", sources:["Identify","Forage","Grow","Source"], unlockQuest:"he_identify" },
    { id:"he_prepare", name:"Prepare", activity:false, category:true, unit:"preparations", stat:"hrt", practiceType:"any", variations:"Infusions, decoctions, blends, syrups, tinctures, tonics, ferments",   sources:["Infuse","Decoct","Blend","Settle","Syrup","Tincture","Tonic","Concentrate","Formula","Ferment","Alchemy"],           unlockQuest:"he_infuse" },
    { id:"he_consume", name:"Consume", activity:false, category:true, unit:"minutes",      stat:"vit", practiceType:"any", variations:"Drink it slowly, and notice",       sources:["Sit with Tea","Taste","Herbal Sit"],              unlockQuest:"he_tea" },
  ],
  battlemage: [
    { id:"b_stoke",   name:"Stoke the Furnace", unit:"minutes", stat:"vit", practiceType:"standing", variations:"Breath to the furnace, then movement from core", sources:["Move from Core","Core Flow"], unlockQuest:"b_stoke" },
    { id:"b_accel",   name:"Hyper Focus", unit:"rounds",  stat:"wis", practiceType:"sitting",  variations:"Rounds of focus, then full release",            sources:[], unlockQuest:"b_accel" },
    { id:"b_barrier", name:"Barrier",           unit:"minutes", stat:"hrt", practiceType:"standing", variations:"The field, in stillness and in the world",       sources:["The Shifting Field","The Proving Ground"], unlockQuest:"b_barrier" },
  ],
};
/* Which practices each class offers in the anchor picker (active class only).
   Each foundation path owns one posture: Warrior=Stand, Healer=Walk, Sage=Sit.
   A Fundamental listed here is itself a practice, holding its activities;
   Train / Restore are catch-alls. */
const CLASS_PRACTICES = {
  warrior:    [{base:"standing"}, {base:"train"},   {fund:"w_strengthen"}, {fund:"w_endure"}],
  healer:     [{base:"walking"},  {base:"restore"}, {fund:"h_feel"}, {fund:"h_release"}, {fund:"h_nourish"}],
  sage:       [{base:"sitting"},  {fund:"s_observe"}],
  mystic:     [{base:"sitting"},  {fund:"m_devotion"}, {fund:"m_communion"}, {fund:"m_henosis"}],
  martial:    [{base:"standing"}, {base:"train"},   {fund:"ma_strike"}, {fund:"ma_flow"}, {fund:"ma_throw"}],
  battlemage: [{base:"standing"}, {base:"train"},   {fund:"b_stoke"}, {fund:"b_accel"}, {fund:"b_barrier"}],
  herbalist:  [{base:"sitting"},  {base:"restore"}, {fund:"he_gather"}, {fund:"he_prepare"}, {fund:"he_consume"}],
  wizard:     [{base:"sitting"},  {base:"walking"}, {fund:"wz_understand"}, {fund:"wz_will"}, {fund:"wz_surrender"}],
  sword:      [{base:"standing"}, {base:"train"},   {fund:"ss_divine"}, {fund:"ss_intentf"}, {fund:"ss_futuref"}],
};
const CLASS_DEFAULT_BASE = { warrior:"train", healer:"restore", sage:"sitting", mystic:"sitting", martial:"train", battlemage:"standing", herbalist:"restore", wizard:"sitting", sword:"standing" };
const PRACTICE_BASE_LABEL = { sitting:"Sit", standing:"Stand", walking:"Walk", train:"Train", restore:"Restore" };
/* The picker list for one class, or null when the full Sit/Stand/Walk set should
   show (no class, or its trial still running — every trial needs all three). */
function classPracticeList(cid, classState, unlockedTypes=[]){
  const cfg = CLASS_PRACTICES[cid];
  if(!cfg || !classState || !(classState.chosenClasses||[]).includes(cid) || !classTrialDone(classState, cid)) return null;
  const funds = FUNDAMENTALS[cid]||[];
  const out = [];
  cfg.forEach(e=>{
    if(e.base){
      if(["train","restore"].includes(e.base) && !unlockedTypes.includes(e.base)) return;
      out.push({ id:e.base, base:e.base, label:PRACTICE_BASE_LABEL[e.base] });
    } else {
      const f = funds.find(x=>x.id===e.fund);
      if(!f || !fundamentalUnlocked(f, cid, classState)) return;
      const base = (f.practiceType && f.practiceType!=="any") ? f.practiceType : CLASS_DEFAULT_BASE[cid];
      out.push({ id:"f:"+f.id, base, label:f.name, fundId:f.id, fund:f });
    }
  });
  return out.length ? out : null;
}
/* What the class's current quest wants practiced: the picker entry to open on and
   the activity to select. Only quests that count an activity toward a target
   (Punch 100, Horse Stance 10 min...) have one; the first unmet activity wins. */
function questPracticeTarget(cid, classState, activities=[], unlockedTypes=[]){
  const qp=classState?.questProgress||{};
  const q=(QUEST_CHAINS[cid]||[]).filter(isChainQuest).find(x=>!qp[x.id]);
  if(!q) return null;
  const list=classPracticeList(cid, classState, unlockedTypes);
  if(!list) return null;
  for(const u of (q.unlocks||[])){
    if(u.kind!=="activity" || !u.target) continue;
    const act=activities.find(a=>a.name===u.name);
    if(!act) continue;
    if(!u.singleSession && (act.count||0)>=u.target) continue;
    const entry = list.find(e=>e.fund && fundMatches(e.fund, act)) || list.find(e=>!e.fund && e.base===act.practiceType) || null;
    const base = entry ? entry.base : (act.practiceType && act.practiceType!=="any" ? act.practiceType : CLASS_DEFAULT_BASE[cid]);
    return { actId:act.id, entry, base };
  }
  return null;
}
const FUND_MARKS = [7, 21, 49, 108, 216, 365, 1000];
/* category id → its path, e.g. w_strengthen → warrior */
const FUND_OWNER = Object.fromEntries(Object.entries(FUNDAMENTALS).flatMap(([cid,fs])=>fs.map(f=>[f.id,cid])));
const fundMatches = (f, a) => a && (a.name===f.name && f.activity!==false || (f.sources||[]).includes(a.name) || (f.legacy||[]).includes(a.name) || a.category===f.id);

/* "groups" quests (The Measure, The Proving): each group is met by a session
   that used one of its activities for real — a logged count for counted
   activities, at least 30 s of session for minute-based ones.
     scope "since":  across every session since the quest became active
     scope "single": all groups inside ONE session
   best = the group's biggest value in a qualifying session (recorded as the
   baseline when recordBaseline is set). */
function sessionGroupValue(s, g){
  let v=0, hit=false;
  (s.activities||[]).forEach(a=>{
    if(!g.names.includes(a.name) && !(g.cat && a.category===g.cat)) return;
    if(!a.unit || a.unit==="minutes"){ if((s.elapsed||0)>=30){ hit=true; v=Math.max(v,(s.elapsed||0)/60); } }
    else { const c=Number(s.loggedCounts?.[a.id])||0; if(c>0){ hit=true; v+=c; } }
  });
  return hit ? v : null;
}
function groupsStatus(u, sessions=[], startedOn=null){
  const pool=(sessions||[]).filter(s=>s && s.date && (!startedOn || s.date>=startedOn));
  if(u.scope==="single"){
    let bestSession=null, bestHits=-1;
    pool.forEach(s=>{ const hits=u.groups.filter(g=>sessionGroupValue(s,g)!=null).length; if(hits>bestHits){ bestHits=hits; bestSession=s; } });
    return u.groups.map(g=>{ const v=bestSession?sessionGroupValue(bestSession,g):null; return {label:g.label, met:v!=null, best:v||0}; });
  }
  return u.groups.map(g=>{
    let best=null; pool.forEach(s=>{ const v=sessionGroupValue(s,g); if(v!=null) best=Math.max(best??0,v); });
    return {label:g.label, met:best!=null, best:best||0};
  });
}

/* The next unfinished step of a path's Foundation Trial, or null. */
function nextTrialStep(classState, cid){
  const cls=CLASS_BY_ID[cid]; if(!cls) return null;
  const prog=classState?.trialProgress?.[cid]||{};
  return cls.trial.find(st=>!prog[st.type]) || null;
}
function classTrialDone(classState, cid){
  const cls=CLASS_BY_ID[cid]; if(!cls || !classState) return false;
  const prog=classState.trialProgress?.[cid]||{};
  return cls.trial.every(st=>prog[st.type]);
}
function fundamentalUnlocked(f, cid, classState){
  if(!classState || !classTrialDone(classState, cid)) return false;
  if(f.minMastery){
    if(!chainComplete(cid, classState.questProgress||{})) return false;
    if(masteryLevelFromXP(cid, classState.mastery?.[cid]?.xp||0) < f.minMastery) return false;
  }
  if(!f.unlockQuest) return true;
  return questActiveOrDone(cid, f.unlockQuest, classState.questProgress, c=>classTrialDone(classState, c), classState.mastery?.[cid]?.xp||0);
}
/* Days trained, personal best and marks for each of a path's Fundamentals. */
function computeFundamentals(cid, sessions=[], jEnt=[], classState=null){
  return (FUNDAMENTALS[cid]||[]).map(f=>{
    const days=new Set(); let best=0;
    if(f.vow) vowDaysOf(classState, cid).forEach(d=>days.add(d));
    (sessions||[]).forEach(s=>{
      const d=s.date; if(!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
      const acts=(s.activities||[]).filter(a=>fundMatches(f,a));
      const reflectHit = !!(f.reflectSit && s.typeId==="sitting" && s.reflection && String(s.reflection).trim());
      if(!acts.length && !reflectHit) return;
      days.add(d);
      if(!acts.length || !f.unit) return;
      if(f.unit==="minutes") best=Math.max(best,(s.elapsed||0)/60);
      else {
        const sum=acts.filter(a=>a.name===f.name || a.unit===f.unit).reduce((t,a)=>t+(Number(s.loggedCounts?.[a.id])||0),0);
        best=Math.max(best,sum);
      }
    });
    (jEnt||[]).forEach(e=>{
      if(!e || !e.date) return;
      const hit=(f.journal||[]).some(j=>e.tag===j.tag && (!j.tendKind||e.tendKind===j.tendKind) && (!j.releaseKind||e.releaseKind===j.releaseKind));
      if(!hit) return;
      days.add(e.date);
      if(f.unit==="minutes" && e.tendMinutes) best=Math.max(best, Number(e.tendMinutes)||0);
    });
    const n=days.size;
    return {...f, days:n, best, next:FUND_MARKS.find(m=>m>n)||null, prev:[...FUND_MARKS].reverse().find(m=>m<=n)||0};
  });
}
const fmtFundBest = f => {
  if(!f.best) return "—";
  if(f.unit==="minutes") return `${Math.round(f.best)} min`;
  return `${Math.round(f.best)} ${f.unit||""}`.trim();
};

const PATH_SKILL_NAMES = {};
Object.entries(QUEST_CHAINS).forEach(([cid,chain])=>{
  PATH_SKILL_NAMES[cid] = new Set();
  chain.forEach(q=>(q.unlocks||[]).forEach(u=>{ if(u.kind==="activity") PATH_SKILL_NAMES[cid].add(u.name); }));
});
Object.entries(MASTERY_BONUSES).forEach(([cid,bonuses])=>{
  bonuses.forEach(b=>PATH_SKILL_NAMES[cid]?.add(b.name));
});
Object.entries(FUNDAMENTALS).forEach(([cid,fs])=>{
  fs.forEach(f=>{ if(f.activity!==false) PATH_SKILL_NAMES[cid]?.add(f.name); });
});

/* Which path(s) does a completed session qualify for mastery XP? Inclusive,
   not exclusive — a session can credit more than one path if it genuinely
   earns it (e.g. a Sit with the Throat center selected credits both Sage and
   Healer). Rules: that path's own skills used (any session type) OR Warrior
   via Stand, Sage via Sit, Healer via Chest/Throat awareness landing. */
function masteryPathsForSession(s){
  const paths = new Set();
  const names = (s.activities||[]).map(a=>a.name);
  Object.entries(PATH_SKILL_NAMES).forEach(([cid,set])=>{
    if(names.some(n=>set.has(n))) paths.add(cid);
  });
  (s.activities||[]).forEach(a=>{ if(a.category && FUND_OWNER[a.category]) paths.add(FUND_OWNER[a.category]); });
  (s.classIds||[]).forEach(c=>{ if(CLASS_BY_ID[c]) paths.add(c); });   // a daily of your own, tied to a class
  /* Train with no class activity is Warrior's; Restore, Healer's (as the log chart counts them). */
  if(!paths.size && s.typeId==="train") paths.add("warrior");
  if(!paths.size && s.typeId==="restore") paths.add("healer");
  if(s.typeId==="standing") paths.add("warrior");
  if(s.typeId==="sitting") paths.add("sage");
  const lands = Array.isArray(s.awarenessLanding) ? s.awarenessLanding : [];
  if(lands.includes("chest")||lands.includes("throat")) paths.add("healer");
  return [...paths];
}

/* Credit mastery XP to every qualifying path that has actually reached
   Mastery 1 (chain complete) — mastery doesn't exist before that, so nothing
   accrues pre-7/7; the quest chain's own progress is the only marker until
   then. Once established, a path earns from its relevant practice FOREVER,
   active or not — only the bonuses it grants require being active. */
function awardMasteryXP(classState, qualifyingPaths, xpAmount){
  if(!xpAmount || xpAmount<=0 || !qualifyingPaths || qualifyingPaths.length===0) return classState;
  let next = classState;
  qualifyingPaths.forEach(cid=>{
    if(!chainComplete(cid, classState.questProgress)) return;
    const cur = next.mastery?.[cid]?.xp || 0;
    next = {...next, mastery:{...next.mastery, [cid]:{xp:cur+xpAmount}}};
  });
  return next;
}

/* ── MAP TEMPLATES ─────────────────────────────────────────────────────────
   The Cultivate map shows one template at a time. Two are built in: "Classes"
   (the class map; fixed) and "My Path" (the forged story; edited in the Forge).
   The player's own templates live in classState.mapTemplates:
     { id, kind:"classes", name, nodes:[classId…] }   a filtered class map
     { id, kind:"mine",    story:{name,values,practices} }   a values map
   classState.mapTemplateId names the custom one in use (null = a built-in). */
const tplId = () => "tp"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const tplName = t => t.kind==="mine" ? (t.story?.name||"Untitled") : (t.name||"Untitled");
function duplicateTemplate(cs, src){
  /* practices get fresh ids so the copy's history starts clean and never collides */
  const t = src.kind==="mine"
    ? { id:tplId(), kind:"mine", story:{ ...freshStory(), name:`${src.story.name} copy`, values:[...(src.story.values||[])],
        practices:(src.story.practices||[]).map((p,i)=>({ ...p, id:tplId()+i })) } }
    : { id:tplId(), kind:"classes", name:`${src.name} copy`, nodes:[...(src.nodes||CLASSES.map(c=>c.id))] };
  return { cs:{ ...cs, mapTemplates:[...(cs.mapTemplates||[]), t] }, id:t.id };
}
const patchTemplate = (cs, id, fn) => ({ ...cs, mapTemplates:(cs.mapTemplates||[]).map(t=>t.id===id?fn(t):t) });

/* ── DAILIES ───────────────────────────────────────────────────────────────
   A daily is one line on the Today list. Kinds:
   - "class"    an XP goal: any practice that counts for its tie (a class;
                Presence, My Path or no tie = any practice). Target in XP.
   - "practice" one named practice (d.match; d.unit = its unit: minutes, reps,
                km…). Target in that unit, or in XP when d.measure==="xp".
                Real sessions fill it; ✓ or the stepper saves an untimed record
                at base XP (see quickLog in App).
   - "amount"   the player's own minutes or count with no practice behind it
                (d.unit "minutes" | "reps"). Logged by hand; no XP.
   - "check"    the player's own words, done or not. No XP.
   - "vow"      a Do not, kept or not. No XP.
   Tie: d.cid = a class id | "presence" | "mine" (My Path; d.value = one of its
   values, optional) | null. Day rolls over at local midnight; nothing here
   penalises a missed day. XP stays a measure of actual practice. */
const DAILY_DEFAULT_XP = 30;
/* Base XP for an untimed log: 1 XP per 10 s for minutes; counted units at a
   rate that reads as real effort (1 rep = 1 XP, about 10 s of a real set with
   rest; a km run ≈ 6 min). Also what counts earn inside a timed session. */
const LOG_XP_PER_UNIT = { times:10, reps:1, movements:1, rounds:3, km:36, sits:6, plants:18, preparations:30, actions:18 };
const logXP = (unit, n) => unit==="minutes" ? Math.floor((n||0)*6) : Math.round((n||0)*(LOG_XP_PER_UNIT[unit]??1));
const DAILY_UNIT_SHORT = { minutes:"min" };
const practiceUnit = d => DAILY_UNIT_SHORT[d.unit]||d.unit||"reps";          // the practice's own unit (min, reps, km…)
const dailyUnit = d => (d.kind==="class" || (d.kind==="practice" && d.measure==="xp")) ? "XP" : (d.kind==="practice"||d.kind==="amount") ? practiceUnit(d) : "";
/* How much of a practice's own unit makes up `xp` (for ✓ on an XP-measured practice daily). */
const unitsForXP = (unit, xp) => unit==="minutes" ? Math.max(1,Math.ceil(xp/6)) : Math.max(1,Math.ceil(xp/(LOG_XP_PER_UNIT[unit]??1)));
/* Everyone's first dailies: the three anchors, off the cushion, one daily
   each. They are the last step of Act I chapter 2 ("Into the Day"): marking it
   once adds them to the Daily list. Players already past chapter 2 get them
   added once. Each ✓ is one return; repeat as often as you like and the row
   brightens. */
const ANCHOR_DAILY_AFTER_CHAPTER = 2;
const ANCHOR_DAILIES = [
  { key:"align",  label:"Align",   sub:"Crown to ground, anywhere" },
  { key:"relax",  label:"Relax",   sub:"Surrender your tension to the ground" },
  { key:"breath", label:"Breathe", sub:"Let it move on its own" },
];
const makeAnchorDaily = (a, id) => ({ id:id||newDailyId()+a.key[0], cid:"presence", kind:"amount", unit:"times", target:1,
  anchor:true, anchorKey:a.key, label:a.label, sub:a.sub });
const makeAnchorDailies = () => ANCHOR_DAILIES.map(a=>makeAnchorDaily(a));
/* Older saves had one combined anchor daily: split it into three, each
   keeping its counts, in the same place in the list. */
function splitAnchorDaily(cs){
  const ds=cs?.dailies||[];
  const old=ds.find(d=>d.anchor && !d.anchorKey);
  if(!old) return cs;
  const three=ANCHOR_DAILIES.map(a=>makeAnchorDaily(a, old.id+"_"+a.key));
  const i=ds.indexOf(old);
  const amts={...(cs.dailyAmounts||{})};
  if(amts[old.id]){ three.forEach(n=>{ amts[n.id]={...amts[old.id]}; }); delete amts[old.id]; }
  return {...cs, dailies:[...ds.slice(0,i), ...three, ...ds.slice(i+1)], dailyAmounts:amts};
}
/* Chapter 2's last step: the anchors carried into an ordinary moment once. */
const anchorStepDone = cs => !!cs?.anchorReturned
  || (cs?.dailies||[]).some(d=>d.anchor && Object.values(cs?.dailyAmounts?.[d.id]||{}).some(v=>v>0));
/* Chapter 2's "I came back to them": add the three anchor dailies if needed
   and mark one return on each (align, relax, breathe were all done). */
function markAnchorReturn(cs, day=localDateStr()){
  let c = splitAnchorDaily(cs||{});
  if(!(c.dailies||[]).some(x=>x.anchor)) c = {...c, dailies:[...(c.dailies||[]), ...makeAnchorDailies()]};
  (c.dailies||[]).filter(x=>x.anchor).forEach(d=>{ c = setDailyAmount(c, d.id, (c.dailyAmounts?.[d.id]?.[day]||0)+1, day); });
  return {...c, anchorDailyAdded:true, anchorReturned:true};
}
/* XP for a count or minutes of your own (no activity behind it): only once it
   is tied to something. Minutes at 1 XP per 10 s; counts at their unit rate
   (1 per rep, 10 per time) or the daily's own "XP each". */
function ownDailyXP(d, amount){
  if(!dailyTieKeys(d).length || !(amount>0)) return 0;
  if(d.unit==="minutes") return Math.floor(amount*6);
  /* the anchors are moments, not tasks: a few XP each (about half a minute) */
  const each = d.xpEach ?? (d.anchorKey ? 3 : LOG_XP_PER_UNIT[d.unit||"times"] ?? 1);
  return Math.round(amount*each);
}
/* Anchor dailies read their line from ANCHOR_DAILIES, so wording changes reach saved dailies too. */
const dailyTargetText = d => d.anchorKey ? (ANCHOR_DAILIES.find(a=>a.key===d.anchorKey)?.sub || d.sub || "") : d.sub ? d.sub :
  (d.kind==="amount" && d.unit==="times") ? ((d.target||1)>1 ? `${d.target} times` : "") : d.kind==="vow" ? "Do not" : d.kind==="check" ? "" : `${d.target} ${dailyUnit(d)}`;
const fmtDailyAmt = n => { const r=Math.round((n||0)*10)/10; return Number.isInteger(r) ? String(r) : r.toFixed(1); };
const newDailyId = () => "d"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
/* A daily can be tied to several places: d.cid/d.value is the first tie (its
   colour, and for an XP daily which sessions count); d.also holds more tie
   keys ("presence", a class id, "mine", "mine:<value>"). */
const tieKeyOf = d => !d.cid ? "none" : d.cid==="mine" && d.value ? "mine:"+d.value : d.cid;
const dailyTieKeys = d => [tieKeyOf(d), ...(d.also||[])].filter(k=>k && k!=="none");
const tiedTo = (d, key) => dailyTieKeys(d).includes(key);
const tiedToMine = d => dailyTieKeys(d).some(k=>k==="mine" || k.startsWith("mine:"));
/* Add a plain XP daily (about 5 min) for a class, My Path ("mine") or Presence,
   unless one already exists. Used by the offers at the Forge and at a trial's end. */
function withStarterDaily(cs, cid){
  const ds = cs?.dailies||[];
  if(ds.some(d=>tiedTo(d,cid) && d.kind==="class")) return cs;
  const label = cid==="mine" ? "Any practice XP" : cid==="presence" ? "Presence XP" : `${CLASS_BY_ID[cid]?.name||cid} XP`;
  return {...cs, dailies:[...ds, {id:newDailyId(), cid, kind:"class", label, target:DAILY_DEFAULT_XP}]};
}
/* A quiet offer card: one daily, keep it or not. */
function DailyOffer({ text, accent, added=false, onAdd }){
  return (
    <div style={{display:"flex",alignItems:"center",gap:"12px",padding:"12px 14px",margin:"6px 0 14px",border:`0.5px solid ${C.bord}`,borderRadius:"8px",textAlign:"left"}}>
      <div style={{flex:1,minWidth:0}}>
        <div style={{...dsp("8px",accent||C.gold,400,"0.18em"),marginBottom:"4px"}}>A DAILY</div>
        <div style={{...body("13px",C.muted),lineHeight:1.5}}>{text}</div>
      </div>
      {added
        ? <span style={{...body("12px",accent||C.gold),flexShrink:0}}>Added ✓</span>
        : <button onClick={onAdd} style={{flexShrink:0,padding:"8px 12px",background:"none",border:`0.5px solid ${accent||C.gold}`,borderRadius:"6px",cursor:"pointer",...dsp("9px",accent||C.gold,400,"0.14em")}}>ADD</button>}
    </div>
  );
}
const sessionDay = s => s.day || s.date;
/* Flip today's mark on a Do not or a check daily. */
function toggleVowCheck(cs, id, day=localDateStr()){
  const cur=cs.dailyChecks?.[id]||[];
  return {...cs, dailyChecks:{...(cs.dailyChecks||{}), [id]: cur.includes(day)?cur.filter(x=>x!==day):[...cur,day]}};
}
/* Set a day's hand-logged amount on an "amount" or "check" daily. History is
   kept (Week / Month / All time read it); a zero day is dropped. */
function setDailyAmount(cs, id, n, day=localDateStr()){
  const cur={...(cs.dailyAmounts?.[id]||{})};
  if(n>0) cur[day]=n; else delete cur[day];
  return {...cs, dailyAmounts:{...(cs.dailyAmounts||{}), [id]:cur}};
}
/* Distinct days a class's Do nots were kept. */
function vowDaysOf(classState, cid){
  const days=new Set();
  (classState?.dailies||[]).filter(d=>d.kind==="vow" && tiedTo(d,cid)).forEach(d=>(classState.dailyChecks?.[d.id]||[]).forEach(x=>days.add(x)));
  return [...days];
}
/* Today's progress, in the daily's own unit (XP, minutes, reps…; 0/1 for check and Do not). */
function dailyProgress(d, sessions, cs, day=localDateStr()){
  if(d.kind==="vow") return (cs?.dailyChecks?.[d.id]||[]).includes(day) ? (d.target||1) : 0;
  /* checks count: each ✓ is one more (×N); older saves kept a once-a-day mark */
  if(d.kind==="check") return Math.max(cs?.dailyAmounts?.[d.id]?.[day] || 0, (cs?.dailyChecks?.[d.id]||[]).includes(day) ? 1 : 0);
  if(d.kind==="amount") return cs?.dailyAmounts?.[d.id]?.[day] || 0;
  let sum=0;
  (sessions||[]).forEach(s=>{
    if(sessionDay(s)!==day) return;
    if(d.kind==="class"){
      if(!d.cid || d.cid==="presence" || d.cid==="mine" || masteryPathsForSession(s).includes(d.cid)) sum += s.xp||0;
    } else {
      const a=(s.activities||[]).find(x=>x.name===d.match);
      if(!a) return;
      let v=s.loggedCounts?.[a.id];
      if(d.measure==="xp"){ sum += (d.unit==="minutes" || (s.activities||[]).length===1) ? (s.xp||0) : logXP(d.unit||"reps", v||0); return; }
      if(v==null && d.unit==="minutes") v=(s.elapsed||0)/60;
      sum += v||0;
    }
  });
  return sum;
}
const dailyFrac = (d, sessions, cs, day) => Math.min(1, dailyProgress(d,sessions,cs,day)/(d.target||1));
/* 0..1 fill for a set of dailies: the mean of each one's completion, so a
   check, 20 reps and 30 XP weigh the same. null when there are none. */
function dailySetFill(ds, classState, sessions, day=localDateStr()){
  if(!ds.length) return null;
  return ds.reduce((t,d)=>t+dailyFrac(d,sessions,classState,day),0)/ds.length;
}
function classDailyFill(cid, classState, sessions, day=localDateStr()){
  return dailySetFill((classState?.dailies||[]).filter(d=>tiedTo(d,cid)), classState, sessions, day);
}
/* Nov 2026: practice dailies record their practice's unit and keep their XP
   target (measure "xp"); Do nots become a 0/1 mark. Needs the activity list to
   know each practice's unit, so it only runs when one is passed. */
function migrateDailies(cs, activities){
  if(!cs || cs.dailiesV2 || !Array.isArray(activities)) return cs;
  const ds=(cs.dailies||[]).map(d=>{
    if(d.kind==="vow") return {...d, target:1};
    if(d.kind!=="practice" || d.unit) return d;
    const a=activities.find(x=>x.name===d.match);
    return {...d, unit: a ? (a.unit||"reps") : "minutes", measure:"xp", target: d.target||DAILY_DEFAULT_XP};
  });
  return {...cs, dailies:ds, dailiesV2:true};
}


/* ── XP / LEVEL MATH ───────────────────────────────────────────────────────
   totalXPForLevel(L) = 0.36·L³
   Verified: L10 = 360 XP (1 h), L100 = 360,000 XP (1000 h)
   1 XP = 10 s of practice; sessions < 10 s are discarded. */
const LEVEL_A = 0.36;
const totalXPForLevel = L => Math.round(LEVEL_A * Math.max(0,L) ** 3);
const levelFromTotalXP = xp => Math.max(1, Math.floor((Math.max(0,xp) / LEVEL_A) ** (1/3) + 1e-9));
const xpForNextLevel   = L => totalXPForLevel(L+1) - totalXPForLevel(L);
/* Presence alone starts at level 0: 1 XP is level 1, and from level 2 up it follows the same curve. */
const presenceLevelFromXP = xp => (xp||0)<1 ? 0 : levelFromTotalXP(xp);
const presenceXPForLevel  = L => L<=0 ? 0 : L===1 ? 1 : totalXPForLevel(L);
const presenceNextXP      = L => presenceXPForLevel(L+1) - presenceXPForLevel(L);

const STAT_COLORS = { str:"#a87878", vit:"#a88868", wil:"#a09870", hrt:"#7a9a7a", voi:"#7888a8", wis:"#8880a4", ali:"#a898b8" };


/* Invert STAT_MAP → which session types contribute to each stat */
const _TYPE_LABELS = {sitting:"Sit",standing:"Stand",walking:"Walk"};
const STAT_SOURCES = {};
Object.entries(STAT_MAP).forEach(([type,stats])=>{
  const lbl = _TYPE_LABELS[type]||(type.charAt(0).toUpperCase()+type.slice(1));
  Object.keys(stats).forEach(k=>{
    if(!STAT_SOURCES[k]) STAT_SOURCES[k]=[];
    STAT_SOURCES[k].push(lbl);
  });
});
// Journal contributes to HRT, VOI, WIS
["hrt","voi","wis"].forEach(k=>{ if(!STAT_SOURCES[k]) STAT_SOURCES[k]=[]; STAT_SOURCES[k].push("Journal"); });

/* ── STAT MIGRATION ─────────────────────────────────────────────────────────
   Handles two schema changes at once:
   a) Rename: per→wis (Clarity), wis→ali (Alignment)
   b) Stat values: raw 0-100 → XP storage (multiply by totalXPForLevel)
   Detected via _statsFmt:"xp" flag. */
function migrateCh(ch){
  if(!ch) return null;
  if(ch._statsFmt==="xp") return ch; // already current
  const old = ch.stats||{};
  const stats = {};
  // Rename and convert to XP in one pass
  Object.entries(old).forEach(([k,v])=>{
    const newK = k==="per"?"wis" : k==="wis"?"ali" : k;
    // If value looks like a raw level (0-100), convert to XP; else keep (already XP)
    stats[newK] = v<=100 ? totalXPForLevel(Math.round(v)) : v;
  });
  if(!stats.wis) stats.wis=0;
  if(!stats.ali) stats.ali=0;
  const totalXP = ch.totalXP ?? (totalXPForLevel(ch.level||1)+(ch.xp||0));
  return {...ch, stats, totalXP, _statsFmt:"xp"};
}

const AWARENESS_STAT={root:"str",belly:"vit",solar_plexus:"wil",chest:"hrt",throat:"voi",head:"wis",top:"ali"};
/* Share of every OTHER stat's gain redirected into the selected awareness
   center(s): 50% for one, 60% for two, 70% for three... capped at 100%. */
function awarenessRedirectFraction(n){ return n<=0 ? 0 : Math.min(1, 0.4 + 0.1*n); }
/* Redirects that share of every OTHER stat's gain into whichever awareness center(s)
   were selected. Pure and shared — called from BOTH the live review screen
   (so the displayed stat badges are honest about what's about to be saved)
   AND the actual save path in handleDone, so the two can never diverge. */
function applyAwarenessSiphon(sg, awarenessLanding){
  const lands = Array.isArray(awarenessLanding) ? awarenessLanding : (awarenessLanding ? [awarenessLanding] : []);
  if(lands.length===0) return sg;
  const selStats=[...new Set(lands.map(r=>AWARENESS_STAT[r]).filter(Boolean))];
  if(selStats.length===0) return sg;
  const out = {...sg};
  const frac = awarenessRedirectFraction(selStats.length);
  const siphon=Object.keys(out).filter(k=>!selStats.includes(k)).reduce((sum,k)=>{
    const amt=Math.round(out[k]*frac); out[k]-=amt; return sum+amt;
  },0);
  const perStat=Math.round(siphon/selStats.length);
  selStats.forEach(sk=>{ out[sk]=(out[sk]||0)+perStat; });
  return out;
}

function rewards(typeId, sessionXP, activeActivities=[]){
  activeActivities = (activeActivities||[]).filter(a=>a && a.stat);
  const baseStats = STAT_MAP[typeId]||STAT_MAP.sitting;
  const baseCount = Math.max(Object.keys(baseStats).length, 1);
  const denom = baseCount + activeActivities.length;
  const sg={};
  Object.entries(baseStats).forEach(([k,v])=>{
    sg[k]=(sg[k]||0)+Math.max(1,Math.round(sessionXP*v*baseCount/denom));
  });
  activeActivities.forEach(act=>{
    sg[act.stat]=(sg[act.stat]||0)+Math.max(1,Math.round(sessionXP*baseCount/denom));
  });
  return { sg };
}
function playBell(){
  try{
    const ctx=new(window.AudioContext||window.webkitAudioContext)();
    [[528,.4],[1056,.2],[1584,.1]].forEach(([f,v])=>{
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.connect(g);g.connect(ctx.destination);
      o.frequency.setValueAtTime(f,ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(f*.94,ctx.currentTime+2.5);
      g.gain.setValueAtTime(v,ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+3.5);
      o.start(ctx.currentTime);o.stop(ctx.currentTime+3.5);
    });
  }catch(e){}
}

/* ───────────────────────── SVG ATMOSPHERE ────────────────────────────────── */

/* ── MORNING SCENE — onboarding background, 5 parallax ridgelines + sky ── */
const MSKY = [
  { t:"#080e1a", u:"#0a1224", l:"#0c1030", h:"#0e1038", sa:0    }, // night
  { t:"#1e2c3a", u:"#283848", l:"#344058", h:"#706898", sa:0.55 }, // first stirring
  { t:"#1a1428", u:"#2a1a38", l:"#501830", h:"#c03050", sa:0.78 }, // pre-dawn
  { t:"#140a06", u:"#281208", l:"#5a1806", h:"#ff6020", sa:1.0  }, // sunrise
  { t:"#6a5020", u:"#9a7828", l:"#caa040", h:"#ffe060", sa:1.0  }, // golden day
];
const MTN_NIGHT = ["#1e2840","#18202e","#141c28","#101620","#0c1018"];
const MTN_DAY   = ["#2c3826","#243020","#1c2818","#162014","#121b10"];
const MTN_OPA   = [0.55, 0.70, 0.82, 0.92, 1.0];
const MTN_PATHS = [
  "M-800,305 L-720,280 L-640,296 L-520,264 L-420,282 L-320,256 L-200,274 L-100,294 L0,305 L80,280 L160,296 L280,264 L380,282 L480,256 L600,274 L700,294 L800,305 L880,280 L960,296 L1080,264 L1180,282 L1280,256 L1400,274 L1500,294 L1600,305 L1600,700 L-800,700Z",
  "M-800,358 L-700,330 L-580,348 L-460,314 L-340,334 L-220,308 L-100,326 L0,358 L100,330 L220,348 L340,314 L460,334 L580,308 L700,326 L800,358 L900,330 L1020,348 L1140,314 L1260,334 L1380,308 L1500,326 L1600,358 L1600,700 L-800,700Z",
  "M-800,402 L-680,374 L-560,392 L-420,362 L-295,382 L-165,356 L-40,376 L80,360 L200,380 L320,356 L440,376 L560,360 L680,380 L800,402 L880,374 L1000,392 L1140,362 L1265,382 L1395,356 L1520,376 L1600,402 L1600,700 L-800,700Z",
  "M-800,444 L-670,420 L-540,438 L-400,414 L-270,432 L-140,408 L-10,428 L120,412 L250,430 L380,408 L510,428 L640,408 L770,428 L800,444 L930,420 L1060,438 L1200,414 L1330,432 L1460,408 L1590,428 L1600,444 L1600,700 L-800,700Z",
  "M-800,476 L-660,456 L-520,474 L-380,452 L-240,470 L-100,448 L40,468 L180,448 L320,468 L460,448 L600,468 L740,448 L800,476 L940,456 L1080,474 L1220,452 L1360,470 L1500,448 L1600,476 L1600,700 L-800,700Z",
];
function lerpHex(a,b,t){
  const p=h=>{const n=parseInt(h.slice(1),16);return[(n>>16)&255,(n>>8)&255,n&255];};
  const [ar,ag,ab]=p(a),[br,bg,bb]=p(b);
  return '#'+[ar+(br-ar)*t,ag+(bg-ag)*t,ab+(bb-ab)*t].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
}
function MorningScene({ sceneIdx=0, paraPage=0, progOverride=null }){
  const prog    = progOverride!=null ? progOverride : Math.min(sceneIdx + paraPage*0.5, 3.5);
  const skyProg = (prog / 3.5) * (MSKY.length - 1);
  const i0  = Math.min(Math.floor(skyProg), MSKY.length-1);
  const i1  = Math.min(i0+1, MSKY.length-1);
  const lt  = skyProg - Math.floor(skyProg);
  const sky = Object.fromEntries(["t","u","l","h"].map(k=>[k,lerpHex(MSKY[i0][k],MSKY[i1][k],lt)]));
  const sunA= MSKY[i0].sa + (MSKY[i1].sa - MSKY[i0].sa)*lt;
  const mtnT = Math.min(prog / 2.5, 1);
  const mtnFill = MTN_NIGHT.map((n,i) => lerpHex(n, MTN_DAY[i], mtnT));
  const PAN_DUR = [22, 15, 10, 7, 4.5];
  const PAN_DEL = [-4, -7, -2, -9, -1];
  return (
    <svg width="100%" height="100%" viewBox="0 0 390 700" preserveAspectRatio="xMidYMid slice" style={{position:"absolute",inset:0,display:"block"}}>
      <defs>
        <linearGradient id="msky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor={sky.t}/>
          <stop offset="28%"  stopColor={sky.u}/>
          <stop offset="58%"  stopColor={sky.l}/>
          <stop offset="78%"  stopColor={sky.h}/>
          <stop offset="100%" stopColor={sky.h}/>
        </linearGradient>
        <radialGradient id="mglw" cx="50%" cy="60%" r="55%">
          <stop offset="0%"   stopColor="#f06020" stopOpacity={sunA*0.85}/>
          <stop offset="40%"  stopColor="#b02818" stopOpacity={sunA*0.5}/>
          <stop offset="100%" stopColor="#b02818" stopOpacity="0"/>
        </radialGradient>
        <radialGradient id="msun" cx="50%" cy="62%" r="20%">
          <stop offset="0%"   stopColor="#ffe8a0" stopOpacity={Math.min(sunA*1.4,1)}/>
          <stop offset="60%"  stopColor="#ffc060" stopOpacity={sunA*0.6}/>
          <stop offset="100%" stopColor="#ffc060" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <rect width="390" height="700" fill="url(#msky)"/>
      <rect width="390" height="700" fill="url(#mglw)"/>
      <rect width="390" height="700" fill="url(#msun)"/>
      {[[42,80],[130,55],[210,40],[300,70],[350,45],[80,110],[260,95],[175,120],[320,100],[155,65],[290,130]].map(([x,y],i)=>(
        <circle key={i} cx={x} cy={y} r="0.9" fill="white" opacity={Math.max(0,(1-sunA*2)*0.8)}/>
      ))}
      {MTN_PATHS.map((d,i)=>(
        <g key={i}>
          <animateTransform attributeName="transform" type="translate"
            from="0,0" to="-800,0"
            dur={PAN_DUR[i]+"s"} begin={PAN_DEL[i]+"s"} repeatCount="indefinite"/>
          <path d={d} fill={mtnFill[i]} opacity={MTN_OPA[i]}/>
        </g>
      ))}
    </svg>
  );
}

function SplashLogo({ size=200, onLoad }){
  const [failed,setFailed] = useState(false);
  if(failed) return <Emblem size={Math.round(size*0.52)}/>;
  return <img src="/ascend-logo.webp" alt="Ascend: Infinite Potential"
    onError={()=>setFailed(true)}
    onLoad={onLoad}
    style={{width:size+"px",height:size+"px",objectFit:"contain"}}/>;
}

function RidgelineScene({ h=190 }){
  return (
    <svg width="100%" height={h} viewBox="0 0 400 190" preserveAspectRatio="xMidYMid slice" style={{display:"block"}}>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3a4630"/>
          <stop offset="38%" stopColor="#5a6440"/>
          <stop offset="62%" stopColor="#caa85c"/>
          <stop offset="100%" stopColor="#e6c878"/>
        </linearGradient>
        <radialGradient id="sun" cx="50%" cy="74%" r="34%">
          <stop offset="0%" stopColor="#fff3d0" stopOpacity="0.95"/>
          <stop offset="55%" stopColor="#f0d28a" stopOpacity="0.45"/>
          <stop offset="100%" stopColor="#f0d28a" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <rect width="400" height="190" fill="url(#sky)"/>
      <ellipse cx="200" cy="140" rx="150" ry="120" fill="url(#sun)"/>
      <path d="M0,128 L70,96 L140,120 L210,82 L290,116 L360,90 L400,112 L400,190 L0,190 Z" fill="#2c3826" opacity="0.6"/>
      <path d="M0,150 L60,128 L130,148 L200,120 L270,150 L340,128 L400,150 L400,190 L0,190 Z" fill="#1f2a1c" opacity="0.85"/>
      <path d="M0,190 L120,150 L200,138 L280,152 L400,190 Z" fill="#121b10"/>
    </svg>
  );
}

function TreeScene({ size=150 }){
  return (
    <svg width={size} height={size} viewBox="0 0 150 150">
      <defs>
        <radialGradient id="tglow" cx="50%" cy="46%" r="50%">
          <stop offset="0%" stopColor="rgba(163,192,137,0.4)"/>
          <stop offset="70%" stopColor="rgba(120,160,96,0.08)"/>
          <stop offset="100%" stopColor="rgba(120,160,96,0)"/>
        </radialGradient>
      </defs>
      <circle cx="75" cy="70" r="68" fill="url(#tglow)"/>
      <circle cx="75" cy="75" r="62" fill="none" stroke={C.goldDim} strokeWidth="0.75"/>
      <circle cx="75" cy="56" r="34" fill="none" stroke={C.sage} strokeWidth="0.8" opacity="0.5"/>
      <g stroke={C.goldB} strokeWidth="1.4" fill="none" strokeLinecap="round" opacity="0.85">
        <path d="M75,118 L75,66"/>
        <path d="M75,82 C68,74 60,70 54,60"/>
        <path d="M75,82 C82,74 90,70 96,60"/>
        <path d="M75,72 C70,64 66,60 62,50"/>
        <path d="M75,72 C80,64 84,60 88,50"/>
        <path d="M75,66 C73,58 73,52 74,42"/>
      </g>
      <g stroke={C.gold} strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.6">
        <path d="M75,118 C68,124 60,126 52,132"/>
        <path d="M75,118 C82,124 90,126 98,132"/>
        <path d="M75,118 L75,134"/>
      </g>
    </svg>
  );
}

function Emblem({ size=92 }){
  return (
    <svg width={size} height={size} viewBox="0 0 92 92">
      <defs>
        <linearGradient id="esky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4a5638"/><stop offset="100%" stopColor="#c9a85c"/>
        </linearGradient>
        <clipPath id="ering"><circle cx="46" cy="46" r="40"/></clipPath>
      </defs>
      <circle cx="46" cy="46" r="44" fill="none" stroke={C.gold} strokeWidth="1.4"/>
      <circle cx="46" cy="46" r="40" fill="none" stroke={C.goldDim} strokeWidth="0.75"/>
      <g clipPath="url(#ering)">
        <rect x="6" y="6" width="80" height="80" fill="url(#esky)" opacity="0.45"/>
        <path d="M6,72 L30,50 L46,58 L62,44 L86,66 L86,86 L6,86 Z" fill="#1b2516"/>
        <path d="M6,86 L36,62 L46,56 L56,62 L86,86 Z" fill="#0f160c"/>
        <circle cx="46" cy="52" r="2" fill="#0b110a"/>
        <path d="M46,54 C44,57 44,62 45,66 L47,66 C48,62 48,57 46,54Z" fill="#0b110a"/>
      </g>
    </svg>
  );
}

/* Anvil — the Forge's mark. Organic line-icon; optional ember spark above. */
function AnvilIcon({ size=16, color=C.muted, spark=false, sw=1.3 }){
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{display:"block"}}>
      {/* horn + face */}
      <path d="M3.5 8.5 C3.5 8.5 5 7.5 8 7.5 L20.5 7.5 C20.5 9.5 18.5 11.5 15.5 11.5 L14 11.5 L14 14 L16.5 16.5 L7.5 16.5 L10 14 L10 11.5 L8 11.5 C5.5 11.5 3.5 10.5 3.5 8.5 Z"
        stroke={color} strokeWidth={sw} strokeLinejoin="round"/>
      {/* base */}
      <path d="M6.5 19.5 L17.5 19.5" stroke={color} strokeWidth={sw} strokeLinecap="round"/>
      {spark && <circle cx="17" cy="4" r="1.3" fill={color}/>}
    </svg>
  );
}

function PresenceMark({ size=18, color=C.sageB, sw=1.3 }){
  // Simple mountain peak — echoes the climb, scales cleanly at any size
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none">
      <path d="M2,15 L9,4 L16,15" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function TypeIcon({ id, color=C.sage, size=20 }){
  const p = {fill:"none",stroke:color,strokeWidth:1.3,strokeLinecap:"round",strokeLinejoin:"round"};
  const ic = {
    sitting:  <g {...p}><circle cx="10" cy="5" r="2"/><path d="M10 7 L10 12 M10 12 L6 16 M10 12 L14 16 M5 11 L15 11"/></g>,
    standing: <g {...p}><circle cx="10" cy="4.5" r="2"/><path d="M10 6.5 L10 14 M10 14 L7 18 M10 14 L13 18 M6 9 L14 9"/></g>,
    walking:  <g {...p}><circle cx="11" cy="4.5" r="2"/><path d="M11 6.5 L9 11 L6 16 M9 11 L13 13 L13 17 M9 8 L13 9"/></g>,
    movement: <g {...p}><circle cx="10" cy="4.5" r="2"/><path d="M10 6.5 L10 11 M5 8 L10 9 L15 7 M10 11 L7 17 M10 11 L14 16"/></g>,
    training: <g {...p}><path d="M4 10 L16 10 M4 7 L4 13 M16 7 L16 13 M6 8 L6 12 M14 8 L14 12"/></g>,
    creating: <g {...p}><path d="M5 15 L11 9 M13 7 L15 5 L12 4 L4 12 L4 15 L7 15 L13 9"/><path d="M11 9 L13 11"/></g>,
    serving:  <g {...p}><path d="M10 4 C7 7 7 11 10 13 C13 11 13 7 10 4 Z M10 13 L10 16"/></g>,
    custom:   <g {...p}><path d="M10 5 L10 15 M5 10 L15 10"/></g>,
  };
  return <svg width={size} height={size} viewBox="0 0 20 20">{ic[id]||ic.custom}</svg>;
}

function TrackerIcon({ id, color=C.sage, size=18 }){
  const p={fill:"none",stroke:color,strokeWidth:1.3,strokeLinecap:"round",strokeLinejoin:"round"};
  const ic={
    Breaths:<g {...p}><path d="M9 14 C5 14 4 10 6 8 C7 7 9 8 9 10 C9 8 11 7 12 8 C14 10 13 14 9 14Z"/></g>,
    Steps:<g {...p}><path d="M6 13 C6 11 7 10 8 9 L9 5 L11 5 L11 9 C12 10 12 12 11 13Z M11 14 L13 14 L13 12"/></g>,
    Reps:<g {...p}><path d="M4 9 L4 11 M14 9 L14 11 M5 10 L13 10 M6 8 L6 12 M12 8 L12 12"/></g>,
    Custom:<g {...p}><path d="M9 5 L9 13 M5 9 L13 9"/></g>,
  };
  return <svg width={size} height={size} viewBox="0 0 18 18">{ic[id]||ic.Custom}</svg>;
}

function Radar({ stats, size=210, circular=false, showLabels=true, totalXP=0 }){
  const cx=size/2, cy=size/2, r=size*.32, n=STATS.length;
  const ang=STATS.map((_,i)=>Math.PI*2*i/n-Math.PI/2);
  const pt=(ai,ratio)=>[cx+Math.cos(ang[ai])*r*ratio, cy+Math.sin(ang[ai])*r*ratio];
  const ring=ratio=>STATS.map((_,i)=>pt(i,ratio).join(",")).join(" ");
  /* Visibility zoom: vizFactor 10→1 over character levels 1→100 (linear).
     Multiplies each stat's radar position so low stats show up early.
     L1 stat = small dot (~10% radius), L2 = 20%, L5 = 50%.
     At charLevel 100, vizFactor=1 so stats show their true ratio. */
  /* Power-curve visibility: exponent 0.5→1 over levels 1→100.
     Never caps before stat=100. At L1: stat1=10%(dot), stat2=14%(visible).
     At L100: stat80=80% exactly. */
  const charLevel = levelFromTotalXP(totalXP);
  const vizPow = 1 + 2*(100-charLevel)/99; // 3 at L1, 1 at L100
  const scale = 0.6 + 0.4*(charLevel-1)/99; // 0.6 at L1, 1.0 at L100
  const statRatio = k => {
    const lvl = levelFromTotalXP(stats[k]||0);
    const raw = Math.pow(clamp(lvl/100, 0.001, 1), 1/vizPow) * scale;
    return Math.min(1, lvl <= 1 ? raw * 0.3 : raw); // stat L1 = tiny dot; L2+ on normal curve
  };
  const shape=STATS.map(({k},i)=>pt(i,statRatio(k)).join(",")).join(" ");
  const pts=STATS.map(({k},i)=>pt(i,statRatio(k)));
  const uid=`rfill${size}`; // unique gradient id per size to avoid conflicts
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} overflow="visible" style={{overflow:"visible"}}>
      <defs>
        <radialGradient id={uid} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={`rgba(${C.sageRGB},0.32)`}/>
          <stop offset="100%" stopColor={`rgba(${C.goldRGB},0.06)`}/>
        </radialGradient>
      </defs>
      {ang.map((a,i)=><line key={i} x1={cx} y1={cy} x2={cx+Math.cos(a)*r} y2={cy+Math.sin(a)*r} stroke={C.bord} strokeWidth="0.6"/>)}
      {circular
        ? [.25,.5,.75,1].map((rt,i)=><circle key={i} cx={cx} cy={cy} r={r*rt} fill="none" stroke={i===3?C.goldDim:`rgba(${C.sageRGB},${C.light?0.3:0.12})`} strokeWidth={i===3?0.8:0.5}/>)
        : [.25,.5,.75,1].map((rt,i)=><polygon key={i} points={ring(rt)} fill="none" stroke={i===3?C.goldDim:`rgba(${C.sageRGB},${C.light?0.3:0.12})`} strokeWidth={i===3?0.8:0.5}/>)
      }
      <polygon points={shape} fill={`url(#${uid})`} stroke={C.sageB} strokeWidth="1.4" strokeLinejoin="round"/>
      {pts.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={size*.022} fill={AC(STAT_COLORS[STATS[i].k])||C.sageB}/>)}
      {showLabels && STATS.map(({s,k},i)=>{const d=r+size*.12;return <text key={i} x={cx+Math.cos(ang[i])*d} y={cy+Math.sin(ang[i])*d} textAnchor="middle" dominantBaseline="middle" fontSize={size*.065} fill={AC(STAT_COLORS[k])||`rgba(${C.sageRGB},0.75)`} fontFamily="Cinzel,serif" letterSpacing="0.3">{s}</text>;})}
    </svg>
  );
}

const ANCHOR_D = "m 125.19742,201.79646 c -0.89743,-0.93671 -0.92009,-1.98326 -0.0615,-2.84182 0.91045,-0.91044 2.29902,-0.88862 3.03553,0.0477 1.70595,2.16876 -1.07235,4.779 -2.974,2.79411 z m -9.07233,-9.9074 c -0.28386,-0.32742 -0.73979,-0.8632 -1.01317,-1.19062 l -0.49706,-0.59531 h 11.81497 c 7.09643,0 11.81497,0.0981 11.81497,0.24574 0,0.13516 -0.40102,0.67094 -0.89114,1.19063 l -0.89114,0.94488 h -9.91066 -9.91066 z m -8.28515,-9.43078 c -0.44879,-0.56664 -0.81598,-1.10243 -0.81598,-1.19062 0,-0.0882 8.81063,-0.16037 19.57917,-0.16037 10.76854,0 19.57594,0.0893 19.57201,0.19844 -0.004,0.10914 -0.42226,0.64492 -0.92961,1.19063 l -0.92244,0.99218 h -17.83358 -17.83358 z m -7.846182,-8.77852 c -1.382424,-1.41573 -3.590804,-1.31322 26.689412,-1.23881 l 27.41784,0.0674 -1.02152,1.10628 -1.02152,1.10628 -25.5295,-0.006 -25.52951,-0.006 z m 28.703422,-8.81838 c -0.0603,-0.0579 -1.92523,-0.14689 -4.14425,-0.19787 -4.79088,-0.11005 -4.63016,0.22708 -1.88718,-3.9586 1.18142,-1.80281 2.5065,-3.85179 2.94462,-4.55331 0.43812,-0.70151 0.88634,-1.17776 0.99604,-1.05833 0.48517,0.52823 6.34648,9.32588 6.34438,9.52274 -0.002,0.21644 -4.04088,0.44941 -4.25361,0.24537 z";
const ASCEND_D = "m 102.78866,173.74242 c -0.59111,-0.75147 -0.53268,-1.45051 0.19003,-2.27353 0.57789,-0.6581 1.79176,-0.59194 2.29394,0.12502 1.33733,1.90931 -1.04873,3.97313 -2.48397,2.14851 z m -7.092172,-7.75397 c -0.327422,-0.41515 -0.595313,-0.82528 -0.595313,-0.9114 0,-0.0861 4.054185,-0.15659 9.009295,-0.15659 h 9.0093 l -0.70632,0.92604 -0.70633,0.92604 -7.70766,-0.0146 -7.70766,-0.0146 z m -5.851817,-6.652 c -0.344463,-0.43572 -0.57461,-0.84391 -0.511437,-0.90708 0.169748,-0.16975 29.314956,-0.16592 29.320976,0.004 0.003,0.0796 -0.2577,0.50029 -0.57892,0.93477 l -0.58405,0.78997 -13.51013,-0.0146 -13.510143,-0.0146 z m -5.922141,-6.70499 c -0.400182,-0.50154 -0.727604,-0.9707 -0.727604,-1.04257 0,-0.0719 9.346406,-0.13542 20.769794,-0.14122 11.42338,-0.006 20.76979,0.0546 20.76979,0.1342 0,0.0796 -0.31179,0.5535 -0.69286,1.05311 l -0.69286,0.90839 -19.34933,-1e-5 -19.349326,0 z m 2.447396,-4.79356 c 0,-0.2039 6.908348,-10.1668 14.298454,-20.62057 0.30862,-0.43656 1.16517,-1.67137 1.90344,-2.74401 l 1.3423,-1.95026 0.48346,0.62734 c 0.26591,0.34504 1.14204,1.57985 1.94697,2.74401 1.91178,2.76502 3.80864,5.47464 6.08982,8.6992 1.017,1.43758 2.19375,3.10445 2.61499,3.70417 0.42124,0.59971 2.05835,2.90554 3.63802,5.12406 1.57967,2.21853 2.87213,4.15793 2.87213,4.30978 0,0.17645 -0.831,0.24851 -2.30242,0.19966 l -2.30242,-0.0764 -5.24878,-7.40833 c -2.88683,-4.07459 -5.75004,-8.11382 -6.36269,-8.97607 -0.61264,-0.86225 -1.23296,-1.60445 -1.37848,-1.64933 -0.14552,-0.0449 -0.74084,0.61904 -1.32292,1.47539 -0.58208,0.85635 -3.274656,4.69418 -5.983495,8.52851 -2.708839,3.83432 -5.088963,7.23939 -5.289165,7.56681 -0.332842,0.54435 -0.562408,0.59531 -2.681609,0.59531 -1.274683,0 -2.317605,-0.0671 -2.317605,-0.14922 z m 12.699999,-1.73284 c 0,-0.28221 4.007915,-6.62274 4.625345,-7.3173 0.23112,-0.25999 0.87775,0.51712 2.86367,3.4415 1.41084,2.07753 2.56515,3.86576 2.56515,3.97384 0,0.10809 -2.26219,0.19652 -5.02708,0.19652 -3.51604,0 -5.027085,-0.0885 -5.027085,-0.29456 z";
const ANCHOR1_D = "m 106.93366,196.06211 c -5.68445,-0.69903 -12.408411,-2.71369 -17.609225,-5.27613 -16.776897,-8.26598 -28.21456,-23.76003 -30.959779,-41.93974 -0.628459,-4.16186 -0.632731,-12.04319 -0.0087,-16.05409 2.335017,-15.0081 10.547343,-28.3633 22.8653,-37.184435 5.886675,-4.215567 13.128058,-7.341587 20.817615,-8.986721 3.28852,-0.703557 3.75915,-0.735877 10.71563,-0.735877 6.92753,0 7.43723,0.03461 10.64135,0.722634 14.7189,3.160589 26.7497,11.26521 34.9516,23.545349 8.64784,12.94783 11.4422,29.32393 7.59572,44.51398 -2.33809,9.23325 -7.03282,17.58202 -13.89178,24.7041 -8.29074,8.60879 -19.11485,14.27423 -31.1973,16.32899 -2.87949,0.48968 -11.13593,0.70436 -13.92043,0.36194 z m 10.8976,-4.48412 c 17.13625,-1.66729 32.29161,-12.28383 40.27817,-28.2154 5.11674,-10.20685 6.4775,-22.05176 3.84095,-33.43406 -2.02799,-8.75509 -6.45295,-17.27884 -12.10867,-23.32482 -0.89197,-0.95352 -1.53501,-1.84028 -1.42897,-1.97058 0.10604,-0.13029 0.1003,-0.16424 -0.0128,-0.0754 -0.11305,0.0888 -0.64883,-0.2502 -1.19062,-0.75333 -6.81494,-6.328688 -14.87029,-10.580876 -23.60695,-12.461439 -7.71803,-1.661303 -16.53979,-1.388951 -24.738537,0.763749 -2.85816,0.750451 -8.050054,2.91134 -10.897225,4.535474 -9.027578,5.149666 -15.961884,12.636596 -20.569233,22.208466 -3.304733,6.86565 -4.714257,12.51248 -5.076717,20.33833 -0.910082,19.6495 10.187723,38.32673 28.112295,47.31204 8.524469,4.27319 17.866877,6.00437 27.398267,5.077 z m -6.84986,-15.33666 c -0.87108,-0.53113 -1.45881,-1.43905 -1.76934,-2.73328 -0.27573,-1.14914 0.62236,-2.90784 1.76078,-3.44805 3.47032,-1.64677 6.76137,1.58008 4.93172,4.83551 -1.02425,1.82241 -3.17657,2.41078 -4.92316,1.34582 z M 97.559196,160.19845 c -0.540497,-0.81405 -0.933463,-1.52935 -0.873257,-1.58955 0.0602,-0.0602 7.387951,-0.0788 16.283871,-0.0413 l 16.1744,0.0682 -0.98496,1.51782 -0.98496,1.51782 -14.31619,0.004 -14.316183,0.004 z m -9.911415,-11.76256 c -0.493538,-0.72751 -0.812856,-1.40723 -0.709594,-1.51049 0.276944,-0.27694 52.010063,-0.43278 52.010063,-0.15667 0,0.12787 -0.41989,0.85598 -0.93307,1.61802 l -0.93308,1.38553 -24.26849,-0.007 -24.268487,-0.007 z m -9.084176,-11.42975 c -1.611552,-2.12667 -2.044475,-1.94648 5.16532,-2.14986 7.57223,-0.2136 62.894285,-0.20453 63.969385,0.0105 l 0.74094,0.14819 -0.9465,1.42554 -0.94651,1.42553 H 112.88073 79.215221 Z m 26.840255,-10.08966 c 1.04768,-1.94847 7.24623,-12.06453 7.39377,-12.06666 0.17367,-0.003 7.23993,11.53399 7.53382,12.29984 0.1336,0.34817 -0.80632,0.39762 -7.5571,0.39762 h -7.70967 z";
const WORLD_LAND_D = "M37.44 46.67 L37.97 47.22 L34.94 47.39 L37.44 46.67Z M33.72 42.83 L31.75 43.89 L33.11 45.47 L28.56 46.31 L29.53 46.64 L28.33 47.00 L33.83 48.11 L42.08 47.31 L40.11 47.08 L40.19 46.69 L45.14 45.86 L48.08 44.69 L57.53 44.58 L59.42 44.03 L60.72 44.39 L65.14 43.28 L69.14 43.86 L68.86 44.97 L69.42 45.08 L74.44 43.39 L83.28 43.69 L87.53 43.14 L88.19 43.61 L97.56 44.92 L95.44 46.17 L96.39 46.89 L94.39 47.47 L100.00 48.53 L100.00 50.00 L0.00 50.00 L0.25 48.36 L10.25 48.61 L7.33 48.25 L7.53 47.78 L6.44 47.53 L9.33 47.31 L6.86 46.97 L6.00 46.36 L18.36 45.47 L22.06 45.92 L21.19 45.17 L29.19 45.53 L31.28 45.14 L31.19 43.69 L33.72 42.83Z M98.06 36.36 L98.39 36.47 L98.08 37.19 L97.03 37.94 L96.31 37.83 L98.06 36.36Z M98.50 35.06 L99.58 35.47 L98.67 36.58 L97.94 34.58 L98.50 35.06Z M63.92 28.78 L63.08 31.92 L62.22 31.94 L62.33 29.50 L63.67 28.33 L63.92 28.78Z M89.89 28.83 L92.53 32.25 L92.47 33.78 L91.67 35.39 L90.64 35.83 L89.06 35.56 L88.39 34.56 L88.00 34.81 L88.28 34.14 L87.78 34.69 L86.47 33.75 L82.78 34.75 L81.94 34.50 L81.69 31.06 L83.58 30.47 L84.92 28.94 L86.00 29.17 L86.78 28.08 L87.92 28.31 L87.64 29.17 L88.94 29.92 L89.47 28.06 L89.89 28.83Z M87.25 25.33 L87.64 25.94 L88.42 25.47 L90.17 26.08 L91.86 27.94 L90.19 27.11 L89.61 27.58 L88.22 27.33 L88.31 26.50 L86.94 26.14 L86.67 25.78 L87.14 25.61 L86.25 25.25 L87.25 25.33Z M84.78 24.61 L83.39 24.94 L83.58 25.39 L84.25 25.17 L83.75 25.53 L84.22 26.47 L83.61 25.72 L83.17 26.50 L83.33 24.83 L84.78 24.61Z M79.39 26.64 L78.50 26.17 L76.47 23.47 L78.83 24.97 L79.39 26.64Z M82.75 24.50 L83.06 24.75 L82.25 26.11 L80.61 25.81 L80.31 25.14 L80.47 24.44 L82.42 23.08 L83.11 23.50 L82.75 24.50Z M27.86 18.67 L29.39 19.36 L28.39 19.47 L27.28 18.72 L26.39 18.92 L27.86 18.67Z M89.17 14.69 L88.97 15.25 L87.72 15.69 L86.39 15.58 L86.17 16.28 L85.94 15.75 L88.72 14.39 L88.97 13.56 L89.42 13.89 L89.17 14.69Z M34.42 10.92 L35.14 11.33 L35.25 12.03 L33.53 11.78 L34.42 10.92Z M49.17 8.72 L49.14 9.44 L50.39 10.75 L48.56 11.11 L49.19 10.00 L48.31 9.22 L49.17 8.72Z M45.97 6.53 L46.22 6.92 L44.81 7.36 L43.25 6.78 L45.97 6.53Z M1.39 6.50 L2.81 6.67 L1.94 7.14 L0.36 6.64 L0.00 6.94 L0.00 5.83 L1.39 6.50Z M24.86 5.69 L25.72 6.33 L26.25 5.58 L27.06 5.64 L27.42 6.22 L24.11 7.78 L23.69 8.64 L24.36 9.14 L27.14 9.69 L27.81 10.78 L28.17 10.39 L27.83 9.81 L28.75 9.31 L28.19 8.67 L28.31 7.69 L29.50 7.67 L30.67 8.03 L31.22 8.83 L32.06 8.25 L34.53 10.53 L31.56 11.06 L30.25 12.00 L31.92 11.33 L32.08 12.17 L33.39 12.25 L31.83 12.92 L32.11 12.42 L31.36 12.47 L30.36 13.06 L30.56 13.44 L29.03 14.03 L28.92 14.67 L28.81 14.11 L28.97 15.11 L27.42 16.28 L27.67 18.00 L26.64 16.64 L23.17 17.14 L22.81 18.78 L23.25 19.64 L24.44 19.81 L25.81 19.03 L25.31 20.58 L26.83 20.75 L26.72 21.92 L27.39 22.56 L28.67 22.61 L30.06 21.56 L30.08 22.47 L30.58 21.61 L31.06 22.06 L32.81 22.03 L34.14 23.33 L35.75 23.83 L36.00 25.03 L38.89 25.81 L40.36 27.03 L39.25 28.64 L38.64 31.08 L36.78 31.92 L35.06 34.56 L33.78 34.42 L34.22 35.25 L31.92 36.42 L32.36 36.83 L31.31 37.67 L31.67 38.36 L30.28 39.94 L29.19 39.53 L29.42 38.03 L29.00 37.94 L29.81 36.78 L29.36 37.00 L30.50 30.50 L28.89 29.06 L27.44 26.69 L27.83 25.75 L27.53 25.31 L28.58 23.94 L28.28 22.69 L27.53 23.00 L26.19 22.25 L25.69 21.31 L21.25 19.92 L18.36 16.22 L18.14 16.61 L19.61 18.50 L18.83 18.14 L15.44 13.81 L15.36 11.61 L15.94 11.92 L15.89 11.39 L14.61 10.89 L12.75 8.86 L9.14 8.08 L7.86 8.56 L8.17 7.97 L6.00 9.44 L4.22 9.89 L6.39 8.64 L5.00 8.69 L3.86 7.92 L5.33 7.00 L3.31 6.75 L5.08 6.64 L3.67 6.00 L6.50 5.17 L12.08 5.86 L14.42 5.42 L19.75 6.28 L20.50 5.89 L23.31 6.31 L23.83 5.81 L23.19 5.53 L23.56 5.03 L24.86 5.69Z M18.28 4.69 L19.94 5.08 L19.89 4.69 L20.42 4.69 L21.92 5.67 L17.75 5.78 L18.78 5.44 L16.83 5.11 L18.28 4.69Z M25.94 4.67 L29.94 5.11 L32.81 6.42 L32.25 6.94 L31.11 6.58 L32.03 7.39 L30.89 7.31 L31.61 7.81 L28.42 7.17 L29.44 6.81 L29.75 6.19 L28.06 5.50 L25.36 5.44 L24.94 4.94 L25.94 4.67Z M16.53 5.17 L15.03 5.03 L15.31 4.36 L17.33 4.39 L17.92 4.58 L16.53 5.17Z M65.97 5.36 L64.33 5.14 L65.44 4.14 L69.14 3.75 L66.25 4.36 L65.39 4.89 L65.97 5.36Z M23.69 3.58 L27.83 4.19 L24.33 4.22 L23.03 3.67 L23.69 3.58Z M79.72 3.61 L81.69 3.94 L80.39 4.39 L85.28 4.56 L86.47 5.33 L89.03 4.78 L94.69 5.72 L99.61 5.72 L100.00 5.83 L100.00 6.94 L99.28 7.06 L99.86 7.61 L95.42 8.36 L95.03 9.75 L93.56 10.83 L93.31 9.22 L95.69 7.61 L94.47 8.19 L93.53 7.94 L93.06 8.58 L89.50 8.61 L87.53 9.81 L88.86 9.94 L89.28 10.50 L88.39 12.14 L85.42 13.94 L85.86 15.25 L85.14 15.44 L84.81 14.00 L83.64 14.19 L83.78 13.64 L82.78 14.11 L83.03 14.61 L84.00 14.58 L83.11 15.31 L83.86 16.19 L83.81 17.17 L82.19 18.67 L79.42 19.50 L80.36 21.28 L79.22 22.61 L77.81 21.28 L77.56 22.44 L78.94 24.64 L77.31 22.83 L77.00 20.31 L76.17 20.56 L75.39 18.67 L74.17 19.03 L72.31 20.58 L72.19 22.11 L71.53 22.78 L70.17 19.06 L69.58 19.19 L68.44 17.94 L65.94 17.86 L63.33 16.67 L64.39 18.33 L65.67 17.67 L66.61 18.81 L65.36 20.22 L62.08 21.50 L59.69 16.81 L59.42 17.33 L59.00 16.69 L61.86 21.75 L62.39 22.11 L64.19 21.67 L64.17 22.06 L63.25 23.83 L60.89 26.31 L61.33 29.08 L59.67 30.50 L59.89 31.58 L59.06 32.14 L58.94 33.00 L57.17 34.42 L55.11 34.47 L53.28 30.03 L53.81 27.97 L52.44 25.31 L52.61 23.97 L51.19 23.25 L47.50 23.67 L45.39 21.61 L45.28 18.92 L48.36 15.06 L52.64 14.61 L53.08 14.75 L52.86 15.61 L55.31 16.58 L55.97 15.89 L59.39 16.39 L60.06 14.81 L57.67 14.81 L57.28 14.03 L59.31 13.33 L61.58 13.33 L60.19 12.44 L60.86 11.86 L59.42 12.67 L58.53 12.06 L57.69 13.17 L58.00 13.58 L56.28 13.81 L56.67 14.53 L56.25 14.89 L55.42 13.42 L53.64 12.31 L53.50 12.75 L55.14 13.83 L54.69 13.78 L54.47 14.44 L52.47 12.67 L50.86 13.03 L49.42 14.81 L47.53 14.75 L47.39 13.06 L49.61 12.78 L49.67 12.22 L48.72 11.47 L52.25 10.14 L52.36 9.14 L52.94 8.97 L53.03 10.00 L55.47 9.89 L56.00 9.06 L56.69 9.17 L56.47 8.56 L58.08 8.33 L55.92 8.14 L55.97 7.44 L57.06 6.92 L56.17 6.75 L54.94 7.58 L55.22 8.31 L54.42 9.42 L53.58 9.61 L52.89 8.47 L51.58 8.72 L51.39 7.78 L56.81 5.28 L61.19 6.14 L61.11 6.58 L59.22 6.50 L60.28 7.28 L62.19 6.64 L62.08 5.94 L62.86 6.03 L62.86 6.47 L64.92 5.86 L66.64 6.03 L66.83 5.58 L69.03 6.08 L68.53 5.28 L70.17 4.78 L70.11 6.61 L70.86 6.17 L70.31 5.17 L70.75 4.78 L71.22 5.22 L72.64 5.06 L72.36 4.56 L74.22 4.14 L79.72 3.61Z M63.64 13.53 L64.00 13.81 L63.67 14.56 L64.94 14.72 L64.64 13.89 L65.19 13.61 L63.97 12.61 L64.72 12.42 L64.72 11.97 L62.97 12.61 L63.64 13.53Z M55.08 2.86 L55.97 3.06 L54.42 3.67 L52.89 2.86 L55.08 2.86Z M25.83 2.86 L24.78 3.28 L23.14 2.72 L24.33 2.42 L25.83 2.86Z M30.97 1.92 L32.81 2.11 L28.64 2.97 L29.06 3.19 L27.61 3.83 L25.14 3.75 L26.39 3.47 L25.56 3.22 L26.36 2.97 L25.86 2.69 L27.28 2.64 L24.56 2.25 L30.97 1.92Z M42.47 1.81 L44.22 2.03 L41.28 2.22 L46.61 2.42 L44.44 2.72 L45.08 2.75 L44.53 3.11 L44.86 3.61 L43.97 3.72 L44.61 4.36 L43.11 4.92 L43.94 5.36 L42.67 5.50 L43.81 5.53 L38.94 6.81 L37.94 8.31 L36.58 8.08 L35.67 7.33 L35.00 6.33 L35.86 5.58 L34.81 5.67 L35.72 5.39 L34.50 5.08 L34.81 4.83 L33.72 4.03 L29.64 3.33 L31.75 2.94 L31.11 2.75 L32.58 2.28 L42.47 1.81Z"; // simplified continent outlines, ~9KB source, viewBox 0 0 100 50


/* ── NAV ICON FAMILY — illustration-weight, 24-grid ── */
function NavIcon({ id, color="#8b9684", size=20 }){
  const s = { fill:"none", stroke:color, strokeWidth:1.3, strokeLinecap:"round", strokeLinejoin:"round" };
  const f = { fill:color, stroke:"none" };

  const CHAR_D = "m 55.968933,115.65814 c -0.721947,-0.12025 -0.746432,-0.17172 -0.58506,-1.22991 0.399393,-2.61899 0.440665,-3.56184 0.193602,-4.42282 -0.254613,-0.88728 -0.263266,-0.89225 -0.286407,-0.1646 -0.0194,0.61005 -0.425588,2.52381 -0.97792,4.60749 -0.122592,0.46248 -1.147146,0.41431 -1.330129,-0.0625 -0.083,-0.2163 0.09394,-1.5303 0.393196,-2.92 0.29926,-1.38971 0.47641,-2.70315 0.393668,-2.91878 -0.299791,-0.78124 0.458747,-1.92104 1.651603,-2.48175 0.639578,-0.30064 1.264776,-0.54662 1.389329,-0.54662 0.124552,0 0.432201,-0.22734 0.683663,-0.5052 0.433893,-0.47945 0.432611,-0.51314 -0.02514,-0.66078 -0.82747,-0.26689 -1.391121,-1.57389 -1.146499,-2.65851 0.303368,-1.3451 0.715573,-1.73175 1.846171,-1.73175 1.212313,0 1.740525,0.54443 1.987017,2.04803 0.166223,1.01396 0.107438,1.19849 -0.610513,1.91644 l -0.794446,0.79445 0.651742,0.51266 c 0.358459,0.28196 1.001889,0.58956 1.429844,0.68356 1.123548,0.24677 1.851242,1.29672 1.811915,2.6143 -0.01786,0.59832 0.159652,2.07933 0.394467,3.29115 0.305009,1.57407 0.349189,2.34857 0.154701,2.71198 -0.314004,0.58672 -0.66152,0.65109 -0.960633,0.17794 -0.305878,-0.48384 -1.107323,-3.64041 -1.158804,-4.56406 -0.03721,-0.66763 -0.0827,-0.60457 -0.286323,0.39688 -0.163115,0.80225 -0.137589,1.73122 0.07826,2.84792 0.251477,1.30104 0.251041,1.72659 -0.002,1.97966 -0.330072,0.33007 -3.512128,0.51524 -4.895271,0.28486 z";
  const LIB_D  = "m 112.93901,160.0316 c -0.60938,-0.34352 -1.63983,-0.46989 -4.43641,-0.54405 l -3.64267,-0.0966 0.0708,-6.39067 0.0708,-6.39067 h 0.92604 c 0.85137,0 0.93273,-0.0693 1.00896,-0.85989 0.0772,-0.80064 0.15013,-0.85958 1.05833,-0.85531 1.39506,0.007 4.51488,0.70706 5.22689,1.17358 0.54551,0.35744 0.71772,0.34692 1.74869,-0.10679 1.2135,-0.53405 5.31927,-1.20088 5.93623,-0.96413 0.29781,0.11427 0.36674,1.27867 0.36674,6.19515 v 6.05442 l -2.24781,0.15863 c -2.24766,0.15862 -3.77554,0.65818 -4.42075,1.44543 -0.30185,0.3683 -0.26371,0.39215 0.31856,0.19926 0.3638,-0.12052 2.1795,-0.26969 4.03489,-0.33149 l 3.37344,-0.11237 v -5.66751 c 0,-4.06097 -0.0844,-5.64877 -0.29766,-5.60137 -0.16371,0.0364 -0.35222,-0.0827 -0.41892,-0.26459 -0.0804,-0.21929 0.15361,-0.33073 0.69453,-0.33073 h 0.8158 v 6.35 6.35 l -3.50573,0.006 c -2.91927,0.005 -3.69867,0.0934 -4.6591,0.52917 -0.63435,0.28785 -1.17014,0.51859 -1.19062,0.51276 -0.0205,-0.006 -0.39444,-0.21194 -0.83101,-0.45803 z m 0.24798,-1.19902 c -0.29588,-0.77107 -1.76916,-1.30544 -3.97925,-1.44333 l -2.22185,-0.13861 v -5.0181 c 0,-4.46714 -0.0459,-5.00046 -0.41852,-4.8575 -0.23018,0.0883 -0.52784,0.1606 -0.66146,0.1606 -0.13982,0 -0.24294,2.35841 -0.24294,5.55625 v 5.55625 l 2.97656,0.0264 c 1.63711,0.0145 3.27422,0.1217 3.63802,0.23821 0.9647,0.30895 1.05568,0.30093 0.90944,-0.0802 z m 5.19033,-2.23698 1.97003,-0.19642 v -5.28647 -5.28648 l -1.19063,0.0804 c -1.6962,0.1146 -3.47421,0.53627 -4.16719,0.98828 -0.58432,0.38115 -0.59531,0.48523 -0.59531,5.64069 v 5.25237 l 1.00653,-0.49799 c 0.5536,-0.27389 1.89305,-0.58638 2.97657,-0.69441 z m -4.869,-0.79173 c -0.0928,-0.98226 -0.16952,-3.34543 -0.17055,-5.25148 l -0.002,-3.46555 -0.99219,-0.44303 c -0.5457,-0.24367 -1.79586,-0.53812 -2.77812,-0.65434 l -1.78594,-0.21132 -0.064,3.06156 c -0.0352,1.68386 -0.0649,4.08947 -0.0661,5.3458 l -0.002,2.28424 1.71979,0.13509 c 0.94588,0.0743 2.19604,0.31244 2.77812,0.52919 0.58209,0.21676 1.16485,0.40798 1.29503,0.42494 0.1333,0.0174 0.16301,-0.74938 0.068,-1.7551 z";
  const MAP_D  = "m 111.55967,189.78701 c -1.38244,-0.58101 -4.00182,-1.64708 -5.82083,-2.36905 -1.81901,-0.72196 -4.31932,-1.73574 -5.55625,-2.25283 -1.236926,-0.5171 -2.912943,-1.23915 -3.724481,-1.60456 l -1.475525,-0.66439 -1.831767,0.71601 c -1.007472,0.39381 -3.022392,1.17172 -4.4776,1.72868 -1.455209,0.55697 -4.243376,1.6309 -6.195928,2.38652 -1.952553,0.75561 -3.841328,1.37384 -4.197279,1.37384 -0.35595,0 -0.750881,-0.16371 -0.877624,-0.3638 -0.126742,-0.20009 -0.232264,-8.85359 -0.234492,-19.23 l -0.0041,-18.8662 1.389063,-0.61091 c 0.763984,-0.33599 2.401093,-0.99378 3.63802,-1.46174 1.236927,-0.46796 4.606562,-1.79435 7.488076,-2.94753 l 5.239118,-2.0967 2.301507,1.06798 c 1.265829,0.58739 3.342314,1.5702 4.614414,2.18401 1.62308,0.78319 2.36044,1.28911 2.4723,1.69632 0.0877,0.31915 0.0816,0.7061 -0.0134,0.85989 -0.0951,0.15379 -0.46503,0.27962 -0.82219,0.27962 -0.35715,0 -2.31307,-0.83343 -4.346482,-1.85208 -2.033412,-1.01865 -3.817763,-1.85208 -3.965223,-1.85208 -0.178377,0 -0.26811,5.83243 -0.26811,17.42655 l 0,17.42655 1.256771,0.45023 c 0.691224,0.24762 1.792552,0.67708 2.447395,0.95436 0.654844,0.27728 2.678909,1.10877 4.497919,1.84777 1.81901,0.739 3.84307,1.56433 4.49791,1.83407 0.65485,0.26974 2.0836,0.86052 3.175,1.31284 1.09141,0.45233 2.35375,0.92676 2.80521,1.0543 l 0.82083,0.2319 0.17136,-3.18687 c 0.0942,-1.75278 0.1992,-6.82935 0.23323,-11.28127 l 0.0619,-8.09439 0.13657,11.276 0.13656,11.27601 1.85208,-0.8915 c 1.01865,-0.49032 3.04271,-1.44421 4.49792,-2.11976 1.45521,-0.67555 3.98529,-1.85772 5.62239,-2.62706 l 2.97657,-1.39878 v -16.05655 c 0,-15.16596 -0.0257,-16.0492 -0.46302,-15.92422 -0.25467,0.0728 -1.19692,0.34146 -2.0939,0.59707 -0.89698,0.25562 -1.81971,0.39229 -2.05052,0.30372 -0.2308,-0.0886 -0.41965,-0.38415 -0.41965,-0.65684 0,-0.29446 0.34921,-0.67107 0.8599,-0.92737 0.47294,-0.23736 1.8124,-0.80099 2.97656,-1.25251 2.10974,-0.81826 2.12143,-0.81958 3.57188,-0.40164 0.80036,0.23062 3.77692,1.10713 6.61458,1.9478 l 5.15938,1.52848 0.0679,18.43985 0.0679,18.43985 -0.62337,0.15646 c -0.38285,0.0961 -1.42994,-0.14985 -2.71378,-0.6374 -1.14972,-0.43663 -3.57868,-1.32876 -5.39769,-1.98252 -1.81901,-0.65376 -3.61888,-1.30799 -3.9997,-1.45384 -0.57827,-0.22147 -1.03618,-0.10115 -2.77812,0.73001 -1.14715,0.54735 -3.45494,1.63815 -5.12843,2.42398 -1.67349,0.78583 -3.69755,1.79182 -4.49792,2.23552 -0.80036,0.44371 -2.07259,1.07035 -2.82717,1.39255 -0.75458,0.3222 -1.58802,0.57596 -1.85209,0.56392 -0.26406,-0.012 -1.61121,-0.49726 -2.99366,-1.07827 z m -29.089808,-4.30198 c 1.811116,-0.64284 5.19379,-1.92634 7.517053,-2.85223 4.153997,-1.65549 4.227436,-1.69867 4.424121,-2.60151 0.110002,-0.50494 0.191268,-8.29995 0.18059,-17.32224 -0.01068,-9.02229 -0.06868,-16.4852 -0.128899,-16.58423 -0.06022,-0.099 -2.161397,0.65977 -4.669289,1.68624 -2.507893,1.02647 -5.105133,2.0721 -5.771645,2.32364 -0.666513,0.25154 -2.06403,0.80241 -3.105594,1.22418 l -1.893753,0.76683 -0.0033,17.26407 c -0.0018,9.49523 0.03296,17.26406 0.07724,17.26406 0.04427,0 1.562322,-0.52596 3.373437,-1.16881 z m 60.046058,-16.82941 v -16.41071 l -0.63652,-0.24201 c -0.3501,-0.1331 -2.98062,-0.91276 -5.84562,-1.73256 -2.86499,-0.81981 -5.26113,-1.43851 -5.32475,-1.37489 -0.0636,0.0636 -0.11018,7.24339 -0.10348,15.95505 0.009,12.20733 0.0871,15.9117 0.33889,16.15478 0.17968,0.17348 2.00267,0.86034 4.05108,1.52638 2.04841,0.66603 4.42966,1.50377 5.29166,1.86164 0.86201,0.35787 1.71611,0.6557 1.89801,0.66185 0.26115,0.009 0.33073,-3.44138 0.33073,-16.39953 z m -29.18615,-8.92314 c -0.50273,-0.83674 -1.5402,-2.71197 -2.30549,-4.16718 -0.76529,-1.45521 -1.60168,-3.00302 -1.85864,-3.43959 -0.25695,-0.43656 -1.35809,-2.47815 -2.44698,-4.53687 -1.08888,-2.05872 -2.22503,-4.39859 -2.52476,-5.1997 -0.29974,-0.80112 -0.62499,-2.33954 -0.72278,-3.41871 -0.12866,-1.41975 -0.0572,-2.49252 0.25861,-3.88091 0.24003,-1.05533 0.69514,-2.47594 1.01137,-3.15692 0.31622,-0.68097 1.29515,-1.95834 2.17541,-2.8386 0.88025,-0.88025 2.16853,-1.86431 2.86285,-2.18681 0.69432,-0.32249 1.88016,-0.71884 2.63521,-0.88076 0.75504,-0.16193 2.33009,-0.23171 3.5001,-0.15507 1.32634,0.0869 2.62197,0.35434 3.44113,0.71035 0.72261,0.31405 1.88328,1.00526 2.57926,1.53602 0.69598,0.53077 1.73241,1.63076 2.30316,2.44442 0.57076,0.81367 1.29853,2.24787 1.61728,3.18711 0.5088,1.49927 0.56347,2.09522 0.44794,4.8827 -0.1038,2.5041 -0.25563,3.45455 -0.71853,4.49792 -0.32282,0.72761 -2.68782,5.10259 -5.25556,9.72218 -4.31625,7.76531 -4.72211,8.39937 -5.37708,8.40052 -0.58063,0.001 -0.87337,-0.27323 -1.6225,-1.5201 z m 3.91716,-5.75468 c 0.70596,-1.30969 1.51635,-2.79797 1.80087,-3.30729 0.28453,-0.50933 1.38695,-2.53339 2.44984,-4.49792 1.06288,-1.96453 2.13435,-4.27968 2.38104,-5.14478 0.32994,-1.15709 0.41392,-2.17967 0.31765,-3.86812 -0.0964,-1.69006 -0.3054,-2.67054 -0.79281,-3.71876 -0.36407,-0.78295 -1.06451,-1.88726 -1.55654,-2.45402 -0.49203,-0.56676 -1.32282,-1.30086 -1.8462,-1.63134 -0.52337,-0.33048 -1.58678,-0.7895 -2.36312,-1.02005 -0.77634,-0.23055 -2.07621,-0.41918 -2.8886,-0.41918 -0.81238,0 -2.09423,0.22558 -2.84855,0.5013 -0.75432,0.27571 -1.72692,0.75438 -2.16132,1.0637 -0.43441,0.30933 -1.27011,1.10803 -1.8571,1.77489 -0.587,0.66686 -1.33913,1.88484 -1.6714,2.70661 -0.49564,1.22578 -0.60191,1.97634 -0.59174,4.17902 l 0.0124,2.6849 1.80658,3.53281 c 0.99362,1.94305 2.31153,4.42578 2.9287,5.51719 0.61717,1.0914 1.69774,3.11546 2.40128,4.49791 0.70353,1.38245 1.45005,2.78525 1.65893,3.11733 l 0.37978,0.60378 0.57838,-0.86837 c 0.3181,-0.4776 1.15597,-1.93993 1.86192,-3.24961 z m -4.49663,-11.90577 c -0.43656,-0.19427 -1.19418,-0.76968 -1.68359,-1.27868 -0.66104,-0.68749 -0.92453,-1.23318 -1.02474,-2.1222 -0.0742,-0.65822 -0.054,-1.62801 0.0449,-2.15511 0.0995,-0.53058 0.5863,-1.40832 1.09051,-1.96641 0.5979,-0.66181 1.32018,-1.1227 2.10281,-1.34183 0.65564,-0.18357 1.68759,-0.2673 2.2932,-0.18607 0.60561,0.0812 1.57507,0.4838 2.15435,0.89459 0.57927,0.41079 1.28117,1.16361 1.55976,1.67294 0.377,0.68921 0.48166,1.3085 0.40924,2.42152 -0.0733,1.12637 -0.27697,1.73105 -0.82522,2.44984 -0.40035,0.5249 -1.19253,1.19138 -1.76038,1.48108 -0.6361,0.32451 -1.519,0.51844 -2.29978,0.50514 -0.69702,-0.0119 -1.6245,-0.18053 -2.06106,-0.37481 z m 4.06308,-1.86122 c 0.43801,-0.36857 0.93277,-1.08336 1.09945,-1.58842 0.16669,-0.50506 0.22542,-1.27186 0.13051,-1.70398 -0.0949,-0.43213 -0.52451,-1.08182 -0.95466,-1.44377 -0.43014,-0.36194 -1.21801,-0.73986 -1.75081,-0.83981 -0.74095,-0.13901 -1.22884,-0.0437 -2.07496,0.40512 -0.60843,0.32277 -1.24056,0.88167 -1.40474,1.24199 -0.16417,0.36032 -0.2985,1.07408 -0.2985,1.58612 0,0.51204 0.12667,1.16765 0.28147,1.45692 0.15481,0.28926 0.66083,0.75723 1.12448,1.03995 0.478,0.29145 1.32111,0.51444 1.94719,0.515 0.79656,7.2e-4 1.32605,-0.1857 1.90057,-0.66912 z";
  const JOURNAL_D = "m 104.77466,160.22429 -0.68498,-0.81405 v -7.53235 -7.53235 l 0.64943,-0.64943 0.64943,-0.64944 h 6.31591 c 6.25984,0 6.32101,0.005 6.89119,0.61237 0.50344,0.53588 0.57529,0.91233 0.57529,3.01402 0,2.35291 0.0137,2.4051 0.67387,2.5708 0.64322,0.16143 0.6703,0.24397 0.59531,1.81462 -0.0675,1.41302 -0.16266,1.68238 -0.67387,1.90666 -0.572,0.25095 -0.59531,0.3916 -0.59531,3.5919 0,4.76546 0.47355,4.4813 -7.46801,4.4813 h -6.24329 z m 13.28502,-0.2972 c 0.37312,-0.37312 0.4327,-2.8575 0.0685,-2.8575 -0.13693,0 -0.32255,0.11906 -0.41249,0.26458 -0.10115,0.16366 -2.42606,0.26459 -6.09493,0.26459 h -5.93141 l -0.43341,0.66146 c -0.40148,0.61274 -0.40148,0.71017 0,1.32291 l 0.43341,0.66146 h 6.0264 c 4.33442,0 6.11554,-0.0891 6.3439,-0.3175 z m -6.65135,-3.12208 c 5.71834,0 5.90562,-0.0169 6.42938,-0.57906 0.38792,-0.41639 0.53947,-0.93667 0.53947,-1.85208 0,-1.18713 -0.0454,-1.27303 -0.67259,-1.27303 -0.66918,0 -0.6722,-0.0104 -0.59531,-2.05052 0.0715,-1.89765 0.12165,-2.05682 0.67259,-2.13507 0.56229,-0.0799 0.59531,-0.20533 0.59531,-2.26219 0,-1.34094 -0.12199,-2.29963 -0.3175,-2.49514 -0.22811,-0.2281 -1.99151,-0.3175 -6.26302,-0.3175 -5.16108,0 -6.00936,0.0578 -6.42938,0.43789 -0.44319,0.40108 -0.48385,0.97249 -0.48385,6.79979 0,4.94815 0.0705,6.29135 0.3175,6.04441 0.22793,-0.22793 1.97914,-0.3175 6.2074,-0.3175 z m 6.96885,-5.70795 c 0,-1.19339 -0.0784,-1.45829 -0.41085,-1.38906 -0.22597,0.0471 -0.40456,0.17485 -0.39688,0.28399 0.008,0.10914 0.014,0.73421 0.014,1.38906 0,0.88194 0.10289,1.19062 0.39687,1.19062 0.30531,0 0.39688,-0.34023 0.39688,-1.47461 z m 1.32292,0.0194 c 0,-0.80037 -0.11907,-1.45521 -0.26459,-1.45521 -0.14552,0 -0.26458,0.65484 -0.26458,1.45521 0,0.80036 0.11906,1.4552 0.26458,1.4552 0.14552,0 0.26459,-0.65484 0.26459,-1.4552 z";
  const LOGS_D   = "m 98.690329,192.59741 c -0.645069,-0.48745 -0.869247,-2.82012 -0.903751,-9.40392 -0.02131,-4.06614 0.01812,-4.44841 0.525332,-5.09323 l 0.54837,-0.69714 h 5.79132 c 5.61693,0 5.80757,0.0174 6.3308,0.57906 0.51291,0.55055 0.53947,0.90289 0.53947,7.15578 v 6.57672 l -0.64943,0.64943 c -0.64848,0.64848 -0.65747,0.64942 -6.15156,0.64102 -4.48636,-0.007 -5.599686,-0.0821 -6.030551,-0.40772 z m 11.711841,-7.22392 c 0.0499,-4.5357 -0.0186,-6.55731 -0.23083,-6.81302 -0.40779,-0.49135 -10.544354,-0.53371 -11.031967,-0.0461 -0.464677,0.46468 -0.452102,13.07674 0.01323,13.26833 0.181901,0.0749 2.771508,0.11458 5.754688,0.0882 l 5.42396,-0.048 z m -8.93446,3.6713 c 0,-0.48507 0.17639,-0.52917 2.11666,-0.52917 1.94028,0 2.11667,0.0441 2.11667,0.52917 0,0.48507 -0.17639,0.52917 -2.11667,0.52917 -1.94027,0 -2.11666,-0.0441 -2.11666,-0.52917 z m 0.17639,-2.29305 c -0.50034,-0.50034 0.11825,-0.61737 3.26319,-0.61737 2.88102,0 3.43958,0.0645 3.43958,0.39688 0,0.33132 -0.53896,0.39687 -3.26319,0.39687 -1.79476,0 -3.34257,-0.0794 -3.43958,-0.17638 z m 2.80017,-2.66472 c -2.42832,-0.0707 -2.97656,-0.1596 -2.97656,-0.48276 0,-0.33492 0.52112,-0.38467 3.37343,-0.32206 2.7752,0.0609 3.37344,0.14379 3.37344,0.4673 0,0.45796 0.0902,0.44989 -3.77031,0.33752 z m -3.24115,-3.11202 c 0,-0.32493 0.45567,-0.39688 2.51354,-0.39688 2.05788,0 2.51355,0.0719 2.51355,0.39688 0,0.32493 -0.45567,0.39687 -2.51355,0.39687 -2.05787,0 -2.51354,-0.0719 -2.51354,-0.39687 z";
  const QUEST_D = "m 96.580295,148.06957 c 0.1106,-0.40117 5.543325,-6.96071 5.753725,-6.94712 0.0853,0.006 0.5712,0.54129 1.07984,1.19063 0.50865,0.64933 1.00177,1.1806 1.09583,1.1806 0.0941,0 1.16618,-1.36236 2.38248,-3.02748 1.21631,-1.66511 2.271,-3.03132 2.34376,-3.03602 0.0728,-0.005 1.07007,1.35767 2.21625,3.02748 1.14617,1.66981 2.1582,3.03152 2.24895,3.02601 0.0908,-0.006 0.58117,-0.54129 1.08982,-1.19063 0.50865,-0.64933 0.987,-1.18061 1.063,-1.18061 0.20912,0 5.67324,6.59688 5.76486,6.95998 0.0439,0.17384 -0.67051,-0.51469 -1.5875,-1.53006 -0.91699,-1.01538 -2.23388,-2.44413 -2.92642,-3.175 l -1.25917,-1.32887 -0.78424,0.92604 c -0.43133,0.50932 -0.78743,1.05371 -0.79135,1.20974 -0.004,0.15604 0.52738,1.04901 1.18065,1.98438 1.14617,1.6411 1.45941,2.29313 0.95057,1.97865 -0.1336,-0.0826 -1.70207,-2.20296 -3.48549,-4.71197 -1.78343,-2.50902 -3.32907,-4.66303 -3.43476,-4.7867 -0.16868,-0.19737 -3.12398,3.52274 -6.42615,8.08917 -1.01949,1.40981 -1.49194,1.82678 -1.49194,1.31675 0,-0.11641 0.53578,-0.94797 1.19062,-1.84791 0.65485,-0.89995 1.18743,-1.78698 1.18351,-1.97117 -0.004,-0.1842 -0.36439,-0.75162 -0.80106,-1.26094 l -0.79395,-0.92604 -1.64633,1.84613 c -2.467675,2.76714 -4.214265,4.54322 -4.115505,4.18496 z m 4.453545,-3.74113 c 0,-0.12297 0.25832,-0.45039 0.57403,-0.7276 0.54229,-0.47616 0.56424,-0.47723 0.39688,-0.0194 -0.0974,0.26656 -0.17716,0.59398 -0.17716,0.7276 0,0.13362 -0.17859,0.24295 -0.39687,0.24295 -0.21828,0 -0.39688,-0.10061 -0.39688,-0.22358 z m 14.02292,-0.185 c 0,-0.17621 0.1786,-0.4686 0.39688,-0.64976 0.33445,-0.27757 0.39687,-0.22718 0.39687,0.32039 0,0.40117 -0.15183,0.64975 -0.39687,0.64975 -0.21828,0 -0.39688,-0.14417 -0.39688,-0.32038 z m -7.76647,-2.04507 c 0.41526,-0.47638 0.96909,-1.16099 1.23073,-1.52136 l 0.47571,-0.6552 -0.14498,0.89297 c -0.0797,0.49113 -0.14499,1.11247 -0.14499,1.38076 0,0.30921 -0.13549,0.43579 -0.37011,0.34576 -0.20356,-0.0781 -0.44871,-0.0148 -0.54478,0.1406 -0.0961,0.15544 -0.4181,0.28262 -0.71563,0.28262 -0.5013,0 -0.48561,-0.0635 0.21405,-0.86615 z";

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{display:"block",overflow:"visible"}}>

      {id==="character" && <>
        <clipPath id="charR"><rect x="12" y="0" width="12" height="24"/></clipPath>
        <g transform="translate(-54.69,-111.76) scale(1.148)">
          <path d={CHAR_D} style={{fill:color}} stroke="none"/>
        </g>
        <g transform="translate(-54.69,-111.76) scale(1.148)">
          <path d={CHAR_D} fill="rgba(0,0,0,0.16)" stroke="none" clipPath="url(#charR)"/>
        </g>
      </>}

      {id==="quest" && <>
        <g transform="translate(-92.54,-124.80) scale(0.958)">
          <path d={QUEST_D} style={{fill:color}} stroke="none"/>
        </g>
      </>}

      {id==="map" && <>
        <g transform="translate(-27.555,-44.553) scale(0.3571)">
          <path d={MAP_D} style={{fill:color}} stroke="none"/>
        </g>
      </>}

      {id==="library" && <>
        <g transform="translate(-137.781,-188.630) scale(1.3139)">
          <path d={LIB_D} style={{fill:color}} stroke="none"/>
        </g>
      </>}

      {id==="journal" && <>
        <g transform="translate(-143.506,-198.386) scale(1.3810)">
          <path d={JOURNAL_D} style={{fill:color}} stroke="none"/>
        </g>
      </>}

      {id==="logs" && <>
        <g transform="translate(-127.220,-236.768) scale(1.3303)">
          <path d={LOGS_D} style={{fill:color}} stroke="none"/>
        </g>
      </>}

    </svg>
  );
}

function spiralPath(turns, Rout, Rin){
  if(turns<=0.002) return `M0,${-Rout}`;
  const total=turns*2*Math.PI;
  const steps=Math.max(2,Math.ceil(turns*26));
  let d="";
  for(let i=0;i<=steps;i++){
    const th=(i/steps)*total;
    const tn=th/(2*Math.PI);
    const r=Rout-(Rout-Rin)*Math.min(1,tn/10);
    const x=Math.cos(th-Math.PI/2)*r, y=Math.sin(th-Math.PI/2)*r;
    d+=(i===0?"M":"L")+x.toFixed(1)+","+y.toFixed(1)+" ";
  }
  return d;
}
function SpiralCircle({ t, running, tappable=false, onTap=()=>{} }){
  const cycle  = Math.floor(t/600);
  const cycleT = t%600;
  const turns  = cycleT/60;
  const path   = spiralPath(turns,56,3);
  const lead   = turns*2*Math.PI;
  const lr     = 56-(56-3)*Math.min(1,turns/10);
  const lx     = Math.cos(lead-Math.PI/2)*lr;
  const ly     = Math.sin(lead-Math.PI/2)*lr;
  const glowO  = Math.min(0.08 + (t/600)*0.22, 0.92);
  const darkO  = Math.max(1.0  - (t/600)*0.22, 0.06);

  /* Trickle particles — radiate sparsely from centre */
  const [cPtcls,setCPtcls] = useState(()=>Array.from({length:9},(_,i)=>({
    id:i, angle:Math.random()*Math.PI*2, dist:Math.random()*6,
    speed:0.06+Math.random()*0.10, op:0, r:0.5+Math.random()*0.9,
    maxDist:18+Math.random()*36,
  })));
  useEffect(()=>{
    const iv=setInterval(()=>{
      setCPtcls(ps=>ps.map(p=>{
        const d=p.dist+p.speed;
        if(d>=p.maxDist) return{...p,dist:0,angle:Math.random()*Math.PI*2,
          speed:0.06+Math.random()*0.10,op:0,r:0.5+Math.random()*0.9,
          maxDist:18+Math.random()*36};
        return{...p,dist:d,op:Math.sin(d/p.maxDist*Math.PI)*(glowO*0.75)};
      }));
    },60);
    return()=>clearInterval(iv);
  },[glowO]);

  return (
    <div onClick={tappable?onTap:undefined} style={{position:"relative",width:182,height:182,display:"flex",alignItems:"center",justifyContent:"center",cursor:tappable?"pointer":"default"}}>
      <svg width="182" height="182" viewBox="0 0 182 182" style={{position:"absolute",overflow:"visible"}}>
        <defs>
          <radialGradient id="warmGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%"   stopColor="#d4903a" stopOpacity={glowO}/>
            <stop offset="50%"  stopColor="#b06a20" stopOpacity={glowO*0.5}/>
            <stop offset="100%" stopColor="#b06a20" stopOpacity="0"/>
          </radialGradient>
          <mask id="spiralErase">
            <rect x="0" y="0" width="182" height="182" fill="white"/>
            <g transform="translate(91,91)">
              <path d={path} fill="none" stroke="black" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/>
            </g>
          </mask>
        </defs>
        <circle cx="91" cy="91" r="74" fill="url(#warmGlow)"/>
        <circle cx="91" cy="91" r="58" fill="none" stroke={C.goldDim} strokeWidth="0.6"/>
        <circle cx="91" cy="91" r="57" fill={C.light?C.bord:C.surf2} fillOpacity={darkO} mask="url(#spiralErase)"/>
        {/* Trickle particles radiating from centre */}
        {cPtcls.map(p=>(
          <circle key={p.id}
            cx={91+Math.cos(p.angle)*p.dist}
            cy={91+Math.sin(p.angle)*p.dist}
            r={p.r} fill={`rgba(212,168,80,${p.op})`}
            style={{filter:`drop-shadow(0 0 2px rgba(212,168,80,${p.op}))`}}/>
        ))}
        {turns>0.02&&<g transform="translate(91,91)"><circle cx={lx} cy={ly} r="3" fill={C.gold} style={{filter:`drop-shadow(0 0 6px ${C.gold})`}}/></g>}
      </svg>
    </div>
  );
}

/* Where players can reach Dominique for direction (Settings and the foot of the Library). */
const GUIDE_EMAIL = "dom@divinearts.ca";
function AskGuide({ quiet=false }){
  const href=`mailto:${GUIDE_EMAIL}?subject=${encodeURIComponent("Ascend: a question about my practice")}`;
  return (
    <div style={{padding:quiet?"18px 4px 6px":"12px 0",borderBottom:quiet?"none":`0.5px solid ${C.bord}`,textAlign:quiet?"center":"left"}}>
      {!quiet && <div style={{...body("14px",C.cream),marginBottom:"3px"}}>Questions about your practice, or where to go next?</div>}
      <a href={href} style={{...body(quiet?"12px":"13px",C.sageB),textDecoration:"none"}}>
        {quiet ? `Write to ${GUIDE_EMAIL}` : `${GUIDE_EMAIL} →`}
      </a>
    </div>
  );
}

function SL({ title, right }){
  return (
    <div style={{display:"flex",alignItems:"center",gap:"10px",marginBottom:"14px"}}>
      <span style={{...dsp("9px",C.muted,400,"0.18em")}}>{title.toUpperCase()}</span>
      <div style={{flex:1,height:"0.5px",background:C.bord}}/>
      {right}
    </div>
  );
}
function Pill({ children, on, onClick, glow }){
  return (
    <button onClick={onClick} style={{
      padding:"5px 13px",fontSize:"12px",borderRadius:"20px",cursor:"pointer",
      fontFamily:"'Crimson Pro',Georgia,serif",transition:"all .18s",
      background:on?`rgba(${C.sageRGB},0.12)`:"transparent",
      border:`0.5px solid ${on?C.sageB:C.bord}`,
      color:on?C.sageB:C.muted,
      boxShadow:on&&glow?`0 0 10px rgba(120,160,96,0.25)`:"none",
    }}>{children}</button>
  );
}
function Chips({ opts, sel, onSel }){
  return <div style={{display:"flex",flexWrap:"wrap",gap:"6px"}}>{opts.map(o=><Pill key={o} on={sel===o} onClick={()=>onSel(sel===o?null:o)}>{o}</Pill>)}</div>;
}

function Overlay({ title, onBack, right, devBadge, children }){
  return (
    <div style={{position:"absolute",top:0,left:0,width:"100%",height:"calc(100% - 50px)",background:`linear-gradient(${C.bg},${C.bg2})`,zIndex:255,display:"flex",flexDirection:"column"}}>
      <div style={{position:"relative",padding:"16px 20px",borderBottom:`0.5px solid ${C.bord}`,display:"flex",alignItems:"center",gap:"12px",flexShrink:0}}>
        <button onClick={onBack} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:"20px",padding:0}}>←</button>
        <span style={{...dsp("11px",C.cream,400,"0.16em"),flex:1}}>{title.toUpperCase()}</span>
        {right}
        {devBadge}
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"20px"}}>{children}</div>
    </div>
  );
}

// Default extra practice types shown in the dropdown
const EXTRA_TYPES = [];

/* ─── Synthesised gong — no download needed, Web Audio API ─── */
/* ─── Daily check feedback: a short synthesized sound and a light vibration.
   Per-device choices in localStorage. Vibration works on Android; iPhones
   don't allow it for web apps. Sounds are made here, no audio files. ─── */
const CHECK_SOUNDS = [
  { id:"bell",  name:"Bell"  },
  { id:"chime", name:"Chime" },
  { id:"bowl",  name:"Bowl"  },
  { id:"wood",  name:"Wood"  },
  { id:"off",   name:"Off"   },
];
const prefGet = (k,d) => { try{ return localStorage.getItem(k)||d; }catch(e){ return d; } };
const prefSet = (k,v) => { try{ localStorage.setItem(k,v); }catch(e){} };
let _fbCtx = null;
function fbCtx(){
  try{
    if(!_fbCtx || _fbCtx.state==="closed"){ const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return null; _fbCtx=new AC(); }
    if(_fbCtx.state==="suspended") _fbCtx.resume();
    return _fbCtx;
  }catch(e){ return null; }
}
function playCheckSound(id){
  if(!id || id==="off") return;
  const ctx=fbCtx(); if(!ctx) return;
  try{
    const now=ctx.currentTime+0.01;
    const tone=(f,a,dec,t0=0,type="sine")=>{
      const o=ctx.createOscillator(), g=ctx.createGain();
      o.type=type; o.frequency.value=f; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001,now+t0);
      g.gain.exponentialRampToValueAtTime(a,now+t0+0.008);
      g.gain.exponentialRampToValueAtTime(0.0001,now+t0+dec);
      o.start(now+t0); o.stop(now+t0+dec+0.05);
    };
    if(id==="bell"){ tone(1318,0.18,1.1); tone(2637,0.06,0.6); tone(3951,0.025,0.35); }
    else if(id==="chime"){ tone(1047,0.11,0.7,0); tone(1319,0.11,0.7,0.09); tone(1568,0.12,1.1,0.18); }
    else if(id==="bowl"){ tone(432,0.2,2.6); tone(436,0.12,2.6); tone(1180,0.05,1.6); tone(2290,0.02,0.9); }
    else if(id==="wood"){ tone(1100,0.22,0.07,0,"triangle"); tone(620,0.14,0.09); }
  }catch(e){}
}
function checkFeedback(){
  playCheckSound(prefGet("ascend_check_sound","bell"));
  if(prefGet("ascend_check_vibrate","on")!=="off"){ try{ navigator.vibrate && navigator.vibrate(18); }catch(e){} }
}
function CheckFeedbackSetting(){
  const [snd,setSnd]=useState(()=>prefGet("ascend_check_sound","bell"));
  const [vib,setVib]=useState(()=>prefGet("ascend_check_vibrate","on"));
  const canVibrate = typeof navigator!=="undefined" && typeof navigator.vibrate==="function";
  const pill=on=>({flex:1,padding:"8px 4px",borderRadius:"6px",cursor:"pointer",textAlign:"center",
    background:on?`rgba(${C.sageRGB},0.12)`:"transparent",border:`0.5px solid ${on?C.sageB:C.bord}`,...body("11px",on?C.sageB:C.muted)});
  return (
    <div style={{padding:"12px 0",borderBottom:`0.5px solid ${C.bord}`}}>
      <div style={{...body("14px",C.cream),marginBottom:"2px"}}>Daily check</div>
      <div style={{...body("11px",C.dim),fontStyle:"italic",marginBottom:"10px"}}>What you hear when a daily is checked. Tap one to hear it.</div>
      <div style={{display:"flex",gap:"6px",marginBottom:"10px"}}>
        {CHECK_SOUNDS.map(x=>(
          <button key={x.id} aria-pressed={snd===x.id} onClick={()=>{ setSnd(x.id); prefSet("ascend_check_sound",x.id); playCheckSound(x.id); }} style={pill(snd===x.id)}>{x.name}</button>
        ))}
      </div>
      <div style={{display:"flex",alignItems:"center",gap:"10px"}}>
        <span style={{...body("12px",C.muted),flex:1}}>Vibrate{canVibrate?"":" (not supported on this device)"}</span>
        {[["on","On"],["off","Off"]].map(([id,l])=>(
          <button key={id} aria-pressed={vib===id} onClick={()=>{ setVib(id); prefSet("ascend_check_vibrate",id); if(id==="on"){ try{ navigator.vibrate && navigator.vibrate(18); }catch(e){} } }}
            style={{...pill(vib===id),flex:"0 0 56px"}}>{l}</button>
        ))}
      </div>
    </div>
  );
}

/* ─── getAudioCtx: create once per anchor session, call on user gesture ─── */
function getAudioCtx(ref){
  try{
    if(ref.current && ref.current.state!=="closed") return ref.current;
    const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return null;
    ref.current=new AC();
  }catch(e){ return null; }
  return ref.current;
}

function unlockAudio(ref){
  const ctx=getAudioCtx(ref); if(!ctx) return;
  // Play a silent 1-sample buffer — the standard iOS Web Audio unlock pattern
  const buf=ctx.createBuffer(1,1,22050);
  const src=ctx.createBufferSource();
  src.buffer=buf; src.connect(ctx.destination); src.start(0);
  if(ctx.state==="suspended") ctx.resume();
}
function playGong(ctx){
  try{
    if(!ctx) return;
    const resume = ctx.state==="suspended" ? ctx.resume() : Promise.resolve();
    resume.then(()=>{
      const now=ctx.currentTime;
      const tone=(freq,amp,decay)=>{
        const o=ctx.createOscillator(); const g=ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.type="sine"; o.frequency.value=freq;
        g.gain.setValueAtTime(amp,now);
        g.gain.exponentialRampToValueAtTime(0.0001,now+decay);
        o.start(now); o.stop(now+decay+0.1);
      };
      tone(110, 0.55, 6.0);
      tone(220, 0.30, 4.0);
      tone(294, 0.20, 2.8);
      tone(440, 0.14, 1.8);
      tone(880, 0.07, 0.9);
    });
  }catch(e){}
}

function AnchorPortal({ sessionTitle="CULTIVATE", onClose, onDone, types, library, setLibrary, addType, startImmediately=true, skipReview=false, chTotalXP=0, chStats={}, activities=[], addActivity, deleteActivity, guidedSession=true, initialType="sitting", reflectUnlocked=false, unlockedPracticeTypes=[], unlocks={modifiers:true,pause:true,pin:true,practiceType:true,activities:true,centers:true}, guideCues=null, activeClassId=null, timerVisibility="reveal", initialActIds=[], requireCenter=false, classPractices=null, initialPractice=null }){
  const [phase,setPhase]       = useState("active");
  const [running,setRunning]   = useState(startImmediately);
  const [t,setT]               = useState(0);
  const [revealed,setRevealed] = useState(false);           // tap-to-reveal: briefly shown, then fades
  const revealTimerRef = useRef(null);
  useEffect(()=>()=>clearTimeout(revealTimerRef.current),[]);
  const revealTimer = () => {
    if(timerVisibility!=="reveal") return;
    setRevealed(true);
    clearTimeout(revealTimerRef.current);
    revealTimerRef.current = setTimeout(()=>setRevealed(false), 3200);
  };
  const showNumeral = timerVisibility==="visible" || (timerVisibility==="reveal" && revealed);
  /* Wall-clock anchoring: tRef.current is the true elapsed seconds at the start
     of the current "running" segment; runStartRef is when that segment began
     (Date.now()). Using real timestamps — not accumulated tick counts — means
     the timer self-corrects after the screen sleeps, the tab is backgrounded,
     or setInterval gets throttled, instead of silently falling behind. */
  const tBaseRef = useRef(0);
  const runStartRef = useRef(null);
  const [pType,setPType]       = useState(initialType);
  const [pPractice,setPPractice] = useState(initialPractice||initialType); // which picker entry: a base type, a Fundamental ("f:<id>"), or a custom type id
  const [tags,setTags]         = useState([]);
  const [refl,setRefl]         = useState("");
  const [pinSession,setPinSession] = useState(false);
  const [pinTag,setPinTag]     = useState("");
  const [dropdown,setDropdown] = useState(false);  // show dropdown panel
  const [adding,setAdding]     = useState(false);  // show new-type input inside dropdown
  const [newType,setNewType]   = useState("");
  const [awarenessLanding,setAwarenessLanding] = useState([]); // array of region ids
  const [feelOpen,setFeelOpen] = useState(false);
  const [activeActIds,setActiveActIds] = useState(()=>initialActIds.filter(id=>activities.some(a=>a.id===id)));
  /* Time-segmented multiplier tracking: every time an activity is toggled on
     or off, log the session's own elapsed-seconds value (t) — NOT Date.now().
     This must stay in the same unit as totalElapsed in weightedElapsedSeconds,
     or the weighting math produces astronomically wrong numbers (a stray
     wall-clock millisecond timestamp compared against a near-zero session
     cursor explodes into billions of "weighted seconds"). At session end this
     lets XP be weighted by which multiplier was actually active during which
     seconds — toggling Horse Stance on for 3 of a 9-minute Stand only
     multiplies those 3 minutes, not the whole session. */
  const multEventsRef = useRef(initialActIds.map(id=>({ts:0, id, on:true}))); // [{ts, id, on}]
  const toggleActivity = (id) => {
    setActiveActIds(p=>{
      const turningOn = !p.includes(id);
      multEventsRef.current.push({ts:t, id, on:turningOn});
      return turningOn ? [...p, id] : p.filter(x=>x!==id);
    });
  };
  const [actCounts,setActCounts] = useState({}); // { activityId: enteredCountString }
  const [actDrop,setActDrop]   = useState(false);
  const [creatingAct,setCreatingAct] = useState(false);
  const [newActName,setNewActName] = useState("");
  const [newActStat,setNewActStat] = useState("str");
  const [alarmSecs,setAlarmSecs]   = useState(null);
  const [alarmFired,setAlarmFired] = useState(false);
  const [alarmOpen,setAlarmOpen]   = useState(false);
  const [alarmInput,setAlarmInput] = useState("");
  const audioCtxRef = useRef(null); // pre-warmed on first user gesture

  const CORE = [{id:"sitting",label:"Sit"},{id:"standing",label:"Stand"},{id:"walking",label:"Walk"}];
  const isCore = id => CORE.some(c=>c.id===id);

  // All types available in the dropdown (built-in extras + unlocked class types + user-added)
  const CLASS_TYPE_DEFS = { train:{id:"train",label:"Train"}, restore:{id:"restore",label:"Restore"} };
  const classTypeRows = (unlockedPracticeTypes||[])
    .filter(id=>CLASS_TYPE_DEFS[id]).map(id=>CLASS_TYPE_DEFS[id]);
  const dropdownTypes = [
    ...EXTRA_TYPES,
    ...classTypeRows,
    ...types.filter(tp=>!isCore(tp.id) && !EXTRA_TYPES.some(e=>e.id===tp.id)),
  ];

  /* Picker entries: the active class's own practices (plus the player's custom
     ones), or the plain Sit/Stand/Walk set when no class list applies. */
  const customTypes = types.filter(tp=>!isCore(tp.id) && !EXTRA_TYPES.some(e=>e.id===tp.id));
  const practiceOptions = classPractices ? [...classPractices, ...customTypes.map(tp=>({id:tp.id,base:tp.id,label:tp.label}))]
                                         : [...CORE, ...dropdownTypes].map(tp=>({id:tp.id,base:tp.id,label:tp.label}));
  const curPractice = practiceOptions.find(o=>o.id===pPractice) || null;
  const curFund = curPractice?.fund || null;
  const pickPractice = (o) => { setPPractice(o.id); setPType(o.base); setDropdown(false); };
  /* If the class list doesn't include the remembered practice, land on its first entry. */
  useEffect(()=>{
    if(classPractices && !practiceOptions.some(o=>o.id===pPractice)){ const o=practiceOptions[0]; if(o){ setPPractice(o.id); setPType(o.base); } }
  },[classPractices]);
  const elapsed = Math.floor(t);
  const allTypes = [...CORE, ...dropdownTypes];
  const typeLabel = curPractice?.label || (allTypes.find(tp=>tp.id===pType)||CORE[0]).label;
  const dur = Math.max(1,Math.floor(elapsed/60));
  const weightedSecsLive = weightedElapsedSeconds(multEventsRef.current, t, activities);
  /* Counted reps/km: saving straight away (under a minute) earns their base XP,
     the same as a quick log from Daily; otherwise time decides, as always. */
  const countXPLive = activeActIds.reduce((tt,id)=>{ const a=activities.find(x=>x.id===id); const v=parseFloat(actCounts[id]); return tt + (a && a.unit!=="minutes" && v>0 ? logXP(a.unit||"reps", v) : 0); },0);
  const hasCounts = countXPLive>0;
  const xp = Math.max(Math.floor(weightedSecsLive / 10), countXPLive);  // time (1 XP per 10 weighted s) or counts, whichever is more
  /* Every activity is scoped to the practice type it was created/unlocked
     under — shows only when it matches the current session type, or is "any".
     Mastery-bonus activities (e.g. Cold Exposure) have the further condition
     that they only show while THEIR path is the player's active one — earned
     forever, but only usable while you're actually walking that path. */
  const activityVisible = (a) => {
    if(a.masteryBonus && a.bonusPath!==activeClassId) return false;
    if(curFund) return !!fundMatches(curFund, a);   // a Fundamental practice shows exactly its own activities
    if(a.practiceType==="core") return CORE.some(c=>c.id===pType);
    if(!a.practiceType || a.practiceType==="any") return true;
    return a.practiceType===pType;
  };
  const activeActivities = activities.filter(a=>activeActIds.includes(a.id) && activityVisible(a));
  const { sg } = rewards(pType, xp, activeActivities);
  const selectedIsExtra = !isCore(pType);

  const visibleActivities = activities.filter(activityVisible);

  /* Keep the screen awake while a session is actively running, so longer
     meditations aren't cut short by the device locking. Silently does nothing
     on browsers/contexts that don't support the Wake Lock API (e.g. some iOS
     PWA situations) — the wall-clock timer above still keeps time correctly
     even if the screen does sleep. */
  const wakeLockRef = useRef(null);
  useEffect(()=>{
    if(!running) return;
    let active=true;
    const requestLock = async () => {
      try{
        if("wakeLock" in navigator){
          wakeLockRef.current = await navigator.wakeLock.request("screen");
        }
      }catch(e){ /* not supported / denied — fail silently, timer still tracks real time */ }
    };
    requestLock();
    const onVis = () => { if(active && document.visibilityState==="visible" && !wakeLockRef.current) requestLock(); };
    document.addEventListener("visibilitychange", onVis);
    return ()=>{
      active=false;
      document.removeEventListener("visibilitychange", onVis);
      try{ wakeLockRef.current?.release?.(); }catch(e){}
      wakeLockRef.current=null;
    };
  },[running]);

  useEffect(()=>{
    if(!running) return;
    runStartRef.current = Date.now();
    const tick = () => {
      const realElapsed = tBaseRef.current + (Date.now()-runStartRef.current)/1000;
      setT(realElapsed);
    };
    tick();
    const id=setInterval(tick,250);
    /* Catch up immediately the moment the tab/screen becomes visible again —
       don't wait for the next throttled interval tick. */
    const onVis = () => { if(document.visibilityState==="visible") tick(); };
    document.addEventListener("visibilitychange", onVis);
    return ()=>{
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      // bank the real elapsed time so the next run-segment continues from here
      tBaseRef.current = tBaseRef.current + (Date.now()-runStartRef.current)/1000;
    };
  },[running]);

  /* Alarm: fire gong + pause when elapsed reaches target */
  useEffect(()=>{
    if(!alarmSecs||alarmFired) return;
    if(elapsed>=alarmSecs){ setAlarmFired(true); setRunning(false); playGong(audioCtxRef.current); }
  },[elapsed]);

  const finish = () => {
    /* The save/review screen always shows, regardless of duration — a
       session under 10s is real and saves like any other, it simply won't
       read as having "established the anchor" if that's still pending
       (see the review screen below). No forced minimum, no blocked exit. */
    setRunning(false);
    if(skipReview) onDone({quickAnchor:true,elapsed}); else setPhase("review");
  };
  const ret = () => {
    const loggedCounts = {};
    activeActivities.forEach(act=>{
      if(act.unit==="minutes"){
        // duration-based activities log the session's real elapsed time automatically
        const mins = elapsed/60;
        if(mins>0) loggedCounts[act.id]=mins;
      } else {
        const v = parseFloat(actCounts[act.id]);
        if(!isNaN(v) && v>0) loggedCounts[act.id]=v;
      }
    });
    const weightedElapsed = weightedElapsedSeconds(multEventsRef.current, t, activities);
    onDone({type:typeLabel,typeId:pType,duration:dur,elapsed,weightedElapsed,activeActivities,tags,reflection:refl,pinSession,pinTag,awarenessLanding,loggedCounts});
  };
  const submitNew = () => {
    const nt=newType.trim(); if(!nt) return;
    const id=addType(nt); setPType(id); setPPractice(id); setDropdown(false); setAdding(false); setNewType("");
  };
  const pickExtra = (id) => { setPType(id); setPPractice(id); setDropdown(false); };

  return (
    <div style={{position:"absolute",top:0,left:0,width:"100%",height:"100%",background:`radial-gradient(ellipse at 50% 30%, ${C.surf2} 0%, ${C.bg} 65%), linear-gradient(${C.bg2},${C.bg})`,zIndex:300,display:"flex",flexDirection:"column"}}>

      {phase==="active" && <>
        {/* Click-outside backdrop — closes the practice/activity picker if either is open */}
        {(dropdown||actDrop) && (
          <div onClick={()=>{setDropdown(false);setActDrop(false);}}
            style={{position:"absolute",top:0,left:0,width:"100%",height:"100%",zIndex:9,background:"transparent"}}/>
        )}
        {/* Scrollable content */}
        <div style={{flex:1,overflowY:"auto",paddingBottom:"110px"}}>
          <div style={{padding:"18px 22px 0",flexShrink:0}}>
            <span style={{...dsp("11px",C.sage,400,"0.22em")}}>{sessionTitle}</span>
          </div>
          {unlocks.modifiers && (
            <div style={{textAlign:"center",padding:"20px 0 4px"}}>
              <span style={{...dsp("15px",C.cream,400,"0.14em")}}>Align <span style={{color:C.gold}}>·</span> Relax <span style={{color:C.gold}}>·</span> Breathe</span>
            </div>
          )}
          <div style={{display:"flex",justifyContent:"center",padding:"10px 0 2px"}}>
            <SpiralCircle t={t} running={running} tappable={timerVisibility==="reveal"} onTap={revealTimer}/>
          </div>

          {/* Guided arrival cues — first-session guide text replaces the normal cues */}
          {guideCues ? (()=>{
            const cue = guideCues.find(c=>elapsed>=c.s && (c.e==null || elapsed<c.e)) || guideCues[guideCues.length-1];
            return (
              <div style={{textAlign:"center",padding:"14px 26px 10px",minHeight:"44px"}}>
                <span key={cue.s} style={{...body("15px",cue.gold?C.goldB:C.cream),fontStyle:"italic",lineHeight:"1.8",display:"block",animation:"fadeRise 1.2s ease both"}}>{cue.text}</span>
              </div>
            );
          })() : guidedSession && running && (()=>{
            const CUES=[
              {s:0,  e:9,  text:"Feel the weight of the body."},
              {s:9,  e:18, text:"Let the crown rise."},
              {s:18, e:27, text:"Find the breath."},
            ];
            if(dur) CUES.push({s:dur*60-10, e:dur*60-1, text:"Carry this with you."});
            const cue = CUES.find(c=>elapsed>=c.s && elapsed<c.e);
            return (
              <div style={{textAlign:"center",padding:"4px 30px 10px",minHeight:"44px",pointerEvents:"none"}}>
                {cue && <span key={cue.s} style={{...body("15px",C.cream),fontStyle:"italic",lineHeight:"1.8",display:"block",animation:"fadeRise 1.2s ease both"}}>{cue.text}</span>}
              </div>
            );
          })()}

          {unlocks.pause && (
          <div style={{textAlign:"center"}}>
            {/* Alarm bell — always visible regardless of timer-visibility
                setting; a self-set alarm is a real question being answered,
                not idle clock-watching. Dimmed slightly since it now stands
                alone rather than sharing a row. */}
            <div style={{display:"flex",justifyContent:"center",marginBottom:"10px"}}>
              <button onClick={()=>{ setAlarmOpen(v=>!v); unlockAudio(audioCtxRef); }} title="Set alarm" style={{display:"flex",flexDirection:"column",alignItems:"center",gap:"2px",background:"none",border:"none",cursor:"pointer",padding:"4px",opacity:alarmOpen?0.7:0.49}}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M12 22c1.1 0 2-.9 2-2h-4a2 2 0 002 2z" fill={alarmFired?C.gold:alarmSecs?C.sageB:C.muted}/>
                  <path d="M18 16v-5a6 6 0 00-5-5.91V4a1 1 0 00-2 0v1.09A6 6 0 006 11v5l-2 2v1h16v-1l-2-2z" fill={alarmFired?C.gold:alarmSecs?C.sageB:C.muted} opacity={alarmFired?"1":"0.85"}/>
                  {alarmFired&&<circle cx="18" cy="6" r="4" fill={C.gold}/>}
                </svg>
                {alarmSecs&&!alarmFired&&<span style={{...body("8px",C.sageB),lineHeight:1}}>{sec(alarmSecs)}</span>}
                {alarmFired&&<span style={{...body("8px",C.gold),lineHeight:1}}>✓</span>}
              </button>
            </div>
            {/* Elapsed numeral — now sits under the bell. Ambient time is
                always felt in the spiral's own glow and turning line; the
                exact number only surfaces per the chosen visibility mode. */}
            <div style={{...dsp("15px",C.cream,400,"0.08em"),minHeight:"20px",
              fontVariantNumeric:"tabular-nums",opacity:showNumeral?0.5:0,transition:"opacity 0.45s ease"}}>
              {sec(elapsed)}
            </div>

            {/* Alarm fired banner */}
            {alarmFired&&(
              <div style={{margin:"6px auto 0",display:"inline-flex",alignItems:"center",gap:"6px",padding:"4px 12px",background:`rgba(${C.goldRGB},0.12)`,border:`0.5px solid ${C.goldDim}`,borderRadius:"4px"}}>
                <span style={{...body("10px",C.gold),fontStyle:"italic"}}>Timer reached — gong sounded</span>
              </div>
            )}

            {/* Alarm picker */}
            {alarmOpen&&(
              <div style={{margin:"12px auto 0",padding:"12px 14px",background:C.surf,border:`0.5px solid ${C.bord}`,borderRadius:"8px",maxWidth:"260px"}}>
                <div style={{...dsp("8px",C.muted,400,"0.14em"),marginBottom:"10px"}}>SET ALARM</div>
                {/* Quick presets */}
                <div style={{display:"flex",gap:"6px",justifyContent:"center",flexWrap:"wrap",marginBottom:"10px"}}>
                  {[5,10,15,20,30,45].map(m=>{
                    const active=alarmSecs===m*60;
                    return (
                      <button key={m} onClick={()=>{setAlarmSecs(m*60);setAlarmFired(false);setAlarmOpen(false);}}
                        style={{padding:"5px 10px",background:active?`rgba(${C.sageRGB},0.18)`:`rgba(${C.sageRGB},0.06)`,border:`0.5px solid ${active?C.sageB:C.bord}`,borderRadius:"4px",cursor:"pointer",...body("12px",active?C.sageB:C.muted)}}>
                        {m}m
                      </button>
                    );
                  })}
                </div>
                {/* Custom minutes input */}
                <div style={{display:"flex",gap:"6px",alignItems:"center",justifyContent:"center"}}>
                  <input type="number" min="1" max="180" placeholder="min" value={alarmInput}
                    onChange={e=>setAlarmInput(e.target.value)}
                    onKeyDown={e=>{if(e.key==="Enter"){const m=parseInt(alarmInput);if(m>0){setAlarmSecs(m*60);setAlarmFired(false);setAlarmInput("");setAlarmOpen(false);}}}}
                    style={{width:"64px",padding:"5px 8px",background:C.bg,border:`0.5px solid ${C.bord}`,borderRadius:"4px",color:C.cream,fontSize:"13px",textAlign:"center",outline:"none"}}/>
                  <button onClick={()=>{const m=parseInt(alarmInput);if(m>0){setAlarmSecs(m*60);setAlarmFired(false);setAlarmInput("");setAlarmOpen(false);}}}
                    style={{padding:"5px 10px",background:`rgba(${C.sageRGB},0.1)`,border:`0.5px solid ${C.sageB}`,borderRadius:"4px",cursor:"pointer",...body("11px",C.sageB)}}>
                    Set
                  </button>
                  {alarmSecs&&(
                    <button onClick={()=>{setAlarmSecs(null);setAlarmFired(false);setAlarmInput("");setAlarmOpen(false);}}
                      style={{padding:"5px 8px",background:"none",border:`0.5px solid ${C.bord}`,borderRadius:"4px",cursor:"pointer",...body("11px",C.dim)}}>
                      Clear
                    </button>
                  )}
                  <button onClick={()=>{unlockAudio(audioCtxRef);playGong(audioCtxRef.current);}}
                    style={{padding:"5px 8px",background:"none",border:`0.5px solid ${C.bord}`,borderRadius:"4px",cursor:"pointer",...body("11px",C.dim)}} title="Test gong sound">
                    🔔 Test
                  </button>
                </div>
              </div>
            )}
          </div>
          )}

          {/* Session type — SL style */}
          {unlocks.practiceType && (
          <div style={{padding:"26px 22px 0"}}>
            <SL title="Practice" right={
              <div style={{position:"relative"}}>
                <button onClick={()=>setDropdown(d=>!d)} style={{display:"flex",alignItems:"center",gap:"7px",padding:"3px 10px",background:dropdown?`rgba(${C.sageRGB},0.1)`:"transparent",border:`0.5px solid ${dropdown?C.sageB:C.bord}`,borderRadius:"4px",cursor:"pointer",transition:"all .18s"}}>
                  <span style={{...body("12px",C.cream)}}>{typeLabel}</span>
                  <span style={{color:C.muted,fontSize:"9px"}}>{dropdown?"▲":"▼"}</span>
                </button>
                {dropdown && (
                  <div style={{position:"absolute",top:"100%",right:0,minWidth:"160px",background:C.surf2,border:`0.5px solid ${C.sageB}`,borderRadius:"8px",zIndex:10,padding:"6px 0",boxShadow:`0 8px 24px rgba(0,0,0,0.5)`,marginTop:"6px"}}>
                    {practiceOptions.map(tp=>(
                      <button key={tp.id} onClick={()=>pickPractice(tp)} style={{width:"100%",display:"flex",alignItems:"center",gap:"10px",padding:"10px 14px",background:pPractice===tp.id?`rgba(${C.sageRGB},0.1)`:"transparent",border:"none",cursor:"pointer",textAlign:"left"}}>
                        <span style={{...body("13px",pPractice===tp.id?C.cream:C.txt)}}>{tp.label}</span>
                      </button>
                    ))}
                    <div style={{height:"0.5px",background:C.bord,margin:"6px 0"}}/>
                    {adding ? (
                      <div style={{padding:"8px 14px",display:"flex",gap:"8px",alignItems:"center"}}>
                        <input autoFocus value={newType} onChange={e=>setNewType(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")submitNew();if(e.key==="Escape"){setAdding(false);setNewType("");}}} placeholder="Practice name…" style={{flex:1,background:"transparent",border:"none",borderBottom:`0.5px solid ${C.sageB}`,color:C.txt,...body("13px"),outline:"none",padding:"2px 0",caretColor:C.sageB}}/>
                        <button onClick={submitNew} style={{background:"none",border:`0.5px solid ${C.sageB}`,color:C.sageB,cursor:"pointer",padding:"2px 8px",borderRadius:"3px",fontSize:"11px"}}>Add</button>
                        <button onClick={()=>{setAdding(false);setNewType("");}} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:"15px",lineHeight:1}}>×</button>
                      </div>
                    ) : (
                      <button onClick={()=>setAdding(true)} style={{width:"100%",display:"flex",alignItems:"center",gap:"10px",padding:"10px 14px",background:"transparent",border:"none",cursor:"pointer"}}>
                        <span style={{color:C.muted,fontSize:"16px",lineHeight:1}}>+</span>
                        <span style={{...body("13px",C.muted)}}>Add practice…</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            }/>
          </div>
          )}

          {/* Activities dropdown */}
          {unlocks.activities && (
          <div style={{padding:"20px 22px 0"}}>
            <SL title="Activities" right={
              <div style={{position:"relative"}}>
                <button onClick={()=>{setActDrop(d=>!d);setCreatingAct(false);}} style={{display:"flex",alignItems:"center",padding:"3px 10px",background:actDrop?`rgba(${C.sageRGB},0.1)`:"transparent",border:`0.5px solid ${actDrop?C.sageB:C.bord}`,borderRadius:"4px",cursor:"pointer",transition:"all .18s"}}>
                  <span style={{color:C.muted,fontSize:"9px"}}>{actDrop?"▲":"▼"}</span>
                </button>
                {actDrop && (
                  <div style={{position:"absolute",bottom:"100%",right:0,minWidth:"200px",background:C.surf2,border:`0.5px solid ${C.sageB}`,borderRadius:"8px",zIndex:50,padding:"6px 0",boxShadow:`0 8px 24px rgba(0,0,0,0.5)`,marginBottom:"6px",maxHeight:"240px",overflowY:"auto"}}>
                    {visibleActivities.length===0 && !creatingAct && <div style={{...body("12px",C.dim),padding:"10px 14px",fontStyle:"italic"}}>No activities for this practice</div>}
                    {visibleActivities.map(act=>{
                      const sc=AC(STAT_COLORS[act.stat])||C.sageB;
                      const isActive=activeActIds.includes(act.id);
                      return (
                        <div key={act.id} style={{display:"flex",alignItems:"center",padding:"8px 14px",gap:"8px",background:isActive?`rgba(${C.sageRGB},0.08)`:"transparent"}}>
                          <button onClick={()=>toggleActivity(act.id)} style={{flex:1,display:"flex",alignItems:"center",gap:"8px",background:"none",border:"none",cursor:"pointer",textAlign:"left"}}>
                            <span style={{...body("13px",isActive?C.cream:C.txt)}}>{act.name}</span>
                            {act.stat ? <span style={{fontSize:"9px",color:sc,background:sc+"22",border:`0.5px solid ${sc}55`,padding:"1px 5px",borderRadius:"4px",fontFamily:"Cinzel,serif",letterSpacing:"0.06em"}}>{act.stat.toUpperCase()}</span>
                              : act.practice ? <span style={{...body("11px",C.dim),fontStyle:"italic"}}>{act.value}</span> : null}
                          </button>
                          {!act.practice && <button onClick={()=>deleteActivity(act.id)} style={{background:"none",border:"none",color:C.dim,cursor:"pointer",fontSize:"15px",lineHeight:1,padding:"0 2px"}}>×</button>}
                        </div>
                      );
                    })}
                    <div style={{height:"0.5px",background:C.bord,margin:"4px 0"}}/>
                    {creatingAct ? (
                      <div style={{padding:"8px 14px"}}>
                        <input autoFocus value={newActName} onChange={e=>setNewActName(e.target.value)} onKeyDown={e=>{if(e.key==="Escape"){setCreatingAct(false);setNewActName("");}}} placeholder="Activity name…" style={{width:"100%",background:"transparent",border:"none",borderBottom:`0.5px solid ${C.sageB}`,color:C.txt,...body("13px"),outline:"none",caretColor:C.sageB,marginBottom:"8px",boxSizing:"border-box"}}/>
                        <div style={{...body("10px",C.muted),marginBottom:"5px"}}>Stat:</div>
                        <div style={{display:"flex",flexWrap:"wrap",gap:"4px",marginBottom:"8px"}}>
                          {STATS.map(({k,s})=>{const sc=AC(STAT_COLORS[k])||C.sageB;const on=newActStat===k;return(
                            <button key={k} onClick={()=>setNewActStat(k)} style={{fontSize:"9px",fontFamily:"Cinzel,serif",letterSpacing:"0.06em",color:on?sc:C.muted,background:on?sc+"22":"transparent",border:`0.5px solid ${on?sc:C.bord}`,padding:"2px 7px",borderRadius:"4px",cursor:"pointer"}}>{s}</button>
                          );})}
                        </div>
                        <div style={{display:"flex",gap:"6px"}}>
                          <button onClick={()=>{if(newActName.trim()){addActivity(newActName.trim(),newActStat,pType,curFund?curFund.id:undefined);}setCreatingAct(false);setNewActName("");setNewActStat("str");}} style={{flex:1,padding:"5px",background:`rgba(${C.sageRGB},0.1)`,border:`0.5px solid ${C.sageB}`,borderRadius:"4px",cursor:"pointer",...dsp("9px",C.sageB,400,"0.1em")}}>SAVE</button>
                          <button onClick={()=>{setCreatingAct(false);setNewActName("");setNewActStat("str");}} style={{padding:"5px 10px",background:"transparent",border:`0.5px solid ${C.bord}`,borderRadius:"4px",cursor:"pointer",...dsp("9px",C.muted,400,"0.1em")}}>✕</button>
                        </div>
                      </div>
                    ) : (
                      <button onClick={()=>setCreatingAct(true)} style={{width:"100%",display:"flex",alignItems:"center",gap:"8px",padding:"8px 14px",background:"transparent",border:"none",cursor:"pointer"}}>
                        <span style={{color:C.muted,fontSize:"14px",lineHeight:1}}>+</span>
                        <span style={{...body("12px",C.muted)}}>New activity…</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            }/>
            {/* Active activity chips */}
            {activeActIds.length>0 && (
              <div style={{display:"flex",flexWrap:"wrap",gap:"5px",marginTop:"8px"}}>
                {activeActIds.map(id=>{
                  const act=activities.find(a=>a.id===id);
                  if(!act) return null;
                  const sc=AC(STAT_COLORS[act.stat])||C.sageB;
                  return (<span key={id} onClick={()=>toggleActivity(id)} style={{fontSize:"11px",color:sc,background:sc+"18",border:`0.5px solid ${sc}55`,padding:"2px 9px",borderRadius:"8px",cursor:"pointer"}}>{act.name} ×</span>);
                })}
              </div>
            )}
            {/* Count rows for target-tracked activities: + | count | +10
                (duration-based/minutes activities auto-log from session time
                and surface their progress on the review screen instead, where
                it's read rather than glanced at mid-practice; only reps/km
                need real-time +/-10 interaction here, during the session) */}
            {activeActIds.map(id=>{
              const act=activities.find(a=>a.id===id);
              if(!act || (!act.target && !act.fundamental && !act.practice && !act.category)) return null;
              const sc=AC(STAT_COLORS[act.stat])||C.sageB;
              if(act.unit==="minutes") return null;
              const entered = actCounts[id]??0;
              const bump=(n)=>setActCounts(p=>({...p,[id]:Math.max(0,(parseInt(p[id])||0)+n)}));
              return (
                <div key={"cnt_"+id} style={{display:"flex",alignItems:"center",gap:"10px",marginTop:"10px"}}>
                  <span style={{...body("13px",C.cream),flex:1}}>{act.name}</span>
                  <button onClick={()=>bump(1)} style={{width:"30px",height:"30px",borderRadius:"6px",background:sc+"18",border:`0.5px solid ${sc}66`,color:sc,fontSize:"16px",lineHeight:"1",cursor:"pointer"}}>+</button>
                  <span style={{minWidth:"34px",textAlign:"center",...body("15px",C.cream)}}>{entered}</span>
                  <button onClick={()=>bump(10)} style={{minWidth:"40px",height:"30px",borderRadius:"6px",background:sc+"18",border:`0.5px solid ${sc}66`,color:sc,fontSize:"12px",lineHeight:"1",cursor:"pointer",padding:"0 6px"}}>+10</button>
                </div>
              );
            })}
          </div>
          )}
        </div>

        {/* ASCEND — absolute at bottom, same position as nav anchor button */}
        <button onClick={finish} style={{position:"absolute",bottom:"-7px",left:"50%",transform:"translateX(-50%)",zIndex:10,border:"none",background:"none",cursor:"pointer",padding:0,display:"flex",flexDirection:"column",alignItems:"center",gap:"4px",filter:`drop-shadow(0 0 14px rgba(201,168,76,0.65))`}}>
          <svg width="82" height="103" viewBox="0 0 70 88" style={{display:"block",overflow:"visible"}}>
            <g transform="translate(-75.69,-134.59) scale(1.0632)">
              <path d={ASCEND_D} fill={C.gold} stroke="none"/>
            </g>
            <text x="35" y="75" textAnchor="middle" fontSize="8" fill={C.sage} fontFamily="Cinzel,serif" letterSpacing="1.5">ASCEND</text>
          </svg>
        </button>

      </>}

      {phase==="review" && <>
        <div style={{padding:"18px 22px",display:"flex",justifyContent:"flex-end",flexShrink:0}}>
          <button onClick={onClose} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",...body("13px",C.muted)}}>Close</button>
        </div>
        <div style={{flex:1,padding:"0 28px 110px",textAlign:"center",overflowY:"auto"}}>
          <div style={{...dsp("19px",C.cream,400,"0.08em"),marginBottom:"4px"}}>Session Complete</div>
          <div style={{...dsp("30px",C.goldB,400,"0.04em")}}>{sec(elapsed)}</div>
          <div style={{...body("11px",C.muted),marginBottom:"10px"}}>{typeLabel} · Total Time</div>
          <div style={{display:"flex",flexWrap:"wrap",gap:"5px",justifyContent:"center",marginBottom:"22px"}}>
            <span style={{fontSize:"11px",color:C.gold,background:C.goldFt,border:`0.5px solid ${C.goldDim}`,padding:"2px 9px",borderRadius:"10px"}}>+{xp} XP</span>
            {(()=>{const lvBefore=presenceLevelFromXP(chTotalXP),lvAfter=presenceLevelFromXP(chTotalXP+xp);return lvAfter>lvBefore?(
              <span style={{fontSize:"11px",color:"#7fb3e8",background:"rgba(100,160,220,0.12)",border:"0.5px solid rgba(100,160,220,0.4)",padding:"2px 9px",borderRadius:"10px"}}>LEVEL UP! → {lvAfter}</span>
            ):null;})()}
            {Object.entries(applyAwarenessSiphon(sg, awarenessLanding)).map(([k,v])=>{
              const sc=AC(STAT_COLORS[k])||C.sageB;
              const gain=levelFromTotalXP((chStats[k]||0)+v)-levelFromTotalXP(chStats[k]||0);
              if(gain<=0) return null;
              return (<span key={k} style={{fontSize:"11px",color:sc,background:sc+"22",border:`0.5px solid ${sc}88`,padding:"2px 9px",borderRadius:"10px",textTransform:"capitalize"}}>{k.toUpperCase()} +{gain}</span>);
            }).filter(Boolean)}
          </div>

          {xp<=0 && (
            <div style={{textAlign:"left",background:INK(0.03),border:`0.5px solid ${C.bord}`,borderRadius:"6px",padding:"11px 14px",marginBottom:"22px",opacity:0.7}}>
              <div style={{...body("13px",C.cream),fontStyle:"italic",lineHeight:"1.65"}}>
                This practice was too brief to establish the anchor.<br/>Spend a little longer before ending the session.
              </div>
            </div>
          )}

          {/* What this session counted toward — moved here from the active
              screen, since this is the moment for reading information, not
              mid-practice. Cumulative activities show lifetime count + this
              session; singleSession activities (Sage's Observe quests) show
              only this sitting, since lifetime count never applies to them. */}
          {activeActivities.filter(a=>a.target).length>0 && (
            <div style={{textAlign:"left",marginBottom:"22px"}}>
              {activeActivities.filter(a=>a.target).map(act=>{
                const sc=AC(STAT_COLORS[act.stat])||C.sageB;
                let current, suffix="";
                if(act.unit==="minutes"){
                  current = act.singleSession ? elapsed/60 : (act.count||0)+elapsed/60;
                  suffix = act.singleSession ? " · this sitting" : "";
                } else {
                  const entered = parseFloat(actCounts[act.id])||0;
                  current = (act.count||0) + entered;
                }
                const display = act.unit==="minutes" ? current.toFixed(1) : current.toFixed(0);
                const pct = Math.min(100, Math.round(current/act.target*100));
                const willComplete = current >= act.target;
                return (
                  <div key={act.id} style={{marginBottom:"10px"}}>
                    <div style={{display:"flex",justifyContent:"space-between",...body("12px",willComplete?C.cream:C.muted),marginBottom:"4px"}}>
                      <span>{act.name}{suffix}</span><span>{display}/{act.target} {act.unit||""}{willComplete?" ✓":""}</span>
                    </div>
                    <div style={{height:"4px",background:C.bord,borderRadius:"2px",overflow:"hidden"}}>
                      <div style={{height:"100%",width:`${pct}%`,background:willComplete?C.sageB:sc,transition:"width .3s"}}/>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {unlocks.centers && (
          <div style={{textAlign:"left",marginBottom:"22px"}}>
            <div style={{...dsp("9px",C.muted,400,"0.18em"),marginBottom:"11px"}}>WHERE DID AWARENESS LAND?</div>
            {/* Row 1 — the three centers */}
            <div style={{display:"flex",gap:"5px",marginBottom:"5px"}}>
              {[
                {k:"belly",  label:"Belly",  stat:"vit"},
                {k:"chest",  label:"Chest",  stat:"hrt"},
                {k:"head",   label:"Head",   stat:"wis"},
              ].map(({k,label,stat})=>{
                const sc=AC(STAT_COLORS[stat])||C.sageB;
                const on=awarenessLanding.includes(k);
                return (
                  <button key={k} onClick={()=>setAwarenessLanding(p=>p.includes(k)?p.filter(x=>x!==k):[...p,k])}
                    style={{flex:1,padding:"7px 2px",borderRadius:"5px",border:`0.5px solid ${on?sc:C.muted}`,background:on?sc+"22":INK(0.04),cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",transition:"all .15s"}}>
                    <span style={{fontSize:"8px",fontFamily:"Cinzel,serif",letterSpacing:"0.04em",color:on?sc:C.cream}}>{label.toUpperCase()}</span>
                  </button>
                );
              })}
            </div>
            {/* Row 2 — the four sub-regions */}
            <div style={{display:"flex",gap:"5px"}}>
              {[
                {k:"root",         label:"Ground", stat:"str"},
                {k:"solar_plexus", label:"Solar",  stat:"wil"},
                {k:"throat",       label:"Throat", stat:"voi"},
                {k:"top",          label:"Crown",  stat:"ali"},
              ].map(({k,label,stat})=>{
                const sc=AC(STAT_COLORS[stat])||C.sageB;
                const on=awarenessLanding.includes(k);
                return (
                  <button key={k} onClick={()=>setAwarenessLanding(p=>p.includes(k)?p.filter(x=>x!==k):[...p,k])}
                    style={{flex:1,padding:"7px 2px",borderRadius:"5px",border:`0.5px solid ${on?sc:C.muted}`,background:on?sc+"22":INK(0.04),cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",transition:"all .15s"}}>
                    <span style={{fontSize:"8px",fontFamily:"Cinzel,serif",letterSpacing:"0.04em",color:on?sc:C.cream}}>{label.toUpperCase()}</span>
                  </button>
                );
              })}
            </div>
            {requireCenter && (typeof requireCenter==="object" ? !requireCenter.ids.every(c=>awarenessLanding.includes(c)) : awarenessLanding.length===0) && <div style={{...body("10px",C.gold),fontStyle:"italic",marginTop:"7px",textAlign:"center"}}>{typeof requireCenter==="object" ? requireCenter.msg : "Select the center you focused on to complete this trial step."}</div>}
            {awarenessLanding.length>0&&<div style={{...body("10px",C.dim),fontStyle:"italic",marginTop:"7px",textAlign:"center"}}>{Math.round(awarenessRedirectFraction(awarenessLanding.length)*100)}% redirected to {awarenessLanding.length===1?awarenessLanding[0]:`${awarenessLanding.length} centers`}</div>}
          </div>
          )}

          {reflectUnlocked && (
          <div style={{textAlign:"left",marginBottom:"16px"}}>
            <div style={{...dsp("9px",C.muted,400,"0.18em"),marginBottom:"8px"}}>REFLECT</div>
            <textarea value={refl} onChange={e=>setRefl(e.target.value)} placeholder="What did you notice?" rows={2} style={{width:"100%",background:C.surf,border:`0.5px solid ${C.bord}`,borderRadius:"6px",color:C.txt,...body("14px"),padding:"10px",resize:"none",boxSizing:"border-box",outline:"none",lineHeight:"1.6",caretColor:C.sageB}}/>
          </div>
          )}

          {unlocks.pin && (elapsed>=10 || hasCounts) && (<>
          <button
            onClick={()=>setPinSession(p=>!p)}
            style={{width:"100%",display:"flex",alignItems:"center",gap:"12px",padding:"11px 14px",background:pinSession?`rgba(${C.sageRGB},0.08)`:"transparent",border:`0.5px solid ${pinSession?C.sageB:C.bord}`,borderRadius:"6px",cursor:"pointer",marginBottom:pinSession?"10px":"0",transition:"all .2s",textAlign:"left"}}
          >
            <div style={{width:"16px",height:"16px",borderRadius:"3px",border:`1px solid ${pinSession?C.sageB:C.dim}`,background:pinSession?`rgba(${C.sageRGB},0.2)`:"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all .2s"}}>
              {pinSession && <span style={{color:C.sageB,fontSize:"11px",lineHeight:1}}>✓</span>}
            </div>
            <div style={{textAlign:"left"}}>
              <div style={{...body("13px",pinSession?C.cream:C.muted)}}>Pin this session on the map</div>
              {!pinSession && <div style={{...body("11px",C.dim),fontStyle:"italic"}}>Mark where you anchored</div>}
            </div>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{marginLeft:"auto",flexShrink:0}}>
              <circle cx="7" cy="6" r="3.5" stroke={pinSession?C.sageB:C.dim} strokeWidth="1"/>
              <path d="M7 9.5 L7 13" stroke={pinSession?C.sageB:C.dim} strokeWidth="1" strokeLinecap="round"/>
            </svg>
          </button>

          {pinSession && (
            <div style={{marginTop:"10px"}}>
              <input
                value={pinTag}
                onChange={e=>setPinTag(e.target.value)}
                placeholder="Tag this place… (optional)"
                style={{width:"100%",background:"transparent",border:"none",borderBottom:`0.5px solid ${C.bord}`,color:C.txt,...body("13px"),outline:"none",padding:"6px 0",caretColor:C.sageB,boxSizing:"border-box"}}
              />
              <div style={{...body("11px",C.dim),fontStyle:"italic",marginTop:"5px"}}>e.g. nature spot, meditation cushion, rooftop…</div>
            </div>
          )}
          </>)}
        </div>

        {/* SAVE — only appears once the session is long enough to actually
            save something real. Under 10s, RESUME/DISCARD below are the
            only options — no dead end, just no premature save. */}
        {(elapsed>=10 || hasCounts) && (
        <button onClick={ret} style={{position:"absolute",bottom:"-7px",left:"50%",transform:"translateX(-50%)",zIndex:10,border:"none",background:"none",cursor:"pointer",padding:0,filter:`drop-shadow(0 0 14px rgba(201,168,76,0.5))`}}>
          <svg width="82" height="103" viewBox="0 0 70 88" style={{display:"block"}}>
            <circle cx="35" cy="30" r="28" fill={C.surf}/>
            <circle cx="35" cy="30" r="28" fill="none" stroke={C.gold} strokeWidth="1.4"/>
            <text x="35" y="34" textAnchor="middle" fontSize="12" fill={C.gold} fontFamily="Cinzel,serif" letterSpacing="1">SAVE</text>
          </svg>
        </button>
        )}

        {/* RESUME — back to active; DISCARD — close without saving */}
        <button onClick={()=>{setPhase("active");setRunning(true);}} style={{position:"absolute",bottom:"12px",left:"12%",transform:"translateX(-50%)",zIndex:10,background:"none",border:"none",cursor:"pointer",padding:"4px 6px",...dsp("8px",C.muted,400,"0.14em")}}>RESUME</button>
        <button onClick={onClose} style={{position:"absolute",bottom:"12px",right:"12%",transform:"translateX(50%)",zIndex:10,background:"none",border:"none",cursor:"pointer",padding:"4px 6px",...dsp("8px",C.muted,400,"0.14em")}}>DISCARD</button>

      </>}
    </div>
  );
}

/* ── CULTIVATION SUMMARY ─────────────────────────────────────────────────── */
function getCultivationSummary(stats){
  const defs=[
    {k:'vit', hi:'Strong Vitality',      lo:'Awakening Presence',  title:'The Seeker'},
    {k:'str', hi:'Deep Roots',           lo:'Taking Root',          title:'The Root'},
    {k:'ali', hi:'Deeply Aligned',        lo:'Seeking Alignment',    title:'The Scholar'},
    {k:'wil', hi:'Focused Will',         lo:'Cultivating Will',     title:'The Builder'},
    {k:'wis', hi:'Refined Perception',   lo:'Opening to Clarity',   title:'The Sensitive'},
    {k:'hrt', hi:'Open Heart',           lo:'Opening the Heart',    title:'The Heart'},
    {k:'voi', hi:'Authentic Voice',      lo:'Finding Voice',        title:'The Voice'},
  ];
  const sorted=[...defs].sort((a,b)=>(stats[b.k]||0)-(stats[a.k]||0));
  const top=sorted[0], second=sorted[1], bottom=sorted[sorted.length-1];
  const lines=[];
  lines.push((stats[top.k]||0)>=55 ? top.hi+'.' : 'Developing '+top.title.replace('The ','')+'.');
  lines.push((stats[second.k]||0)>=45 ? second.hi+'.' : second.lo+'.');
  if((stats[bottom.k]||0)<35) lines.push(bottom.lo+'.');
  return { title:top.title, lines };
}

/* ── EMBODIMENT SILHOUETTE ───────────────────────────────────────────────── */
/* Which three capacities build each center (as the figure draws them). */
const CENTER_STATS = { Wisdom:["voi","wis","ali"], Heart:["wil","hrt","voi"], Vitality:["str","vit","wil"] };
const CENTER_RGB   = { Wisdom:"167,199,231", Heart:"111,168,122", Vitality:"212,185,106" };
/* Capacity XP gained inside a window, from the stat gains each session recorded.
   (Journal and Tend XP are not in sessions, so they only count toward lifetime.) */
function periodStatXP(sessions=[], days){
  const d=new Date(); d.setDate(d.getDate()-(days-1)); const from=localDateStr(d);
  const out={};
  (sessions||[]).forEach(x=>{ if((sessionDay(x)||"")<from) return; Object.entries(x.sg||{}).forEach(([k,v])=>{ out[k]=(out[k]||0)+(+v||0); }); });
  return out;
}

function EmbodimentSilhouette({ stats, totalXP=0, selected=null, onSelect=null }){
  const pv = k => clamp(levelFromTotalXP(stats[k]||0), 1, 100) / 100;
  // Each center brightness = average of its three contributing stats
  const presB  = (pv('str') + pv('vit') + pv('wil')) / 3;
  const heartB = (pv('wil') + pv('hrt') + pv('voi')) / 3;
  const wisB   = (pv('voi') + pv('wis') + pv('ali')) / 3;
  // Raw combined scores (0-300) drive size/glow intensity
  const presRaw  = (levelFromTotalXP(stats.str||0) + levelFromTotalXP(stats.vit||0) + levelFromTotalXP(stats.wil||0)) / 300;
  const heartRaw = (levelFromTotalXP(stats.wil||0) + levelFromTotalXP(stats.hrt||0) + levelFromTotalXP(stats.voi||0)) / 300;
  const wisRaw   = (levelFromTotalXP(stats.voi||0) + levelFromTotalXP(stats.wis||0) + levelFromTotalXP(stats.ali||0)) / 300;
  const wi = pv('ali'), pe = pv('wis');
  const clarity  = 0.62 + wi * 0.32;
  const blurAmt  = (1-pe) * 0.9;
  const sw       = 0.8 + wi * 0.5;

  const FP = "m 94.989277,185.31803 c -0.116007,-0.11601 -0.235647,-0.16276 -0.270829,-0.10583 -0.08311,0.13448 -0.654796,0.13149 -0.738448,-0.004 -0.03598,-0.0582 -0.183155,-0.10583 -0.327068,-0.10583 -0.143912,0 -0.289072,-0.0714 -0.322577,-0.15875 -0.0335,-0.0873 -0.151072,-0.15875 -0.261261,-0.15875 -0.110189,0 -0.200344,-0.0714 -0.200344,-0.15875 0,-0.0873 -0.04754,-0.15875 -0.105636,-0.15875 -0.0581,0 -0.09077,-0.18796 -0.07259,-0.41769 l 0.03304,-0.4177 0.971504,-0.91453 0.971504,-0.91453 0.52984,-0.90022 0.529841,-0.90022 v -0.44407 c 0,-0.24424 0.07144,-0.71833 0.15875,-1.05355 0.241699,-0.92795 0.25548,-0.74594 -0.538182,-7.10791 -0.232896,-1.86688 -0.144184,-2.74001 0.532271,-5.23875 l 0.358137,-1.32291 0.06337,-1.421 0.06337,-1.42099 -0.208691,-1.17192 c -0.899377,-5.05054 -0.173055,-13.33118 1.62915,-18.57359 0.159473,-0.46388 0.270148,-1.02032 0.270148,-1.3582 0,-0.3148 0.09261,-0.93749 0.205808,-1.38375 0.442253,-1.74356 0.377948,-2.76723 -0.309908,-4.93343 -0.223478,-0.70377 -0.439654,-1.45726 -0.48039,-1.6744 -0.08335,-0.44429 -0.211234,-0.51332 -0.290277,-0.15668 -0.170705,0.77023 -0.868962,3.20706 -1.099306,3.83646 l -0.271129,0.74083 -0.08948,1.70747 -0.08948,1.70748 -0.265403,0.75964 c -0.145972,0.4178 -0.718923,1.63094 -1.273225,2.69585 -1.046456,2.01044 -1.69708,3.54257 -1.813479,4.27049 l -0.06772,0.42352 0.302625,0.51486 0.302624,0.51486 0.01757,1.32291 c 0.0097,0.72761 0.05127,1.63652 0.09246,2.0198 0.08812,0.81989 -0.03706,1.1552 -0.431248,1.1552 -0.51634,0 -0.705,-0.37753 -0.815661,-1.63225 -0.06122,-0.69416 -0.313267,-0.44502 -0.485649,0.48006 l -0.09098,0.48822 0.129468,-0.012 c 0.132585,-0.0123 0.896125,1.03413 0.896125,1.22809 0,0.0592 -0.09532,0.0826 -0.211813,0.0522 -0.116497,-0.0305 -0.185124,-0.0122 -0.152504,0.0406 0.03262,0.0528 0.14883,0.096 0.258245,0.096 h 0.198936 l 0.06985,0.4658 c 0.03842,0.25618 0.03999,0.55988 0.0035,0.67486 l -0.06636,0.20908 -0.438554,0.0701 -0.438553,0.0701 -0.45804,-0.44953 c -0.251921,-0.24724 -0.458039,-0.48058 -0.458039,-0.51853 0,-0.0379 -0.162001,-0.24076 -0.360003,-0.45071 l -0.360003,-0.38171 -0.07596,-0.55913 c -0.04178,-0.30752 -0.168362,-0.85977 -0.281299,-1.22723 l -0.20534,-0.66809 0.160301,-0.49607 c 0.251775,-0.77916 0.592981,-2.72159 0.594676,-3.38541 8.47e-4,-0.33174 0.07281,-0.80778 0.159923,-1.05787 0.203618,-0.58458 0.53639,-2.68314 0.683093,-4.3078 0.323631,-3.58402 0.490011,-4.3194 1.375909,-6.08137 0.478484,-0.95165 0.666241,-1.71968 0.847852,-3.46816 0.06791,-0.65379 0.256645,-1.75285 0.419417,-2.44236 l 0.29595,-1.25366 -0.102396,-0.62681 c -0.513099,-3.14089 0.844919,-5.87994 3.250795,-6.55669 0.34925,-0.0982 0.992187,-0.40331 1.42875,-0.67793 0.436562,-0.27463 1.222375,-0.74304 1.74625,-1.04092 1.17878,-0.67026 1.62033,-0.99425 1.86902,-1.37139 l 0.19334,-0.29321 6.9e-4,-0.94555 c 4.1e-4,-0.55456 -0.0707,-1.20007 -0.172,-1.56104 l -0.17269,-0.61549 -0.18132,0 c -0.2665,0 -0.47545,-0.29652 -0.67122,-0.9525 -0.367,-1.22977 -0.35898,-2.01083 0.0207,-2.01083 l 0.19452,0 0.0587,-0.82021 c 0.15307,-2.13912 1.37557,-3.42364 3.42308,-3.59675 l 0.64695,-0.0547 0.57013,0.18437 c 1.65616,0.53558 2.47863,1.62943 2.60689,3.46707 l 0.0573,0.82021 h 0.14161 c 0.20932,0 0.28872,0.46311 0.20576,1.20006 -0.0404,0.35861 -0.0709,0.75918 -0.0679,0.89015 0.003,0.13097 -0.0336,0.23812 -0.0813,0.23812 -0.0477,0 -0.14964,0.1175 -0.2265,0.26111 -0.0769,0.1436 -0.25659,0.30005 -0.39941,0.34766 -0.7694,0.25646 -0.8804,3.04422 -0.15288,3.83948 0.36005,0.39358 3.99895,2.48406 4.67183,2.68388 2.51399,0.74658 3.80893,3.35715 3.27673,6.60582 l -0.11603,0.7083 0.32006,1.37583 c 0.17604,0.75671 0.35171,1.85209 0.39039,2.43417 0.0959,1.44261 0.32144,2.39254 0.79168,3.33375 0.84882,1.69899 1.03593,2.4678 1.3265,5.45042 0.2002,2.05494 0.52012,4.11572 0.73447,4.73112 0.0871,0.25009 0.15908,0.72614 0.15993,1.05788 0.002,0.66382 0.3429,2.60625 0.59467,3.3854 l 0.1603,0.49608 -0.20534,0.66809 c -0.11293,0.36745 -0.23952,0.9197 -0.2813,1.22723 l -0.0759,0.55913 -0.36001,0.38171 c -0.198,0.20994 -0.36,0.41276 -0.36,0.45071 0,0.0379 -0.20612,0.27128 -0.45804,0.51853 l -0.45804,0.44953 -0.43855,-0.0701 -0.43856,-0.0701 -0.0663,-0.20907 c -0.0365,-0.11499 -0.0349,-0.41868 0.003,-0.67487 l 0.0698,-0.4658 h 0.19894 c 0.10941,0 0.22562,-0.0432 0.25824,-0.096 0.0326,-0.0528 -0.036,-0.071 -0.1525,-0.0406 -0.1165,0.0305 -0.21181,0.007 -0.21181,-0.0522 0,-0.19396 0.76354,-1.24035 0.89612,-1.22809 l 0.12947,0.012 -0.091,-0.48822 c -0.17238,-0.92508 -0.42442,-1.17423 -0.48565,-0.48006 -0.11066,1.25472 -0.29932,1.63225 -0.81566,1.63225 -0.39419,0 -0.51936,-0.33531 -0.43125,-1.1552 0.0412,-0.38328 0.0828,-1.29219 0.0925,-2.0198 l 0.0176,-1.32292 0.30262,-0.51486 0.30263,-0.51486 -0.0688,-0.43009 c -0.11476,-0.71762 -0.85798,-2.47493 -1.73889,-4.11149 -1.34544,-2.49957 -1.53108,-3.1151 -1.65476,-5.48675 -0.0464,-0.89046 -0.13643,-1.51172 -0.27594,-1.905 -0.11386,-0.32099 -0.39542,-1.29799 -0.6257,-2.17111 -0.23027,-0.87313 -0.45993,-1.73038 -0.51035,-1.905 l -0.0917,-0.3175 -0.23735,0.79375 c -0.13054,0.43656 -0.37154,1.20414 -0.53554,1.70573 -0.164,0.50158 -0.35546,1.35883 -0.42545,1.905 l -0.12726,0.99302 0.27676,1.21637 c 0.15221,0.669 0.27675,1.52922 0.27675,1.9116 v 0.69524 l 0.30131,0.89298 c 1.73863,5.15282 2.38776,13.10087 1.48616,18.19672 l -0.21533,1.21709 0.0686,1.53458 0.0686,1.53458 0.30652,1.11125 c 0.16858,0.61119 0.38487,1.56369 0.48063,2.11667 l 0.1741,1.00542 -0.0644,1.08734 c -0.0354,0.59804 -0.15849,1.71723 -0.27346,2.48709 -0.11497,0.76985 -0.30916,2.15971 -0.43154,3.08856 l -0.2225,1.68883 0.1661,0.66126 c 0.0914,0.36369 0.16611,0.87026 0.16611,1.12571 v 0.46445 l 0.49387,0.90383 c 0.4559,0.83434 1.23134,1.74386 2.252,2.64139 l 0.32329,0.28429 0,0.38849 v 0.38849 l -0.14677,-0.0563 -0.14677,-0.0563 0.0533,0.20375 0.0533,0.20375 h -0.21268 c -0.11698,0 -0.2401,0.0714 -0.27361,0.15875 -0.11141,0.29034 -0.35936,0.17017 -0.43042,-0.20861 -0.0382,-0.20341 -0.23234,-0.54063 -0.43511,-0.75563 -0.3923,-0.41596 -0.45232,-0.57034 -0.22172,-0.57034 0.25211,0 0.67076,0.40452 0.90189,0.87146 0.15123,0.30552 0.22349,0.38064 0.22355,0.23238 5e-5,-0.12049 -0.1666,-0.41381 -0.37033,-0.65182 -0.20373,-0.23802 -0.37042,-0.48615 -0.37042,-0.55141 0,-0.0653 -0.2546,-0.41877 -0.56577,-0.78558 -0.31117,-0.36681 -0.7856,-1.05784 -1.05429,-1.53562 l -0.48852,-0.86869 0.005,-0.5514 c 0.003,-0.30327 -0.0466,-0.68547 -0.10988,-0.84934 -0.1754,-0.45451 -0.13651,-1.85907 0.10018,-3.6179 0.1175,-0.87312 0.22074,-1.80181 0.22943,-2.06375 0.009,-0.26194 0.0498,-0.52387 0.0915,-0.58208 0.41093,-0.57476 0.33917,-3.56035 -0.12719,-5.29167 -0.47863,-1.7769 -0.50513,-1.93497 -0.51008,-3.04271 l -0.005,-1.03187 h -0.15875 c -0.20477,0 -0.19789,-0.17267 0.0519,-1.30253 0.52191,-2.36048 0.79949,-6.10016 0.63201,-8.51475 -0.11954,-1.7235 -0.42266,-4.04689 -0.52797,-4.04689 -0.0446,0 -0.0848,-0.25003 -0.0892,-0.55562 -0.0164,-1.1345 -0.77347,-4.63618 -1.34456,-6.2194 l -0.27259,-0.75567 0.0684,-0.4052 c 0.0465,-0.27536 -0.0188,-0.76714 -0.20376,-1.53479 l -0.27221,-1.1296 1.2e-4,-0.97048 c 1.3e-4,-0.97671 0.19085,-2.27559 0.39138,-2.66541 0.37994,-0.73859 1.16307,-3.94201 1.04128,-4.2594 l -0.0625,-0.1628 -0.26323,0.24728 -0.26322,0.24729 -0.11192,-0.11193 -0.11193,-0.11192 0.48374,-0.72129 c 0.26606,-0.39671 0.48375,-0.76005 0.48375,-0.80742 0,-0.0474 0.0766,-0.0861 0.17022,-0.0861 h 0.17022 l -0.0793,0.29104 c -0.0436,0.16008 -0.0703,0.67204 -0.0593,1.13771 l 0.0199,0.84667 0.52695,2.03884 c 0.28982,1.12137 0.64677,2.37102 0.79322,2.77701 l 0.26627,0.73817 0.0976,1.66799 c 0.14141,2.41586 0.19061,2.56073 2.16598,6.37757 1.29833,2.50867 1.481,3.38388 0.94067,4.50699 l -0.385,0.80026 0.0622,0.86534 c 0.0342,0.47593 0.0101,1.15593 -0.0537,1.51112 -0.11703,0.65168 -0.0596,1.20629 0.1248,1.20629 0.18345,0 0.32372,-0.41163 0.40123,-1.17738 l 0.0767,-0.75808 0.18612,-0.11706 0.18612,-0.11706 0.28326,0.15895 0.28327,0.15896 0.13711,0.52896 c 0.23104,0.89129 0.14889,1.76325 -0.12445,1.32099 -0.0366,-0.0592 -0.11159,-0.0797 -0.16672,-0.0456 -0.0551,0.0341 -0.0724,0.10707 -0.0383,0.1622 0.0341,0.0551 0.10629,0.0728 0.16047,0.0394 0.16253,-0.10045 0.11042,0.0851 -0.15352,0.54663 l -0.24949,0.43627 0.19785,-0.0517 c 0.26108,-0.0683 0.25395,0.14421 -0.0199,0.59342 -0.29719,0.48748 -0.22646,0.49275 0.27132,0.0202 0.45329,-0.43028 0.56651,-0.58065 0.89841,-1.19325 l 0.21334,-0.39377 -0.15932,0.0611 -0.15931,0.0611 v -0.40889 c 0,-0.2249 0.0508,-0.57527 0.11285,-0.77862 0.17488,-0.57294 0.19022,-1.97982 0.0312,-2.8568 -0.0792,-0.43656 -0.14399,-1.05834 -0.144,-1.38174 -1e-5,-0.3234 -0.0938,-0.87108 -0.2084,-1.21708 -0.29141,-0.87971 -0.60821,-2.89174 -0.7406,-4.70368 -0.1913,-2.61824 -0.45857,-3.77848 -1.21756,-5.28564 -0.54149,-1.07526 -0.80359,-2.10952 -0.89997,-3.55144 -0.0467,-0.6985 -0.19493,-1.71053 -0.32941,-2.24896 L 115.47497,130.81 h -0.20446 -0.20446 l 0.0654,-0.34396 c 0.036,-0.18917 0.13989,-0.60589 0.23091,-0.92604 0.87408,-3.07446 -0.79627,-6.04079 -3.7032,-6.57641 l -0.69293,-0.12768 v -0.19829 c 0,-0.11269 -0.1421,-0.27613 -0.32916,-0.37858 -1.49409,-0.81835 -2.97518,-1.76662 -3.2524,-2.08235 l -0.33427,-0.38072 v -1.01814 l 0,-1.01813 -0.19355,0.17515 c -0.48262,0.43677 -0.57719,0.11241 -0.13135,-0.45051 0.20122,-0.25406 0.40567,-0.74252 0.58224,-1.39107 0.14968,-0.54973 0.3216,-1.17811 0.38206,-1.39639 0.0684,-0.24689 0.17375,-0.39688 0.27881,-0.39688 h 0.16889 l -0.0653,0.47625 c -0.0375,0.27363 -0.0228,0.47625 0.0344,0.47625 0.11219,0 0.42541,-0.97469 0.42541,-1.32379 v -0.22705 l -0.3175,0.0466 -0.3175,0.0466 -0.0151,-0.51472 c -0.0416,-1.41926 -0.13463,-1.83276 -0.48753,-2.16584 -0.16016,-0.15116 -0.35623,-0.413 -0.43573,-0.58186 -0.0795,-0.16886 -0.17977,-0.37823 -0.22285,-0.46526 -0.0431,-0.087 -0.30803,-0.27645 -0.58878,-0.42093 l -0.51046,-0.26269 -0.85416,0.004 -0.85417,0.004 -0.52916,0.27327 c -0.65828,0.33994 -0.77364,0.47349 -1.26142,1.46031 l -0.39234,0.79375 0.16544,0.0342 0.16543,0.0342 -0.0794,0.75952 c -0.10625,1.01653 -0.0853,1.92692 0.0576,2.50578 0.0647,0.26194 0.17052,0.74863 0.23526,1.08153 l 0.1177,0.60528 0.41651,0.50403 c 0.57541,0.69632 0.51607,1.10178 -0.0794,0.54238 l -0.24495,-0.23012 -9.2e-4,0.73283 c -0.001,1.11795 -0.11102,1.84407 -0.2784,1.84407 -0.0792,0 -0.14401,-0.0526 -0.14401,-0.1168 0,-0.0642 -0.16134,0.0249 -0.35854,0.19801 -0.19719,0.17313 -1.00681,0.70488 -1.799162,1.18164 l -1.440631,0.86685 v 0.19317 0.19316 l -0.714375,0.13113 c -2.950457,0.54158 -4.406814,3.13355 -3.686077,6.56034 0.207377,0.98599 0.208657,1.16417 0.0084,1.16417 -0.08731,0 -0.15875,0.0251 -0.15875,0.0557 0,0.0306 -0.09548,0.42407 -0.21218,0.87428 -0.116699,0.4502 -0.28133,1.46097 -0.365848,2.24615 -0.174153,1.61791 -0.361407,2.41708 -0.742603,3.16934 -0.880632,1.73784 -1.159383,2.83596 -1.376771,5.42371 -0.188904,2.24867 -0.524341,4.43008 -0.807994,5.25453 -0.109324,0.31776 -0.198778,0.84413 -0.198788,1.16971 -1e-5,0.32559 -0.06481,0.94916 -0.143991,1.38572 -0.159069,0.87698 -0.143724,2.28387 0.03116,2.85681 0.06207,0.20334 0.112851,0.55372 0.112851,0.77861 v 0.4089 l -0.159318,-0.0611 -0.159317,-0.0611 0.213342,0.39377 c 0.331903,0.6126 0.445117,0.76297 0.898409,1.19324 0.497779,0.47251 0.568508,0.46723 0.271316,-0.0202 -0.273868,-0.44922 -0.280999,-0.6617 -0.01992,-0.59343 l 0.19785,0.0517 -0.249492,-0.43627 c -0.263942,-0.46154 -0.31605,-0.64707 -0.153522,-0.54662 0.05419,0.0335 0.126401,0.0158 0.160477,-0.0394 0.03408,-0.0551 0.01685,-0.12813 -0.03829,-0.16221 -0.05514,-0.0341 -0.130161,-0.0135 -0.166722,0.0456 -0.273337,0.44227 -0.355487,-0.4297 -0.124454,-1.32099 l 0.137113,-0.52896 0.283265,-0.15895 0.283266,-0.15896 0.186121,0.11706 0.186122,0.11707 0.07673,0.75807 c 0.07751,0.76576 0.217781,1.17738 0.401229,1.17738 0.184454,0 0.241831,-0.55461 0.124796,-1.20629 -0.06379,-0.35518 -0.08797,-1.03519 -0.05373,-1.51112 l 0.06224,-0.86533 -0.385005,-0.80026 c -0.626891,-1.30304 -0.492799,-1.7434 2.016952,-6.62366 0.871877,-1.69538 1.051668,-2.35063 1.147057,-4.18042 0.09811,-1.88198 0.09694,-1.87498 0.513591,-3.06917 0.203089,-0.58208 0.471871,-1.43933 0.597292,-1.905 0.125422,-0.46566 0.342691,-1.27277 0.482821,-1.79357 0.14013,-0.5208 0.254782,-1.03277 0.254782,-1.13771 0,-0.10494 0.07144,-0.1908 0.15875,-0.1908 0.0955,0 0.15875,0.0978 0.15875,0.24559 0,0.43868 0.416247,2.21441 0.785911,3.35274 0.539825,1.66232 0.638854,2.17729 0.630908,3.28084 l -0.0072,1.00541 -0.244227,0.89959 c -0.134325,0.49477 -0.278534,1.28058 -0.320465,1.74625 -0.04193,0.46566 -0.19774,1.18004 -0.346243,1.5875 -0.496543,1.3624 -1.49631,6.63745 -1.772624,9.35286 -0.27995,2.75114 -0.06718,6.84551 0.481835,9.27187 0.30749,1.35896 0.304405,1.32485 0.1198,1.32485 h -0.143177 l -0.05963,1.24354 -0.05962,1.24354 -0.374314,1.37584 c -0.205873,0.75671 -0.429905,1.81247 -0.49785,2.34613 l -0.123534,0.9703 0.330541,2.57512 c 0.524082,4.08291 0.541874,4.24025 0.541731,4.79085 -7.4e-5,0.28733 -0.078,0.83287 -0.17316,1.21233 l -0.173025,0.68992 0.120108,0.04 c 0.331952,0.11065 -0.712817,2.15929 -1.605918,3.14897 -0.593397,0.65757 -0.669996,0.94268 -0.223131,0.83053 0.384424,-0.0965 0.314879,0.10578 -0.220425,0.64108 -0.44715,0.44715 -0.610351,0.79932 -0.370417,0.79932 0.05821,0 0.105833,-0.0544 0.105833,-0.12088 0,-0.18879 0.951028,-1.25495 1.119434,-1.25495 0.188619,0 0.198474,0.38339 0.01279,0.49745 -0.231538,0.14222 -0.854477,0.97974 -0.782363,1.05185 0.109709,0.10971 0.813714,-0.48393 1.165111,-0.98246 0.178719,-0.25356 0.387215,-0.46101 0.463322,-0.46101 0.161727,0 0.187717,0.38035 0.03254,0.47625 -0.05821,0.036 -0.105834,0.17817 -0.105834,0.31599 0,0.14965 -0.0746,0.27007 -0.185208,0.29897 l -0.185208,0.0484 0.241535,0.0123 c 0.142802,0.007 0.275718,0.10468 0.325159,0.23833 l 0.08362,0.22606 0.134986,-0.32589 c 0.08079,-0.19503 0.225375,-0.33891 0.360108,-0.35834 0.283744,-0.0409 0.491424,-0.44433 0.493445,-0.95851 8.58e-4,-0.21828 0.04614,-0.39687 0.100622,-0.39687 0.05448,0 0.206128,-0.1905 0.336988,-0.42334 0.265974,-0.47323 0.57115,-0.58039 0.493313,-0.17321 l -0.04781,0.25011 0.183768,-0.0481 c 0.108932,-0.0285 0.205081,-0.18421 0.236106,-0.3824 0.02879,-0.18389 0.08583,-0.43828 0.126759,-0.56531 l 0.07442,-0.23095 -0.222135,0.0581 -0.222135,0.0581 v -0.61735 c 0,-0.33954 0.07709,-0.8192 0.171309,-1.06591 l 0.171308,-0.44857 -0.171308,-0.75858 c -0.195318,-0.86489 -0.219606,-1.4311 -0.06548,-1.52636 0.05821,-0.036 0.105833,-0.17729 0.105833,-0.31404 0,-0.50326 0.866448,-4.04345 1.127594,-4.60721 0.1483,-0.32015 0.367748,-0.84402 0.487662,-1.16417 l 0.218031,-0.58208 0.0464,-2.24896 0.0464,-2.24896 h -0.16928 c -0.237739,0 -0.226258,-0.041 0.31029,-1.10911 l 0.47956,-0.95464 0.0936,-1.00542 0.0936,-1.00541 0.44537,-1.16417 c 0.81789,-2.13791 1.54966,-4.37558 1.84229,-5.63354 0.15937,-0.6851 0.37928,-1.53138 0.48869,-1.88063 0.10941,-0.34925 0.22937,-0.83251 0.26657,-1.07392 l 0.0676,-0.43892 0.28998,-0.058 c 0.3899,-0.078 0.74478,0.0256 0.74478,0.21747 0,0.17727 0.32891,0.80575 0.44979,0.85948 0.10719,0.0476 0.10152,0.33513 -0.007,0.33513 -0.0873,0 0.32221,2.10871 0.70912,3.65125 0.23113,0.92149 0.86908,2.75404 1.43285,4.11598 0.24073,0.58154 0.39567,1.18349 0.47718,1.8539 0.13706,1.1272 0.43091,2.10207 0.80775,2.67973 0.29693,0.45518 0.32207,0.61081 0.0987,0.61081 h -0.15875 l -0.0165,1.24354 c -0.0369,2.78041 0.0743,3.64853 0.60002,4.68598 0.38045,0.75079 1.12182,3.94777 1.27553,5.50048 l 0.0681,0.68792 -0.16206,0.61726 -0.16206,0.61726 0.15098,0.42792 c 0.083,0.23536 0.15098,0.68387 0.15098,0.9967 v 0.56877 h -0.14743 c -0.1772,0 -0.2759,0.22769 -0.2759,0.63645 v 0.30164 l 0.30764,0.21906 0.30764,0.21906 -0.0554,-0.21185 -0.0554,-0.21186 h 0.20452 c 0.24895,0 0.61743,0.61888 0.72465,1.21709 0.10229,0.57072 0.23027,0.79375 0.45547,0.79375 0.11015,0 0.25988,0.15003 0.36067,0.36137 0.19597,0.41096 0.46252,0.53563 0.83049,0.38843 l 0.25347,-0.10138 -0.29105,-0.007 c -0.3018,-0.007 -0.43438,-0.32421 -0.13548,-0.32421 h 0.15556 l -0.26139,-0.38519 c -0.14377,-0.21185 -0.26139,-0.47379 -0.26139,-0.58208 0,-0.25128 0.28393,-0.25773 0.36311,-0.008 0.0329,0.10375 0.32151,0.44703 0.64129,0.76284 l 0.58141,0.57419 0.12099,-0.121 0.121,-0.12099 -0.33182,-0.41895 c -0.35649,-0.45011 -0.41578,-0.65308 -0.19078,-0.65308 0.17087,0 0.75151,0.70271 0.85808,1.03849 0.11217,0.35341 -0.1147,0.56769 -0.56789,0.53637 -0.20807,-0.0144 -0.48234,0.0302 -0.60948,0.0991 -0.54461,0.29501 -1.34239,0.13818 -1.57384,-0.3094 -0.0862,-0.16673 -0.27089,-0.33179 -0.41039,-0.3668 -0.26877,-0.0675 -0.42405,-0.36605 -0.53329,-1.02543 l -0.0659,-0.3981 -0.6829,-0.30963 -0.68289,-0.30964 v -0.63475 c 0,-0.34911 0.0537,-0.76881 0.11926,-0.93268 0.11298,-0.28227 0.21928,-2.02336 0.21527,-3.52585 -0.003,-1.0243 -0.70238,-4.1972 -1.19485,-5.41867 -0.58898,-1.46085 -0.65652,-1.94359 -0.58823,-4.20476 l 0.0589,-1.95052 -0.35417,-1.06573 c -0.2035,-0.61233 -0.38689,-1.42593 -0.43108,-1.9124 l -0.0769,-0.84667 -0.52526,-1.37583 c -1.06237,-2.78273 -1.47945,-4.20321 -2.03122,-6.91776 -0.45376,-2.23238 -0.64505,-2.27567 -1.11568,-0.25245 -0.55036,2.366 -1.24997,4.70056 -1.90993,6.37337 -0.7374,1.86906 -0.82376,2.17144 -0.95826,3.35506 -0.0665,0.58484 -0.22123,1.1924 -0.43391,1.70329 l -0.33061,0.79416 0.0704,1.71758 c 0.0995,2.42885 0.0255,2.8583 -0.9235,5.35766 -0.216878,0.57117 -0.830502,3.2426 -1.051223,4.57653 -0.0276,0.1668 0.01934,0.63917 0.104307,1.0497 l 0.154488,0.74642 -0.115795,0.45987 -0.115796,0.45987 0.213553,0.8364 c 0.392224,1.53619 0.252451,1.86086 -0.87848,2.04056 -0.22547,0.0358 -0.42711,0.37885 -0.597773,1.01691 l -0.12228,0.45718 -0.363957,0.21474 c -0.200177,0.1181 -0.363957,0.27979 -0.363957,0.35931 0,0.21914 -0.354764,0.36368 -0.892626,0.36368 h -0.483208 z";
  const FP_T = "translate(-698.30,-907.29) scale(8.5363)";
  const charLevel       = levelFromTotalXP(totalXP);
  const outlineBright   = Math.min(0.3 + 0.7*(charLevel-1)/9, 1.0); // 0.3 at level 1 → 1.0 at level 10
  const glowStrength    = Math.max(0, (charLevel - 10) / 90);     // 0→1.0 over levels 10→100

  // Full-body swirling particles — clipped to figure shape
  const spawnPtcl = () => ({
    x: 160+(Math.random()*74),
    y: 40+Math.random()*630,
    op:0, r:Math.random()*1.1+0.25,
    vx:(Math.random()-.5)*0.35,
    vy:(Math.random()-.5)*0.55,   // up AND down
    ang:Math.random()*Math.PI*2,
    angV:(Math.random()-.5)*0.03,
    age:Math.random(),
    maxAge:1.2+Math.random()*2.5
  });
  const [ptcls,setPtcls]=useState(()=>Array.from({length:36},(_,i)=>({id:i,...spawnPtcl()})));
  useEffect(()=>{
    const iv=setInterval(()=>{
      setPtcls(ps=>ps.map(p=>{
        const a=p.age+0.014;
        if(a>=p.maxAge) return {id:p.id,...spawnPtcl()};
        const ang=p.ang+p.angV;
        // colour by zone: lower=gold, mid=green, upper=blue
        return {...p,
          x: p.x+p.vx+Math.cos(ang)*0.22,
          y: p.y+p.vy,
          ang, age:a,
          op: Math.sin(a/p.maxAge*Math.PI)*clarity*clarity*1.1};
      }));
    },55);
    return ()=>clearInterval(iv);
  },[clarity]);

  /* Centers: Wisdom=head, Heart=chest, Vitality=belly. Each is driven by the
     average level L of its three stats (1-100), in two stages:
       G  growth, levels 1->10: rings and glow reach full size by level 10, so a
          new player sees the centers come alive within their first weeks
       hi depth, levels 10->100: brightness keeps rising, and a new effect
          appears at each threshold below, so there is always a next thing
     Thresholds: 10 slow-turning outer ring · 25 breathing aura ·
                 50 radiant rays · 75 orbiting motes · 100 crown halo        */
  const centerState = R => {
    const L = R*100;
    return { L, G:clamp((L-1)/9,0,1), hi:clamp((L-10)/90,0,1), vis:0.35+0.65*clamp(L-1,0,1) };
  };
  const CENTERS = [
    {label:"Wisdom",   cx:197, cy:60,  B:wisB,   R:wisRaw,   color:"167,199,231", ...centerState(wisRaw)},
    {label:"Heart",    cx:197, cy:195, B:heartB, R:heartRaw, color:"111,168,122", ...centerState(heartRaw)},
    {label:"Vitality", cx:197, cy:355, B:presB,  R:presRaw,  color:"212,185,106", ...centerState(presRaw)},
  ];
  const presG = centerState(presRaw).G, presHi = centerState(presRaw).hi;

  return (
    <svg width="100%" height="100%" viewBox="-115 0 530 728" preserveAspectRatio="xMidYMid meet" style={{display:"block",overflow:"visible",pointerEvents:"none"}}>
      <defs>
        <filter id="body-glow" x="-30%" y="-5%" width="160%" height="110%">
          <feGaussianBlur stdDeviation="5"/>
        </filter>
        <filter id="ctr-glow-lg" x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="22"/>
        </filter>
        <filter id="ctr-glow-sm" x="-120%" y="-120%" width="340%" height="340%">
          <feGaussianBlur stdDeviation="7"/>
        </filter>
        <filter id="fig-blur">
          <feGaussianBlur stdDeviation={blurAmt}/>
        </filter>
        <linearGradient id="fig-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor={`rgba(163,192,137,${0.12+wisB*0.12})`}/>
          <stop offset="40%"  stopColor={`rgba(140,180,120,${0.10+heartB*0.10})`}/>
          <stop offset="100%" stopColor={`rgba(100,155,90,${0.08+presB*0.10})`}/>
        </linearGradient>
      </defs>

      {/* Center ambient glows */}
      {CENTERS.map(({cx,cy,color,vis,G,hi,L})=>(
        <ellipse key={cy} cx={cx} cy={cy} rx={34+G*40+hi*30} ry={30+G*36+hi*26}
          fill={`rgba(${color},${(0.06+G*0.14+hi*0.14)*vis})`} filter="url(#ctr-glow-lg)">
          {L>=25 && <animate attributeName="opacity" values="0.65;1;0.65" dur="7s" repeatCount="indefinite"/>}
        </ellipse>
      ))}

      {/* Figure */}
      <g filter={blurAmt>0.3?"url(#fig-blur)":undefined}>

        {/* Swirling particles */}
        <g>
          {ptcls.map(p=>{
            const col = p.y<200?"167,199,231": p.y<420?"111,168,122":"212,185,106";
            return <circle key={p.id} cx={p.x} cy={p.y} r={p.r}
              fill={`rgba(${col},${p.op})`}
              style={{filter:`drop-shadow(0 0 ${p.r*1.5}px rgba(${col},${p.op*0.7}))`}}/>;
          })}
        </g>
        <g transform={FP_T}>
          {/* Glow layer — activates after level 10 */}
          {glowStrength>0 && <path d={FP} fill="none"
            stroke={`rgba(163,192,137,${clarity*0.45*glowStrength})`}
            strokeWidth="4"
            vectorEffect="non-scaling-stroke"
            filter="url(#body-glow)"/>}
          {/* Crisp outline — faint at level 1, full at level 10 */}
          <path d={FP} fill="none"
            stroke={`rgba(163,192,137,${clarity*0.6*outlineBright})`}
            strokeWidth="0.65"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round" strokeLinecap="round"/>
        </g>
        {/* Spine — extended to feet */}
        <path d="M197,80 C197,200 197,360 197,460 C197,540 197,620 197,676" fill="none"
          stroke="rgba(201,168,76,0.13)" strokeWidth="1.5"
          strokeLinecap="round" strokeDasharray="3,7"/>
        {/* Ground presence glow */}
        <ellipse cx="197" cy="678" rx={20+presG*40+presHi*30} ry={6+presG*9+presHi*7}
          fill={`rgba(201,168,76,${0.05+presG*0.1+presHi*0.08})`} filter="url(#ctr-glow-lg)"/>
        <ellipse cx="197" cy="678" rx={10+presG*20+presHi*15} ry={3+presG*5+presHi*3}
          fill="none" stroke={`rgba(201,168,76,${0.12+presG*0.25+presHi*0.15})`}
          strokeWidth="0.6" filter="url(#ctr-glow-sm)"/>
        <ellipse cx="197" cy="678" rx={4+presG*9+presHi*7} ry={2+presG*2+presHi*2}
          fill={`rgba(201,168,76,${0.15+presG*0.3+presHi*0.15})`} filter="url(#ctr-glow-sm)"/>
      </g>

      {/* Energy centers — scale from a point (r=3) at zero stats to full rings at max */}
      {CENTERS.map(({label,cx,cy,color,vis,G,hi,L})=>{
        const ring1=10+G*36, ring2=6+G*19;
        return (
        <g key={cy} opacity={vis*(selected&&selected!==label?0.3:1)}>
          {selected===label && <circle cx={cx} cy={cy} r={ring1+9} fill="none" stroke={`rgba(${color},0.85)`} strokeWidth="1.4" strokeDasharray="3 5"/>}
          {/* growth rings — full size by level 10 */}
          <circle cx={cx} cy={cy} r={ring1} fill="none" stroke={`rgba(${color},${0.12+G*0.3+hi*0.25})`} strokeWidth={1.1+hi*0.6}/>
          <circle cx={cx} cy={cy} r={ring2} fill="none" stroke={`rgba(${color},${0.2+G*0.4+hi*0.3})`} strokeWidth={1.3+hi*0.7}/>
          <circle cx={cx} cy={cy} r={4+G*8+hi*4} fill={`rgba(${color},${0.1+G*0.2+hi*0.2})`} filter="url(#ctr-glow-sm)"/>
          {/* L10 — a third ring, dashed, turning slowly */}
          {L>=10 && <circle cx={cx} cy={cy} r={ring1+12+hi*8} fill="none" stroke={`rgba(${color},${0.25+hi*0.35})`} strokeWidth="1" strokeDasharray="2 7">
            <animateTransform attributeName="transform" type="rotate" from={`0 ${cx} ${cy}`} to={`360 ${cx} ${cy}`} dur="60s" repeatCount="indefinite"/>
          </circle>}
          {/* L50 — radiant rays */}
          {L>=50 && <g stroke={`rgba(${color},${0.2+hi*0.3})`} strokeWidth="1" strokeLinecap="round">
            {Array.from({length:12},(_,i)=>{ const a=i*Math.PI/6, r0=ring1+22, r1=ring1+30+hi*10;
              return <line key={i} x1={cx+Math.cos(a)*r0} y1={cy+Math.sin(a)*r0} x2={cx+Math.cos(a)*r1} y2={cy+Math.sin(a)*r1}/>; })}
            <animate attributeName="opacity" values="0.5;1;0.5" dur="9s" repeatCount="indefinite"/>
          </g>}
          {/* L75 — motes in orbit */}
          {L>=75 && <g>
            {[0,1,2].map(i=>{ const a=i*2*Math.PI/3, r=ring2+8;
              return <circle key={i} cx={cx+Math.cos(a)*r} cy={cy+Math.sin(a)*r} r="2" fill={`rgba(${color},0.9)`}/>; })}
            <animateTransform attributeName="transform" type="rotate" from={`0 ${cx} ${cy}`} to={`-360 ${cx} ${cy}`} dur="24s" repeatCount="indefinite"/>
          </g>}
          {/* L100 — crown halo */}
          {L>=100 && <circle cx={cx} cy={cy} r={ring1+44} fill="none" stroke={`rgba(${color},0.5)`} strokeWidth="1.6" filter="url(#ctr-glow-sm)"/>}
          {/* the core */}
          <circle cx={cx} cy={cy} r={3+G*2.5+hi*2.5}
            fill={`rgba(${color},0.9)`}
            style={{filter:`drop-shadow(0 0 ${5+G*10+hi*10}px rgba(${color},0.85))`}}/>
        </g>
        );
      })}

      {/* Labels — to the left of the figure */}
      {CENTERS.map(({cx,cy,B,R,color,label,vis})=>{
        const ringEdge = cx - (10+centerState(R).G*36) - 5;
        return (
          <g key={label} opacity={vis*(selected&&selected!==label?0.4:1)}>
            <line x1={ringEdge} y1={cy} x2={ringEdge-110} y2={cy}
              stroke={`rgba(${color},0.3)`} strokeWidth="1" strokeDasharray="3,4"/>
            <text x={ringEdge-116} y={cy+5} textAnchor="end" fontSize="16" fill={`rgba(${color},0.92)`}
              fontFamily="Cinzel,serif" letterSpacing="0.5">{label}</text>
          </g>
        );
      })}

      {/* Tap a center (its glow or its label) to filter the capacity list to the three that feed it */}
      {onSelect && CENTERS.map(({label,cx,cy})=>(
        <g key={"hit-"+label} role="button" tabIndex={0} aria-label={`${label} center`} aria-pressed={selected===label}
          style={{cursor:"pointer",outline:"none",pointerEvents:"all"}}
          onClick={e=>{ e.stopPropagation(); onSelect(selected===label?null:label); }}
          onKeyDown={e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); onSelect(selected===label?null:label); } }}>
          <circle cx={cx} cy={cy} r={62} fill="transparent"/>
          <rect x={-115} y={cy-18} width={cx+115-60} height={36} fill="transparent"/>
        </g>
      ))}
    </svg>
  );
}

/* ── CHARACTER TAB ───────────────────────────────────────────────────────── */
/* ── CAPACITIES LIST ─────────────────────────────────────────────────────── */
const STAT_DESCRIPTIONS = {
  str:"The capacity to remain grounded, stable, and embodied in action.",
  vit:"The capacity for energy, aliveness, and sustained engagement with life.",
  wil:"The capacity to direct attention and act with intention.",
  hrt:"The capacity to meet experience with acceptance, connection, and compassion.",
  voi:"The capacity to express truth clearly, authentically, and creatively.",
  wis:"The capacity to perceive reality with insight, understanding, and discernment.",
  ali:"The capacity to align body, mind, and action with integrity, purpose, and upright posture.",
};

function CapacitiesList({ stats, devMode, setCh }){
  const [expanded,setExpanded]=useState(null);
  const setStatVal=(k,lvl)=>setCh(p=>({...p,stats:{...p.stats,[k]:totalXPForLevel(clamp(parseInt(lvl),1,100))}}));
  return (
    <div style={{padding:"0 10%"}}>
      {STATS.map(({k,l,s})=>{
        const val=levelFromTotalXP(stats[k]||0);
        const sc=AC(STAT_COLORS[k])||C.sageB;
        const open=expanded===k;
        const sources=STAT_SOURCES[k]||[];
        const desc=STAT_DESCRIPTIONS[k]||"";
        return (
          <div key={k} style={{borderBottom:`0.5px solid ${C.bord}`}}>
            <div onClick={()=>setExpanded(open?null:k)}
              style={{display:"flex",alignItems:"center",gap:"10px",padding:"6px 0",cursor:"pointer"}}>
              <span style={{...dsp("11px",sc,600,"0.1em"),minWidth:"30px"}}>{s}</span>
              <span style={{...body("13px",C.cream),flex:1}}>{l}</span>
              <span style={{...body("13px",sc),minWidth:"28px",textAlign:"right"}}>{val}</span>
              <span style={{...body("11px",C.muted),marginLeft:"4px"}}>{open?"▲":"▼"}</span>
            </div>
            {open && (
              <div style={{paddingBottom:"14px",paddingLeft:"0px"}}>
                {/* Description */}
                {desc && <div style={{...body("12px",C.muted),fontStyle:"italic",lineHeight:"1.6",marginBottom:"10px",paddingRight:"4px"}}>{desc}</div>}
                {/* XP bar */}
                {(()=>{const L=val,cur=(stats[k]||0)-totalXPForLevel(L),nxt=xpForNextLevel(L);return(
                  <div style={{marginBottom:"10px"}}>
                    <div style={{...body("10px",C.dim),marginBottom:"3px"}}>{cur} / {nxt} XP to next level</div>
                    <div style={{width:"100%",height:"3px",background:C.bord,borderRadius:"2px"}}>
                      <div style={{width:`${Math.min(100,nxt?cur/nxt*100:0)}%`,height:"100%",background:sc,borderRadius:"2px",transition:"width .4s"}}/>
                    </div>
                  </div>
                );})()}
                {/* Cultivated by */}
                <div style={{...body("10px",C.muted),marginBottom:"5px"}}>Cultivated by:</div>
                <div style={{display:"flex",flexWrap:"wrap",gap:"5px",marginBottom:devMode?"8px":"0"}}>
                  {sources.length>0
                    ? sources.map(src2=>(<span key={src2} style={{fontSize:"10px",color:C.muted,background:`rgba(${C.sageRGB},0.07)`,border:`0.5px solid ${C.bord}`,padding:"2px 9px",borderRadius:"8px"}}>{src2}</span>))
                    : <span style={{...body("10px",C.dim)}}>No practice types assigned yet</span>}
                </div>
                {devMode && (
                  <input type="range" min="1" max="100" value={val}
                    onChange={e=>setStatVal(k,e.target.value)}
                    className="dev-slider"
                    style={{width:"100%",height:"3px",display:"block",margin:"0",padding:"0",
                      background:`linear-gradient(to right,${sc} 0%,${sc} ${val}%,${C.bord} ${val}%,${C.bord} 100%)`,
                      borderRadius:"2px"}}/>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* A tab's pane. All tabs stay mounted (so their internal state survives), but a
   hidden one skips re-rendering entirely until it is shown again. */
const TabPane = React.memo(function TabPane({ active, style, children }){
  return <div style={{display:active?"block":"none", ...(style||{})}}>{children}</div>;
}, (prev,next)=>!prev.active && !next.active);

function CharacterTab({ ch, sessions, onJournal, onLogs, devMode, setCh, capacities, setCapacities, classState=null, classGateOpen=false, onOpenPath=()=>{}, active=true }){
  const totalMin = sessions.reduce((a,s)=>a+s.duration,0);
  const longestMin = sessions.reduce((a,s)=>Math.max(a,s.duration),0);
  /* Lifetime count of distinct days with a session. Never resets: no streaks. */
  const daysPracticed = new Set(sessions.map(x=>sessionDay(x)).filter(Boolean)).size;

  const setStatVal = (k, lvl) => setCh(p=>({...p, stats:{...p.stats, [k]: totalXPForLevel(clamp(parseInt(lvl),1,100))}}));

  /* A tapped center narrows the capacity list to its three; leaving the tab clears it. */
  const [ctr,setCtr]=useState(null);
  useEffect(()=>{ if(!active) setCtr(null); },[active]);
  /* Lifetime shows total levels; Week / Month show what the last 7 / 30 days added. */
  const [period,setPeriod]=useState("life");
  const periodStats = useMemo(()=> period==="week" ? periodStatXP(sessions,7) : period==="month" ? periodStatXP(sessions,30) : null, [period, sessions]);
  const shownStats = periodStats || ch.stats;
  const listStats = ctr ? STATS.filter(x=>CENTER_STATS[ctr].includes(x.k)) : STATS;

  return (
    <div style={{paddingBottom:"20px",position:"relative"}}>

      {/* Page title */}
      <div style={{textAlign:"center",padding:"14px 0 2px",...dsp("11px",C.cream,400,"0.26em")}}>CULTIVATION PROFILE</div>
      {/* Period toggle: right-aligned, in the gap between the title and the figure */}
      <div style={{display:"flex",justifyContent:"flex-end",padding:"8px 14px 0"}}>
        <div role="group" aria-label="Period" style={{display:"flex",border:`0.5px solid ${C.bord}`,borderRadius:"14px",overflow:"hidden",flexShrink:0,position:"relative",zIndex:5}}>
          {[["life","Lifetime"],["week","Week"],["month","Month"]].map(([id,l])=>(
            <button key={id} aria-pressed={period===id} onClick={()=>setPeriod(id)}
              style={{padding:"5px 8px",border:"none",cursor:"pointer",background:period===id?`rgba(${C.goldRGB},0.16)`:"transparent",...dsp("8px",period===id?C.gold:C.muted,400,"0.1em")}}>{l.toUpperCase()}</button>))}
        </div>
      </div>

      {/* Floating DEV MODE — no layout impact */}
      {devMode && (
        <div style={{position:"absolute",top:"6px",right:"16px",pointerEvents:"none"}}>
          <span style={{fontSize:"8px",fontFamily:"monospace",color:"rgba(255,140,0,0.85)",letterSpacing:"0.14em"}}>DEV MODE</span>
        </div>
      )}

      {/* Inject slider thumb styles in dev mode */}
      {devMode && (
        <style>{`
          .dev-slider { -webkit-appearance:none; appearance:none; outline:none; cursor:ew-resize; border:none; padding:0; }
          .dev-slider::-webkit-slider-thumb { -webkit-appearance:none; width:0; height:0; background:transparent; }
          .dev-slider::-moz-range-thumb { width:0; height:0; background:transparent; border:none; }
        `}</style>
      )}

      {/* ── CAPACITIES OVERLAY ── */}
      {capacities && (
        <div style={{position:"absolute",inset:0,background:C.bg,zIndex:200,overflowY:"auto",paddingBottom:"120px"}}>
          <div style={{display:"flex",alignItems:"center",padding:"14px 16px 8px",borderBottom:`0.5px solid ${C.bord}`}}>
            <button onClick={()=>setCapacities(false)} style={{background:"none",border:"none",cursor:"pointer",color:C.muted,padding:"0 12px 0 0",...dsp("10px",C.muted,400,"0.14em")}}>← BACK</button>
            <div style={{flex:1,textAlign:"center",...dsp("12px",C.cream,400,"0.26em")}}>CAPACITIES</div>
            <div style={{width:"60px"}}/>
          </div>
          {/* Large radar */}
          <div style={{display:"flex",justifyContent:"center",padding:"20px 0 8px"}}>
            <Radar stats={ch.stats} size={203} circular={true} showLabels={true} totalXP={ch.totalXP??0}/>
          </div>
          {/* Expandable stat list */}
          <CapacitiesList stats={ch.stats} devMode={devMode} setCh={setCh}/>
        </div>
      )}
      {/* ── HERO: figure + radar/stats side by side ── */}
      <div style={{display:"flex",margin:"-4px 14px 0",gap:"0",height:"400px"}}>
        <div onClick={()=>setCtr(null)} style={{flex:"0 0 62%",position:"relative",display:"flex",alignItems:"center",justifyContent:"center",overflow:"visible"}}>
          <div style={{width:"100%",height:"100%",transform:"scale(1.35)",transformOrigin:"center center"}}>
            <div style={{width:"100%",height:"100%",filter:C.light?LIGHT_GLOW_FILTER:"none"}}><EmbodimentSilhouette stats={shownStats} totalXP={ch.totalXP??0} selected={ctr} onSelect={setCtr}/></div>
          </div>
        </div>
        <div style={{flex:"0 0 112px",display:"flex",flexDirection:"column",alignItems:"center",paddingTop:"0px",gap:"4px",transform:"translateX(15px)"}}>
          <div onClick={()=>setCapacities(true)} style={{cursor:"pointer",opacity:0.9}} title="View Capacities"><Radar stats={shownStats} size={108} showLabels={false} totalXP={ch.totalXP??0}/></div>
          <div style={{width:"91px",marginTop:"20px"}}>
            {/* Level slider in dev mode */}
            {devMode && (()=>{
              const lv = presenceLevelFromXP(ch.totalXP??0);
              return (
                <div style={{padding:"2px 0 5px",borderBottom:`0.5px solid ${C.bord}`,marginBottom:"3px"}}>
                  <div style={{display:"flex",alignItems:"center",gap:"3px",marginBottom:"1px"}}>
                    <span style={{...dsp("7.5px",C.gold,400,"0.08em"),minWidth:"22px"}}>LVL</span>
                    <span style={{...body("9.5px",C.gold),marginLeft:"auto"}}>{lv}</span>
                  </div>
                  <input type="range" min="1" max="100" value={lv}
                    onChange={e=>setCh(p=>({...p,totalXP:presenceXPForLevel(parseInt(e.target.value))}))}
                    className="dev-slider"
                    style={{width:"100%",height:"3px",display:"block",margin:"0",padding:"0",
                      background:`linear-gradient(to right,${C.gold} 0%,${C.gold} ${lv}%,${C.bord} ${lv}%,${C.bord} 100%)`,
                      borderRadius:"2px"}}/>
                </div>
              );
            })()}
            {ctr && <div style={{...dsp("7.5px",`rgb(${CENTER_RGB[ctr]})`,400,"0.14em"),padding:"2px 0 4px"}}>{ctr.toUpperCase()} CENTER</div>}
            {[...listStats].reverse().map(({k,l,s})=>{
              const val = levelFromTotalXP(ch.stats[k]||0);
              const pct = val/100;
              const gained = periodStats ? Math.round(periodStats[k]||0) : null;
              return (
                <div key={k} style={{padding:"1.5px 0 1.5px",borderBottom:`0.5px solid rgba(39,54,43,0.5)`}}>
                  {/* abbrev | label | value */}
                  <div style={{display:"flex",alignItems:"center",gap:"3px"}}>
                    <span style={{...dsp("7.5px",AC(STAT_COLORS[k]),400,"0.08em"),minWidth:"22px"}}>{s}</span>
                    <span style={{...body("9.5px",C.muted),lineHeight:1.2}}>{l}</span>
                    <span style={{...body("9.5px",C.sage),marginLeft:"auto",textAlign:"right"}}>{gained===null ? val : (gained>0?`+${gained}`:"·")}</span>
                  </div>
                  {/* slider in dev mode only */}
                  {devMode && (
                    <input
                      type="range" min="1" max="100" value={val}
                      onChange={e=>setStatVal(k,e.target.value)}
                      className="dev-slider"
                      style={{
                        width:"100%", height:"3px", marginTop:"0", display:"block", margin:"0", padding:"0",
                        background:`linear-gradient(to right,${C.sageB} 0%,${C.sageB} ${pct*100}%,${C.bord} ${pct*100}%,${C.bord} 100%)`,
                        borderRadius:"2px",
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── COMPACT TOTALS ROW ── */}
      <div style={{margin:"10px 14px 0",display:"flex"}}>
        {[
          {l:"DAYS PRACTICED",  v:daysPracticed===0?"—":`${daysPracticed} ${daysPracticed===1?"day":"days"}`},
          {l:"TOTAL TIME",      v:`${Math.floor(totalMin/60)}h ${totalMin%60}m`},
          {l:"LONGEST SESSION", v:`${Math.floor(longestMin/60)}h ${longestMin%60}m`},
        ].map(({l,v},i)=>(
          <div key={l} style={{flex:1,padding:"9px 6px",textAlign:"center"}}>
            <div style={{...dsp("6.5px",INK(0.72),400,"0.12em"),marginBottom:"3px"}}>{l}</div>
            <div style={{...body("13px",INK(0.48))}}>{v}</div>
          </div>
        ))}
      </div>



      {/* ── JOURNAL / LOGS now float flanking the anchor button (rendered in App) ── */}
    </div>
  );
}

const ACT1_CHAPTERS=[
  {n:1,title:"The Current",                sub:"Recognition",                        state:"active"},
  {n:2,title:"The Doorway",               sub:"Where attention goes, energy flows",  state:"locked"},
  {n:3,title:"The First Ground",          sub:"A place in the world",               state:"locked"},
  {n:4,title:"Foundations of Mastery",    sub:"The hidden foundations",              state:"locked"},
  {n:5,title:"The Living World",          sub:"The oldest teacher",                 state:"locked"},
  {n:6,title:"Cultivating the Capacities",sub:"The invisible harvest",              state:"locked"},
  {n:7,title:"The Three Fires",           sub:"Centers of being",                   state:"locked"},
];
// Short onboarding intro — shown once, before the user names themself.
// Full myth (all 5 scenes, including the original "the climb") lives in
// Chapter 1's in-quest reading, below — nothing here is duplicated there.
const ONBOARDING_SCENE=[
  {label:"the invitation",body:[
    "Welcome to Ascend: Infinite Potential.",
    "Every civilization is shaped by the people who create it.",
    "The world grows more whole as its people grow more present, more capable, more connected to one another.",
    "Infinite Potential is a cultivation game designed to help you develop those capacities — through real-world practice, meaningful quests, and community.",
    "This is not about escaping life.",
    "It is about learning to participate in it more fully.",
    "It's time to reclaim your power.",
  ]},
];
const DRIFT_SCENES=[
  {label:"i · the current situation",body:[
    "Throughout the ages we have advanced rapidly.",
    "Our evolutionary energy and focus have grown our intelligence significantly.",
  ]},
  {label:"ii · the direction",body:[
    "Our consciousness as a species has gravitated to our heads.",
    "Now that movement of evolutionary power is spilling outward, into screens and technology.",
    "For what purpose? For whose gain?",
  ]},
  {label:"iii · the crisis",body:[
    "Losing our center, losing our true identity, has been reflected in the outer world.",
    "A thousand ways to apocalypse loom while mental health suffers and anxiety rises.",
  ]},
  {label:"iv · the return",body:[
    "The outer reflects the inner, and the solution is found there.",
    "Reclaim attention.\nReturn to the present.\nRemember your true self and purpose.",
    "Before we climb, we must first stand: anchored in ourselves, in the here and now.",
  ]},
];
const DOORWAY_SCENES=[
  {label:"i · the power of attention",body:[
    "Where attention goes, energy flows.",
    "Not as metaphor. As fact: felt in the body, demonstrated across centuries of practice.",
    "You carry a power you have barely touched. It has been waiting here the whole time.",
  ]},
  {label:"ii · your home",body:[
    "Your body is the home of your consciousness.",
    "Most live outside, in the wilderness, full of predators, preferring the empty promises to cleaning up the mess inside. Little do they know, with some hard work and right intention, they can inhabit a glorious mansion, full of indescribable treasure.",
  ]},
  {label:"iii · renovation method",perPage:4,body:[
    "To restore your mansion, three primary conditions must be established.",
    "Alignment: a proper foundation is essential for a good house.",
    "Relaxation: this is cleaning the mess, which prevents freedom, flow, and wellbeing.",
    "Breath: this is your workforce, vitality, and bliss.",
  ]},
  {label:"iv · open the door",body:[
    "It is time.",
    "You will find many things inside.",
    "Steel your intent, take courage, and open the door.",
  ]},
];
const DRIFT_PRACTICES=[
  {t:"Anchor once today",d:"Begin where everything begins — attention, home, in the body."},
  {t:"Ten minutes outside, no phone",d:"Let the living world have your attention for once."},
  {t:"Catch the pull",d:"Notice one moment your attention leaves your body for a screen. Don't fight it — just see it."},
];



const MASTERY_SCENES=[
  {label:"integration",body:[
    "Now that you know the three methods of renovation, we can integrate them into life. We start with the most common activities.",
    "Sit.\nStand.\nWalk.",
    "Each is incredibly beneficial in its own way.\nEach contains endless depth of mastery and cultivation.",
  ]},
];

const PLACED_SCENES=[
  {label:"claim your ground",body:[
    "Anchor your cultivation session to the map to reveal the nature around you.",
  ]},
];

const LIVING_WORLD_SCENES=[
  {label:"the oldest teacher",body:[
    "Long before there were books, there were forests. Long before there were philosophies, there were mountains. Long before there were teachers, there was the wind moving through the trees.",
    "The living world has contained wisdom far longer than any human tradition. It has much to teach those willing to listen.",
  ]},
];

const GROWING_SCENES=[
  {label:"directing attention",body:[
    "Just as our attention has been gathering in our heads, we can direct it anywhere we choose in the body.",
    "Here, we can track where we choose to rest our attention.",
  ]},
];

const THREE_FIRES_SCENES=[
  {label:"the three centers",body:[
    "Three primary centers.",
    "Upper-Wisdom (Head)\nMiddle-Heart (Chest)\nLower-Vitality (Belly)",
    "These three centers appear again and again across cultures. Each is an entire realm within us, the three primary rooms of the mansion.",
    "Light their fires.",
  ]},
];


const CONTEMPLATIONS=[
  "The map is useful. The terrain is real.",
  "Clarity is not achievement. It is uncovering.",
  "The tree reaches upward because it is rooted.",
  "The breath was already happening.",
  "Presence is what remains when nothing is withheld.",
  "Stillness is the fullest possible presence.",
  "What you practice, you become.",
  "The body does not change in dramatic moments.",
  "Return. Again. That is the practice.",
  "Mastery begins with the forms of a life.",
  "Release is not rest. It is deliberate softening.",
  "The vertical axis is not posture. It is will made physical.",
  "Ground does not disappear when things get difficult. It deepens.",
  "Alignment is where root and will meet.",
  "What is difficult in a new place becomes easier in a familiar one.",
  "The outer map and the inner map are the same map.",
  "Wisdom is the quality of attention itself.",
  "Peace flows naturally from depth.",
  "The heart can be open or closed. These are not metaphors.",
  "Nothing needs to be excluded for reality to be real.",
  "Detachment is intimacy without captivity.",
  "Life expresses itself freely when nothing false is left to carry.",
  "Orientation matures quietly, in ordinary moments.",
  "The still water does not manufacture its reflection.",
  "Practice in the same location. Build something there.",
];
const todayContemplation = () => {
  const d=new Date(), start=new Date(d.getFullYear(),0,0);
  const day=Math.floor((d-start)/86400000);
  return CONTEMPLATIONS[day%CONTEMPLATIONS.length];
};

/* Titles derive from level. Post-level-10 titles will become class-dependent
   once the class system is implemented. */
function levelToTitle(lvl){
  if(lvl<5)  return "Seeker";
  if(lvl<10) return "Practitioner";
  if(lvl<20) return "Anchorholder";
  if(lvl<35) return "Steward";
  if(lvl<50) return "Keeper";
  if(lvl<70) return "Elder";
  if(lvl<90) return "Sage";
  return "Masterful";
}


const CHAPTER_MOODS = {
  1: { bg1:"#08090f", bg2:"#0d1220", accent:"#6b8fa8", wisp:"rgba(90,120,170,0.07)" },  // drift — cool blue-grey fog
  2: { bg1:"#110e06", bg2:"#1c1608", accent:"#c9a84c", wisp:`rgba(${C.goldRGB},0.07)` },  // doorway — amber threshold
  3: { bg1:"#07100a", bg2:"#0a1a0c", accent:"#7aa060", wisp:"rgba(90,150,80,0.07)"  },  // mastery — deep forest
  4: { bg1:"#0f0c08", bg2:"#1a1408", accent:"#a08a60", wisp:"rgba(160,128,80,0.07)" },  // placed — earth
  5: { bg1:"#081208", bg2:"#0b1e0c", accent:"#98c870", wisp:"rgba(120,200,80,0.09)"  }, // living world — vivid green
  6: { bg1:"#0e0e04", bg2:"#181804", accent:"#c8b840", wisp:"rgba(200,180,50,0.07)" },  // growing — gold
  7: { bg1:"#120808", bg2:"#200a04", accent:"#c86030", wisp:"rgba(200,90,40,0.08)"  },  // three fires — ember
};
const DEFAULT_MOOD = { bg1:"#0d1410", bg2:"#0d1410", accent:"#7aa060", wisp:"rgba(90,150,80,0.07)" };

const CHAPTER_REQUIREMENTS = {
  1: { needsRead:true },
  2: { needsRead:true, subQuests:true,
      practice:{ desc:"Read each Anchor in the Library, then practice after each one. Then carry them into the day.",
        check:(ss,libReadAt,pins,chStats,jEnt,way,cs)=>{
          const q=ss.filter(s=>s.xp>0).length;
          return ANCHOR_SUBQUESTS.every(sq=>libReadAt[sq.libId]!==undefined && q>libReadAt[sq.libId]) && anchorStepDone(cs);
        }
      }
    },
  3: { needsRead:true, practice:{ desc:"Anchor a session and pin it to your map.",
      check: (ss,libReadAt,pins) => pins.some(p=>p.id&&!p.id.startsWith("seed")) } },
  4: { needsRead:true,
      libRequired:["sit_prac","stand_prac","walk_prac"],
      practice:{ desc:"Read each form in the Library, then practice Sit, Stand, and Walk — at least 5 minutes each.",
        subChecks:[
          {label:"Sit · 5 min", typeId:"sitting",  anchorType:"sitting"},
          {label:"Stand · 5 min",typeId:"standing", anchorType:"standing"},
          {label:"Walk · 5 min", typeId:"walking",  anchorType:"walking"},
        ],
        check: ss => ["sitting","standing","walking"].every(t=>ss.some(s=>s.typeId===t&&(s.elapsed||0)>=300)) } },
  5: { needsRead:true, practice:{ desc:"Complete one walking session outside.",
      check: ss => ss.some(s=>s.typeId==="walking"&&s.xp>0) } },
  6: { needsRead:true, practice:{ desc:"Build each capacity to 30 XP — practice across all forms.",
      subChecks:[
        {label:"Root",      key:"str", xpTarget:30},
        {label:"Energy",     key:"vit", xpTarget:30},
        {label:"Will",      key:"wil", xpTarget:30},
        {label:"Openness",  key:"hrt", xpTarget:30},
        {label:"Voice",     key:"voi", xpTarget:30},
        {label:"Clarity",   key:"wis", xpTarget:30},
        {label:"Alignment", key:"ali", xpTarget:30},
      ],
      check: (ss,lr,pins,stats) => ["str","vit","wil","hrt","voi","wis","ali"].every(k=>(stats[k]||0)>=30) } },
  7: { needsRead:true,
      libRequired:["presence_ctr","heart_ctr","wisdom_ctr"],
      practice:{ desc:"Read each Center in the Library. Complete one 5-minute session for each — with awareness landing on that center.",
        subChecks:[
          {label:"Vitality · Lower", centers:["root","belly","solar_plexus"], anchorType:"sitting"},
          {label:"Heart · Chest",    centers:["chest"],                        anchorType:"sitting"},
          {label:"Wisdom · Upper",   centers:["head","top"],                   anchorType:"sitting"},
        ],
        check: ss => {
          const hasLand=(s,ids)=>{ const l=Array.isArray(s.awarenessLanding)?s.awarenessLanding:(s.awarenessLanding?[s.awarenessLanding]:[]); return ids.some(id=>l.includes(id)); };
          return [["root","belly","solar_plexus"],["chest"],["head","top"]].every(ids=>ss.some(s=>hasLand(s,ids)&&(s.elapsed||0)>=300));
        } } },
};

const LIBRARY_AUTHORED = [
  /* ── ANCHORS ── */
  { id:"alignment", unlock:2, section:"Anchors", title:"Alignment", sub:"The Vertical Axis", sc:"str",
    body:[
      "Alignment is not only about sitting up straight. It is about establishing a vertical axis through the body — a living line from the crown of the head, through the spine, into the earth. When this line is present, awareness can travel freely downward. When it collapses, energy pools in the head.",
      "The adjustment is subtle. A gentle lengthening upward through the crown — as if a thread were lifting it. Shoulders softening away from the ears. The spine finding its natural height: not forced, not military, simply present in its full length.",
      "Alignment is the first condition because without the vertical channel, the other two conditions cannot complete their work. Presence needs a path to travel."
    ],
    practice:"Begin your next Sit by feeling your sitting bones on the ground. Let that contact be real. Then allow the crown to rise — just slightly. Notice what happens to your chest, and to your breath." },

  { id:"release", unlock:2, section:"Anchors", title:"Release", sub:"Deliberate Softening", sc:"hrt",
    body:[
      "Release is not rest. It is the deliberate softening of what no longer needs to be braced. The body carries tension it does not need — jaw, shoulders, belly — accumulated across years of stress, effort, and unprocessed experience. Most people do not notice it because it has always been there.",
      "The key distinction: you are not fighting the tension. You are bringing awareness to it and allowing it to respond. Noticing is enough. The body, when seen clearly, often releases on its own.",
      "Each small softening opens more of the channel. What was blocked at the shoulders begins to descend into the chest. What was gripped in the belly releases toward the ground. Release is how awareness sinks."
    ],
    practice:"Scan slowly from scalp to hips. At each area, just notice — are you holding? If you find tension, let one exhale carry some of it away. You do not need to clear it completely. Even a small softening changes the conditions." },

  { id:"breath", unlock:2, section:"Anchors", title:"Breath", sub:"The Current Already Moving", sc:"wis",
    body:[
      "The breath is already happening. That is what makes it different from the other anchors — it requires no adjustment, only attention. Not the breath you think you should have. The one that is actually moving right now — shallow or deep, smooth or uneven.",
      "When awareness follows the breath without trying to change it, something shifts naturally. The breath tends to slow on its own. The belly softens. Awareness follows it downward, toward the center of gravity in the lower body.",
      "The breath is always available as a return. When attention scatters into thought or reaction — the breath is already there, patient, waiting to be followed back down."
    ],
    practice:"Without changing anything, feel one complete breath cycle. The sensation of air entering. The slight pause at the top. The release of the exhale. The stillness before the next begins. Just one cycle, completely felt." },


  { id:"placed", unlock:4, section:"Practices", title:"Placed Practice", sub:"A place in the world", sc:"ali",
    body:[
      "To practice in a specific location, repeatedly, is to build something there — not in the walls, but in the practitioner who keeps returning. The body remembers. What is difficult in a new place becomes easier in a familiar one. What was effortful in the beginning becomes natural with return.",
      "Marking your practice locations is not ceremony. It is the beginning of mapping your inner territory onto the outer world. The two maps are more related than they first appear. Where you practice shapes how you practice. And over time, your practice shapes where you feel most yourself.",
      "The practitioner who knows their practice ground has an anchor the practitioner without one never will."
    ],
    practice:"Return to the same location for three consecutive sessions. Notice whether anything changes — in the quality of attention, in how quickly the conditions arrive, in what the place begins to hold." },

  /* ── CAPACITIES ── */
  { id:"str_cap", unlock:6, section:"Capacities", title:"Root", sub:"Groundedness", sc:"str",
    body:[
      "Root is the capacity to remain present in the body under pressure — not as rigidity, but as rootedness. The quality of a tree that bends in wind without being uprooted. Ground does not disappear when things get difficult; it deepens.",
      "Most modern people live from the neck up. Root is what restores the lower half — the legs, the hips, the belly — to active awareness. When Root is present, difficulty does not scatter you. You can be moved without being swept away.",
      "Root is cultivated by returning, again and again, to the felt sense of the body in contact with the earth."
    ] },
  { id:"vit_cap", unlock:6, section:"Capacities", title:"Energy", sub:"Aliveness", sc:"vit",
    body:[
      "Vitality is not energy as performance. It is the underlying aliveness that makes sustained engagement possible — the difference between functioning and truly inhabiting your life.",
      "Chronically depleted vitality is so common it has become normal. Many people cannot remember what it feels like to be genuinely energized. Vitality returns not through stimulation but through restoration — through presence, breath, rest, and the gradual release of unnecessary holding.",
      "As Vitality builds, ordinary moments begin to carry more weight. Food tastes more vivid. Rest becomes actual rest. The body returns to being somewhere worth living."
    ] },
  { id:"wil_cap", unlock:6, section:"Capacities", title:"Will", sub:"Direction", sc:"wil",
    body:[
      "Will is the capacity to direct attention and act from intention rather than reaction. Not willpower as self-coercion — the white-knuckled forcing of behavior — but will as alignment between inner state and outer action.",
      "Reactive will is scattered, effortful, and exhausting. Aligned will is quiet, sustained, and surprisingly powerful. The difference is in the source: reactive will fights against the present; aligned will moves from it.",
      "Will develops as you practice choosing where attention goes — returning it, again and again, to what matters, rather than following the loudest pull."
    ] },
  { id:"hrt_cap", unlock:6, section:"Capacities", title:"Openness", sub:"Receptivity", sc:"hrt",
    body:[
      "Openness is the capacity to meet experience without armor — to be genuinely affected by what is happening without being destroyed by it. The heart can be open or closed, soft or guarded. These are not metaphors. They are lived, physiological states.",
      "A defended heart is efficient but thin. Life reaches you, but without depth. An open heart is more permeable to both difficulty and beauty. More contact, more aliveness, more real connection.",
      "Openness is not the same as vulnerability without discernment. It is the willingness to be moved — while remaining, underneath, rooted."
    ] },
  { id:"voi_cap", unlock:6, section:"Capacities", title:"Voice", sub:"Expression", sc:"voi",
    body:[
      "Voice is not only speech. It is the capacity to bring inner truth into outer form — through words, movement, creativity, or presence. When Voice is clear, what you express matches what you actually are.",
      "Most suppression of voice is not chosen. It accumulated gradually — in environments where certain expressions were unsafe, unwelcome, or simply never modeled. Voice returns as the inner and outer become less divided.",
      "Strong Voice does not mean speaking more. It means what you do express carries weight — it comes from somewhere real."
    ] },
  { id:"wis_cap", unlock:6, section:"Capacities", title:"Clarity", sub:"Perception", sc:"wis",
    body:[
      "Clarity is the capacity to perceive what is actually here — without the distortion of assumption, projection, fear, or wishful thinking. Not knowledge accumulated, but the quality of attention itself.",
      "Clarity is not certainty. It is something more useful: the ability to see clearly enough to respond well, even without complete understanding. The still water that reflects without distortion.",
      "As Clarity deepens, decisions become less effortful. Not because life gets simpler, but because the signal-to-noise ratio improves. What matters becomes visible. What does not matter falls away."
    ] },
  { id:"ali_cap", unlock:6, section:"Capacities", title:"Alignment", sub:"Integrity", sc:"ali",
    body:[
      "Alignment is the capacity for body, mind, action, and intention to move as one — without the internal friction that comes from living divided. When Alignment is present, you do not have to manage yourself. You simply move.",
      "Most people know what it feels like to act out of alignment — the vague dissonance of doing something that contradicts what they actually value. Alignment is what it feels like to act from the same place you stand.",
      "Alignment is not perfection. It is the ongoing practice of honesty — choosing, again and again, to close the gap between what you know and how you live."
    ] },

  /* ── CENTERS ── */
  { id:"presence_ctr", unlock:7, section:"Centers", title:"Vitality Center", sub:"Root · Energy · Will", sc:"str",
    body:[
      "The Vitality Center is the seat of embodied power — the lower body, the hips, the ground. When the three capacities of this center are developed, there is a quality of being fully here: not just intellectually present, but physically, energetically inhabited.",
      "Root provides the ground. Energy provides the fuel. Will provides the direction. Together they form the capacity to show up fully and remain present under pressure — not as effort, but as nature.",
      "In many traditions, this center is called the hara, the dantien, the seat of will. It is not a metaphor. It is felt in the body as density, steadiness, and a sense of being genuinely inhabited."
    ] },
  { id:"heart_ctr", unlock:7, section:"Centers", title:"Heart Center", sub:"Will · Openness · Voice", sc:"hrt",
    body:[
      "The Heart Center is the seat of connection — the bridge between the grounded self and the world. Will gives it direction. Openness gives it permeability. Voice gives it expression. Together they form the capacity to be genuinely in relationship.",
      "When the Heart Center is developed, life feels less like something happening to you and more like something you are in contact with. Other people become more real. Encounters carry more depth.",
      "The Heart Center does not require emotional openness at all times. It requires the capacity for contact — the ability to be present with what is actually here, in another person, in a moment, in yourself."
    ] },
  { id:"wisdom_ctr", unlock:7, section:"Centers", title:"Wisdom Center", sub:"Voice · Clarity · Alignment", sc:"wis",
    body:[
      "The Wisdom Center is the seat of orientation — the upper body, the head, the eyes. It does not dominate the other centers; it orients them. Without wisdom, strength has no direction. Without clarity, openness has no discernment.",
      "Voice brings inner truth into expression. Clarity removes distortion from perception. Alignment brings coherence between what is known and how life is lived. Together they form the capacity to navigate — to see clearly, speak honestly, and move with integrity.",
      "In many traditions, the head is not the seat of wisdom but the receiver of it — the instrument through which wisdom, arising from depth, finds form."
    ] },

  /* ── PRACTICES ── */
  { id:"sit_prac", unlock:3, section:"Practices", title:"Sitting Practice", sub:"Presence · Clarity · Alignment", sc:"ali",
    body:[
      "Sitting practice is the foundation. Not because stillness is more valuable than movement, but because it removes the most variables — there is nowhere to go, nothing to accomplish, no external demand. What remains is you, the breath, and whatever arises.",
      "Begin with the three conditions: vertical axis established, unnecessary tension released, breath felt as it is. Then remain. Not by forcing stillness, but by returning — again and again — each time attention moves.",
      "The quality that develops most through sitting is not calm. It is the capacity to remain. To be with difficulty, discomfort, and the rising tide of thought — without fleeing, without forcing — and to return, each time, to ground."
    ],
    practice:"5 minutes is enough to begin. Find a position where the spine can be upright without strain. Set no goal other than to remain. When you leave, notice if anything is different — not in thought, but in the body." },

  { id:"stand_prac", unlock:3, section:"Practices", title:"Standing Practice", sub:"Root · Will · Alignment", sc:"str",
    body:[
      "Standing practice is one of the oldest forms in the world, central to virtually every martial and contemplative tradition that survived long enough to matter. The body under load — gravity pulling down, awareness pulling up — is a different laboratory than the cushion.",
      "What standing develops that sitting cannot: the relationship between the lower body and the ground. The legs, the hips, the subtle engagement of the postural muscles — these become available in a new way when you simply stand, without doing anything else, and attend.",
      "Begin with feet hip-width apart, knees slightly soft, spine aligned. Feel the ground. Feel the weight. Stay."
    ],
    practice:"Start with 3 minutes. Feet hip-width, knees soft, arms at your sides. Feel your weight drop into your feet. Let the crown rise. Notice what the body does when you simply stand and attend to it." },

  { id:"walk_prac", unlock:3, section:"Practices", title:"Walking Practice", sub:"Will · Openness · Root", sc:"wil",
    body:[
      "Walking practice is not walking mindfully. It is bringing the conditions of practice — vertical alignment, released tension, breath awareness — into movement itself. The result is ordinary walking made real.",
      "Most people walk to get somewhere. Walking practice has no destination. The walk is the practice — not the scenery, not the thoughts, not the podcasts. The felt sense of each step, the movement of the body through space, the breath that continues underneath.",
      "Walking practice integrates the body and the world. What was cultivated in stillness becomes available in motion. This is the bridge between formal practice and daily life."
    ],
    practice:"10 minutes without a destination or device. Establish alignment before you begin walking. Let the pace be slower than normal. Feel the contact of each step. Notice when the mind leaves and return to the body each time." },

  /* ── PATH SKILLS (barebone stubs — fill detailed instruction later) ── */
  { id:"lib_w_kick", unlock:0, section:"Path Skills", pathId:"martial", pathName:"Martial Artist", skillUnlockQuest:"w_kick",
    title:"Kick", sub:"Power on one leg", sc:"str",
    body:[
      "A kick asks more of the root than a punch. One leg leaves the ground, so your balance narrows to a single point, and the power still has to travel the same path: up from the ground, through the hip, and out through the leg.",
      "Every kick has four parts: chamber (lift the knee), extend (strike), re-chamber (bring the leg back along the same line), and set down. Skip the re-chamber and you're off balance and easy to catch.",
      "Front kick: lift the knee straight up in front, then snap the lower leg out and strike with the ball of the foot, toes pulled back. It pushes or stops someone coming forward.",
      "Roundhouse kick: pivot on the supporting foot until its heel points toward the target. Lift the knee to the side and turn the hip over, so the shin or top of the foot travels in an arc. The pivot is where the power comes from; a stiff supporting foot strains the knee.",
      "Side kick: lift the knee across the body, turn the hip and the supporting foot away, and drive the heel straight out sideways. The body, hip and heel form one line. It is strong but slow, so chamber it cleanly.",
      "Back kick: turn your back to the target, look over your shoulder, and drive the heel straight back, like a horse. Keep the leg close to the body; letting it swing out to the side turns it into a weak spinning kick.",
      "Stand tall on the supporting leg with the knee soft, hands up, spine upright. If you lean back to get the leg up, lower the kick. A low, balanced kick beats a high, wobbly one. Warm up first, and stretch the hips, hamstrings and quads afterward; the Stretch practice in the Healer class is a good place to start.",
      "Form first, height later. Switch legs often so both sides learn equally."
    ],
    practice:"Kick the air slowly, ten per leg for each kick: front, roundhouse, side, back. Chamber, extend, re-chamber, set down. Keep going until you reach 100 kicks, resting whenever balance or form slips." },


  { id:"lib_w_punch", unlock:0, section:"Path Skills", pathId:"martial", pathName:"Martial Artist", skillUnlockQuest:"w_punch",
    title:"Punch", sub:"Power from the ground", sc:"str",
    body:[
      "A punch is not thrown by the arm. The power starts at the ground, travels up through the legs, turns through the hips and waist, and only arrives at the fist at the end. The arm is where it lands.",
      "Stance: feet shoulder-width, one foot forward, knees soft, spine tall. Hands up, the lead hand at cheek height, the rear hand by the chin. Elbows in, chin slightly down.",
      "The fist: fingers curled tight, thumb wrapped outside across the first two fingers, never inside. Keep the wrist straight in line with the forearm and aim to land on the first two knuckles. Stay relaxed while the punch travels and tighten only at impact.",
      "Jab: the lead hand straight out from the guard, a quick push off the lead foot, the shoulder rising to cover the chin. It's fast and light. It measures distance and sets up everything else.",
      "Cross: the rear hand straight out. Push off the back foot, turn the back heel out, rotate the hips and shoulders toward the target. This is the power punch, and it comes from the turn, not the reach.",
      "Hook: the lead hand travels in a short horizontal arc, elbow bent about 90 degrees and level with the fist. Turn the lead foot and hip into it. Keep it tight; a wide hook is slow and leaves you open.",
      "Uppercut: a short punch rising from below, palm facing you. Dip slightly at the knees, then drive up with the legs and turn the hip. It travels a hand's length, not an arm's.",
      "After every punch, bring the hand straight back to guard along the line it went out, as fast as it left. Form first, speed later. Stop and reset if you notice yourself leaning, reaching, or punching with the arm alone."
    ],
    practice:"In your stance, throw each punch slowly ten times per side: jab, cross, hook, uppercut. Then mix them. Count only the punches that started from the ground, until you reach 100." },


  { id:"lib_w_footwork", unlock:0, section:"Path Skills", pathId:"martial", pathName:"Martial Artist", skillUnlockQuest:"w_footwork",
    title:"Footwork", sub:"The root in motion", sc:"wil",
    body:[
      "Footwork is how the root moves. Horse Stance taught you to stand your ground. Footwork keeps that ground with you while you step, turn and shift, so you stay stable and ready to strike at any moment.",
      "Start from your stance, a little wider than your shoulders, knees soft, spine tall. Keep your head at the same height as you move. If it bobs up and down, you are lifting out of your root.",
      "At every moment one leg carries the weight and the other is free. Learn to feel which is which. Never cross your feet, and never let the stance collapse into a narrow line.",
      "Step and slide: to go forward, the front foot steps and the back foot follows the same distance. To go back, the back foot steps and the front follows. Sideways works the same way: the foot nearest the direction moves first.",
      "Pivot: turn on the ball of the front foot, swinging the back foot around, to change the angle without giving ground. Quarter turns at first.",
      "Switch: a small hop that swaps which foot is forward. Keep it low and quick, and land in stance, not upright.",
      "Accuracy first, then control, then stability, then speed. A step you can place exactly where you meant to is worth more than a fast one you cannot."
    ],
    practice:"Choose a line on the floor. Step and slide forward along it five times, then back five times, then side to side. Add pivots and switches. Keep your height level. Repeat until 5 minutes of Footwork are done." },


  { id:"lib_h_stretch", unlock:0, section:"Path Skills", pathId:"healer", pathName:"Healer", skillUnlockQuest:"h_stretch",
    title:"Stretch", sub:"After training", sc:"vit",
    body:[
      "Stretching keeps the muscles you train long, strong and free of strain. Strength built without length turns into stiffness; a stretch after training is how the work settles in.",
      "How to stretch: hold each position about 30 seconds. Breathe slowly, and let the exhale soften you a little deeper. Never bounce, and never push into pain. Stop at a strong, even pull.",
      "For Pushups: doorway chest stretch, cross-body shoulder stretch, wrist stretch (palm out, fingers pointing down).",
      "For Squats: standing quad stretch, standing hamstring reach, calf stretch against a wall, figure-four glute stretch.",
      "For Core: cat-cow, child's pose, low-lunge hip flexor stretch, seated twist.",
      "For Running: the calf, quad, hamstring and hip flexor stretches above."
    ],
    practice:"Pick three stretches, hold each for 30 seconds per side, and repeat the round until 15 minutes are done. Or use your own." },

  CHANT_LIBRARY_STUB,

  /* ── WARRIOR ── */
  { id:"lib_w_trial", unlock:0, section:"Path Skills", pathId:"warrior", pathName:"Warrior", skillUnlockQuest:"w_trial",
    title:"Warrior Trial", sub:"Belly, root, will", sc:"str",
    body:[
      "The Warrior's power has three sources, and the trial asks you to find each one before you use it. Three sessions, three minutes each, with attention resting in a different place every time.",
      "Sit, and rest attention in the belly, a few fingers below the navel. This is the seat of vitality. Let the breath move it. You are not building anything yet, only finding where the fuel is kept.",
      "Stand, and let attention sink into the legs and feet, and the ground under them. This is the root. Strength that has no ground to push from has nowhere to come from.",
      "Walk, and keep attention at the solar plexus, just under the breastbone. This is will, the part that moves you forward. Feel each step begin there.",
      "After each session, choose the center you held. Honest selection matters more than a perfect session."
    ],
    practice:"Sit, Stand and Walk for three minutes each: belly, then root, then solar plexus. Choose that center on the review screen after each one." },

  { id:"lib_w_strength", unlock:0, section:"Path Skills", pathId:"warrior", pathName:"Warrior", skillUnlockQuest:"w_strength",
    title:"Strength Training", sub:"Pushups, Squats, Core", sc:"str",
    body:[
      "Three movements cover most of the body: Pushups for the upper body, Squats for the legs, Core for the trunk that connects them. The anchors still apply. Align the spine, release what doesn't need to work, and keep the breath moving: exhale on the effort, inhale on the return.",
      "Pushups: hands under the shoulders, body in one line from head to heels. Lower the chest toward the floor with the elbows angled back about 45 degrees, not flared out, then press away. Easier: hands on a wall, a table or a bench, or knees down. Harder: feet raised, a slow three-second lowering, or hands close together.",
      "Squats: feet about shoulder-width, toes slightly out. Sit the hips back and down as if into a chair, knees tracking over the toes, chest up, heels down. Go as deep as you can while keeping the back straight, then stand by pushing the floor away. Easier: squat to a chair and stand back up. Harder: a pause at the bottom, split squats, or a slow lowering.",
      "Core: the trunk's job is to hold the spine steady, so most core work is about resisting movement. Plank: forearms under shoulders, body in one line, belly drawn in. Dead bug: on your back, arms and knees up, slowly lower the opposite arm and leg without letting the lower back lift. Hollow hold, leg raises and sit-ups also count. Keep the lower back from arching and breathe through it.",
      "Count only full, clean reps, and stop each set one or two reps before form breaks. The totals accumulate across sessions. Spread them over days. Muscle is built in the rest between sessions as much as in the sessions themselves."
    ],
    practice:"Do a few sets of each movement at the level that lets you keep good form. Log the counts. Repeat across sessions until 100 Pushups, 100 Squats and 50 Core." },


  { id:"lib_w_run", unlock:0, section:"Path Skills", pathId:"warrior", pathName:"Warrior", skillUnlockQuest:"w_run",
    title:"Light Footed", sub:"Running quietly", sc:"wil",
    body:[
      "Ten kilometres, accumulated however you like. One long run or many short ones; the distance is the same. The aim is not only distance. It is to run light: so softly that your feet make as little sound as possible.",
      "Listen to your feet. A loud slap or thud means you are landing heavily, usually heel-first with the foot out in front of the body, braking with every step. Quiet feet mean the landing is under you and the legs are absorbing it.",
      "Land under the hips, not out in front. Let the foot touch down on the midfoot or forefoot with the knee slightly bent, and let the heel kiss the ground afterward. Imagine running across thin ice, or past someone sleeping.",
      "Shorter, quicker steps. Most people overstride. Around 170 to 180 steps a minute is a common target; count your steps for 15 seconds and multiply by four. Lift the feet rather than pushing them out ahead.",
      "Run tall: head level, chest open, a slight lean forward from the ankles, not the waist. Arms swing forward and back, not across the body, with the shoulders soft.",
      "Choose a pace at which you could still speak in full sentences. Walk whenever you need to; walking breaks are part of running. Build distance gradually, and change form gradually too: landing further forward works the calves harder, so give them time.",
      "Running barefoot for a few minutes on grass or sand teaches light feet faster than any instruction, because the ground tells you immediately when you land hard."
    ],
    practice:"Run at a conversational pace. For one minute at a time, listen only to your footfalls and make them as quiet as you can. Log the distance after each run until 10 km is reached." },


  { id:"lib_w_discipline", unlock:0, section:"Path Skills", pathId:"warrior", pathName:"Warrior", skillUnlockQuest:"w_discipline",
    title:"Discipline", sub:"What you refuse", sc:"wil",
    body:[
      "Strength is what you can do. Discipline is what you can decline. A Do not is one thing you choose not to do for the day: sugar, the phone in bed, a drink, a complaint, the snooze button.",
      "Choose something real but within reach. A Do not you break every day teaches you that your word doesn't hold. One you keep teaches the opposite, and that lesson is the actual training.",
      "Set it in the Quest tab under Daily, in the Warrior section. At the end of the day, check it if you kept it. There is no streak and no penalty. A missed day is just a day not counted.",
      "When it gets easy, keep it anyway, or choose a harder one. The point was never the thing itself. It is the muscle that says no."
    ],
    practice:"Set one Do not under Daily → Warrior. Keep it, and check it at the end of each day you do. Three kept days complete the quest." },

  { id:"lib_w_measure", unlock:0, section:"Path Skills", pathId:"warrior", pathName:"Warrior", skillUnlockQuest:"w_measure",
    title:"The Measure", sub:"Your continuous maximum", sc:"str",
    body:[
      "A continuous maximum is the most you can do in one unbroken set: no rest, no pausing at the top, form intact. It is an honest measure of where you are right now.",
      "Test each one fresh. Warm up first, then do a single set of Pushups, Squats and Core to the point where the next rep would break your form, and stop there. For Run, run as far as you can at an even pace without stopping or walking.",
      "Log the count for each in the session. These numbers become your baseline. They are not a grade. They are a starting line you'll be glad to look back on.",
      "Test one movement per session if that feels better, or all of them in one. Rest well between."
    ],
    practice:"Warm up, then do one unbroken set to your limit for each movement and log the count. Do the same for one continuous run." },

  { id:"lib_w_cold", unlock:0, section:"Path Skills", pathId:"warrior", pathName:"Warrior", skillUnlockQuest:"w_cold",
    title:"Cold Exposure", sub:"Steady in the cold", sc:"wil",
    body:[
      "Cold triggers an immediate alarm in the body: a gasp, fast breathing, the urge to get out. The practice is not enduring that alarm by force. It is staying calm inside it.",
      "Start small. End a normal shower with 30 seconds of cold. When the gasp comes, breathe out slowly through the mouth, longer out than in. Relax the shoulders and jaw. After a few breaths, the alarm settles.",
      "Add time gradually, a few seconds at a time over weeks. Cold air, a cold shower, or a cold swim all count.",
      "Be careful. Never swim in cold open water alone, and never hold your breath or breathe hard before going under. Leave at the first sign of shivering you can't control, numbness, or confusion. If you have a heart condition or high blood pressure, ask a doctor first."
    ],
    practice:"End a shower with 30 seconds to a minute of cold water. Breathe out slowly until the body settles. Mark it complete afterward." },

  { id:"lib_w_proving", unlock:0, section:"Path Skills", pathId:"warrior", pathName:"Warrior", skillUnlockQuest:"w_proving",
    title:"The Proving", sub:"Every measure in one session", sc:"str",
    body:[
      "The Measure tested each movement fresh. The Proving tests them together: Pushups, Squats, Core and Run, each to its continuous maximum, in a single session.",
      "Warm up well. Do the strength movements first and the run last, or the order that suits you. Rest between movements as long as you need, but each set itself is one unbroken effort.",
      "Compare the numbers to your Measure if you like. Some will be higher, some lower because of fatigue. Both tell you something true.",
      "For a golden completion, do it on top of a hill or mountain and pin the place on your map."
    ],
    practice:"In one session, do an unbroken max set of Pushups, Squats and Core, then one continuous run. Log each count before ending the session." },

  /* ── HEALER TRIAL ── */
  { id:"lib_h_trial", unlock:0, section:"Path Skills", pathId:"healer", pathName:"Healer", skillUnlockQuest:"h_trial",
    title:"Healer Trial", sub:"Heart, throat, will", sc:"hrt",
    body:[
      "The Healer works through three places: the heart that feels, the throat that expresses, and the will that acts. The trial is three sessions, three minutes each, one place at a time.",
      "Sit, and rest attention in the center of the chest. Don't look for a particular feeling. Notice whatever is there: warmth, tightness, nothing at all. This is where compassion begins: by being willing to feel.",
      "Stand, and bring attention to the throat. Let it soften. Notice whether it is held or open. This is the channel through which what you feel reaches the world.",
      "Walk, with attention at the solar plexus, just under the breastbone. Care without will stays a feeling. Will is what turns it into action.",
      "After each session, choose the center you held."
    ],
    practice:"Sit, Stand and Walk for three minutes each: heart, then throat, then solar plexus. Choose that center on the review screen after each one." },

  /* ── SAGE ── */
  { id:"lib_s_trial", unlock:0, section:"Path Skills", pathId:"sage", pathName:"Sage", skillUnlockQuest:"s_trial",
    title:"Sage Trial", sub:"Point, crown, throat", sc:"wis",
    body:[
      "The Sage trains attention itself. The trial introduces three of its qualities: focus, alignment, and surrender. Three sessions, three minutes each.",
      "Sit, and rest attention on the tip of the nose, where the breath enters. Hold it there. When it wanders, bring it back. This is one-pointed concentration, the root of every Sage practice.",
      "Stand, and feel the top of the head. Imagine a golden thread lifting it gently, lengthening the spine. Clear seeing begins with a body that is upright and at ease.",
      "Walk, and rest attention in the throat. Let it soften. Let the knowing in the head settle down into the body and give way to what the body already knows.",
      "After each session, choose the part of the body you focused on."
    ],
    practice:"Sit, Stand and Walk for three minutes each: tip of the nose, then crown, then throat. Choose that place on the review screen after each one." },

  { id:"lib_s_reflect", unlock:0, section:"Path Skills", pathId:"sage", pathName:"Sage", skillUnlockQuest:"s_reflect",
    title:"Reflect", sub:"Know thyself", sc:"wis",
    body:[
      "Practice gives you experience. Reflection turns experience into understanding. Without it, sessions pass and leave little behind.",
      "Sit for at least five minutes. Afterward, before you leave the session, write a few lines in the Reflect box. Not what should have happened. What did.",
      "Useful questions: What did I notice? Where did attention go when it wandered? What was different from last time? What surprised me?",
      "Keep it short and honest. A single true sentence is worth more than a page of what you think you should have felt."
    ],
    practice:"Sit for five minutes or more. When the session ends, answer in the Reflect box: what did you actually notice?" },

  { id:"lib_s_sound", unlock:0, section:"Path Skills", pathId:"sage", pathName:"Sage", skillUnlockQuest:"s_sound",
    title:"Observe Sound", sub:"Hearing before naming", sc:"wis",
    body:[
      "Sound is the easiest place to begin observing, because it arrives on its own. You don't have to look for it. You only have to stop filtering it out.",
      "Sit and close the eyes. Let sounds come: near and far, loud and faint, inside the body and outside it. Notice how quickly the mind names each one: car, bird, fridge. Then notice what is there before the name: just vibration, rising and passing.",
      "Don't chase sounds or push them away. Let the whole field of hearing be open at once. Silence is part of it too, the space the sounds appear in.",
      "When you notice you've drifted into thought, the next sound is the way back."
    ],
    practice:"Choose Observe Sound under Activities when you Sit. Rest in open listening, returning to sound whenever attention drifts. Five minutes total." },

  { id:"lib_s_thought", unlock:0, section:"Path Skills", pathId:"sage", pathName:"Sage", skillUnlockQuest:"s_thought",
    title:"Observe Thought", sub:"Watching the mind move", sc:"wis",
    body:[
      "Most of the time we are inside our thoughts, carried along by them. Observing thought means stepping back far enough to see them as events: they arise, stay a while, and pass.",
      "Sit and wait for a thought. When one comes, note it quietly, 'thinking', without following where it leads. Then wait for the next one. You are watching the doorway, not walking through it.",
      "Some people find it helps to picture thoughts as clouds crossing the sky, or cars passing on a road. You are the sky, the one by the road.",
      "You will get pulled in, many times. Noticing that you were pulled in is the practice working. Step back again and keep watching."
    ],
    practice:"Choose Observe Thought under Activities when you Sit. Note each thought as it appears and let it pass without following it. Eight minutes total." },

  { id:"lib_s_emotion", unlock:0, section:"Path Skills", pathId:"sage", pathName:"Sage", skillUnlockQuest:"s_emotion",
    title:"Observe Emotion", sub:"Feeling as it is", sc:"hrt",
    body:[
      "An emotion is something happening in the body before it becomes a story in the mind. Observing emotion means meeting it there, as sensation, before the story takes over.",
      "Sit and ask: what am I feeling right now? Give it a simple name: calm, restless, sad, irritated, nothing much. Then find where it lives in the body. Tightness in the throat, heat in the face, heaviness in the chest.",
      "Stay with the sensation instead of the reasons for it. Notice whether it moves, grows, fades, or changes shape. Emotions that are observed this way tend to move. Emotions that are argued with tend to stay.",
      "If something is too strong to observe calmly, open the eyes, feel the feet, and come back to the breath. Observing is not forcing yourself to stay in what overwhelms you."
    ],
    practice:"Choose Observe Emotion under Activities when you Sit. Name what you feel, find it in the body, and watch it change. Ten minutes total." },

  { id:"lib_s_body", unlock:0, section:"Path Skills", pathId:"sage", pathName:"Sage", skillUnlockQuest:"s_body",
    title:"Observe Body", sub:"The scan", sc:"vit",
    body:[
      "The body is always present, but attention rarely visits most of it. A body scan moves attention through it on purpose, one region at a time.",
      "Start at the crown of the head. Move slowly down: face, jaw, throat, shoulders, arms, hands, chest, belly, back, hips, legs, feet. At each place, notice what is there: pressure, warmth, tingling, tension, pain, or no sensation at all.",
      "When you reach the feet, travel back up the same way. The second pass often finds things the first one missed.",
      "You are not trying to relax or fix anything. Only to feel accurately. If something softens on its own, let it."
    ],
    practice:"Choose Observe Body under Activities when you Sit. Scan from crown to feet, then feet to crown, slowly. Fifteen minutes total." },

  { id:"lib_s_attention", unlock:0, section:"Path Skills", pathId:"sage", pathName:"Sage", skillUnlockQuest:"s_attention",
    title:"Observe Attention", sub:"Attention, seen", sc:"ali",
    body:[
      "You have observed sound, thought, emotion and body. Each time, something was paying attention. Now turn toward that.",
      "Sit and notice where attention is right now. Is it narrow or wide? Fixed on one thing or spread out? Moving quickly or resting? Does it seem to have a location, or a shape?",
      "Watch it move. Notice the moment it jumps from one thing to another, and what pulled it. Notice what it does when nothing in particular is calling it.",
      "This is subtle, and it may feel like nothing is happening at first. Keep looking. Seeing how your own attention behaves is the beginning of being able to direct it."
    ],
    practice:"Choose Observe Attention under Activities when you Sit. Watch where attention is, its width, and how it moves. Twenty minutes total." },

  { id:"lib_s_inquire", unlock:0, section:"Path Skills", pathId:"sage", pathName:"Sage", skillUnlockQuest:"s_inquire",
    title:"Inquire", sub:"Questions that dig", sc:"wis",
    body:[
      "A good question opens a door the mind wouldn't find on its own. Inquiry is asking one sincerely, then waiting for the answer to come from below the usual thinking.",
      "Choose a question. Settle for a few breaths first. Ask it, then don't answer straight away. Let it sink. The first answer is usually the rehearsed one. The one underneath it is usually closer to true.",
      "When an answer comes, ask again: and under that? Keep going until something lands that you didn't already know, or until the question goes quiet.",
      "The five starting questions: What am I resisting? What assumption am I making? What am I attached to? What am I defending? Is this true? Write in the journal under Inquire."
    ],
    practice:"Open the journal and choose Inquire. Ask one question, wait, and write what comes from underneath the first answer. Answer all five to complete the quest." },

  /* ── MARTIAL ARTIST ── */
  { id:"lib_ma_trial", unlock:0, section:"Path Skills", pathId:"martial", pathName:"Martial Artist", skillUnlockQuest:"ma_trial",
    title:"Martial Artist Trial", sub:"Crown to ground", sc:"str",
    body:[
      "Before you strike, you stand. The Martial Artist's trial is a single standing session of ten minutes.",
      "Stand with feet shoulder-width, knees soft, spine tall, arms relaxed. Start with attention at the crown of the head. Slowly let it travel down through the face, neck, chest, belly, hips, legs and feet, and into the ground beneath you.",
      "When you reach the ground, rest there for a while, then begin again at the crown. Each pass connects the top of you to the bottom of you. That line is what every technique will travel along.",
      "When the session ends, select both centers, Crown and Ground."
    ],
    practice:"Stand for ten minutes, moving attention slowly from the crown down to the ground and starting again. Select Crown and Ground on the review screen." },

  { id:"lib_w_horse", unlock:0, section:"Path Skills", pathId:"martial", pathName:"Martial Artist", skillUnlockQuest:"w_horse",
    title:"Stance", sub:"Horse Stance", sc:"str",
    body:[
      "Horse Stance builds the root that every technique stands on. It looks simple. It is not easy.",
      "Place the feet about twice shoulder-width apart, toes pointing forward or slightly out. Bend the knees and lower the hips as if sitting on a horse. Keep the knees pushed out over the toes, not collapsing inward. The spine stays upright, the tailbone drops, the chest stays open.",
      "Start high. A shallow stance held well is better than a deep one held badly. Over weeks, let the thighs move toward parallel with the floor.",
      "Breathe low and slow. The legs will burn and shake. Relax everything that isn't holding you up, especially the shoulders and the face. When form breaks, stand up, shake it out, and go again."
    ],
    practice:"Hold Horse Stance in short rounds of 30 seconds to 2 minutes, resting between. Log the minutes until 10 are reached." },

  { id:"lib_w_flow", unlock:0, section:"Path Skills", pathId:"martial", pathName:"Martial Artist", skillUnlockQuest:"w_flow",
    title:"Martial Flow", sub:"Shadowboxing", sc:"wil",
    body:[
      "Martial Flow puts the pieces together: stance, footwork, punches and kicks, moving as one. It is shadowboxing. You against the air, with an imagined opponent in front of you.",
      "Keep your guard up and your stance alive. Move with footwork, throw a punch or a combination, step, kick, return to guard. Change angles with pivots. Imagine the opponent moving and respond to them.",
      "Some combinations to start with: jab, cross. Jab, cross, hook. Jab, rear roundhouse kick. Front kick, cross. Cross, hook, step back. Throw the combination, move, then throw it again from a new angle.",
      "Work in rounds of two or three minutes with short rests. Keep the pace steady rather than frantic. Every strike should still start from the ground and the hips, and every hand returns to guard.",
      "Music helps. Let the rhythm carry you, and let the movement become expression, not only exercise."
    ],
    practice:"Shadowbox in rounds of 2–3 minutes, mixing footwork, punches and kicks, with short rests between. Log the minutes until 15 are reached." },

  { id:"lib_ma_throw", unlock:0, section:"Path Skills", pathId:"martial", pathName:"Martial Artist", unlockMastery:{ martial:2 },
    title:"Throw", sub:"Breakfalls and rolls", sc:"str",
    body:[
      "Before you learn to throw, you learn to fall. A breakfall turns a fall into something the body can absorb: the impact spreads across a wide area, the head stays safe, and you can get straight back up. It is the most useful martial skill most people will ever use.",
      "The principles are the same for every fall. Tuck the chin to the chest so the head never touches the ground. Exhale as you land. Spread the impact over the large, soft parts of the body. Never reach out to catch yourself with a straight arm or an elbow; that is how wrists and collarbones break.",
      "Back breakfall: from a squat, sit down close to your heels and roll back along a rounded spine, chin tucked. As your upper back touches, slap the ground with both arms, palms down, at about 45 degrees from the body. The slap takes the shock; the arms stay relaxed until it lands.",
      "Side breakfall: from a squat, sweep one leg across in front of the other and let yourself drop to that side. Land on the side of the body, the slapping arm on the same side at 45 degrees, chin tucked, head lifted. Keep the legs apart so the knees don't knock.",
      "Front breakfall: from kneeling, fall forward and land on your forearms and palms together, elbows bent, forming a triangle in front of your face. Turn the head to the side. Belly and chest stay off the ground. Later this is done from standing, onto the forearms and the balls of the feet.",
      "Forward roll: from one knee, place both hands on the ground and roll diagonally across the back, from the lead shoulder to the opposite hip. Never roll over the head or neck. Tuck the chin, keep the arm round like a wheel, and come up to standing or one knee.",
      "Start low, on a soft surface: a mat, grass, or sand. Fall from sitting and squatting long before standing. Slow and controlled is the whole skill at first. If you have neck or back problems, learn these in person with a teacher.",
      "Throws themselves come later: grips, off-balancing, and taking someone down safely, always with a partner who can fall."
    ],
    practice:"On a soft surface, from a low position, do five back breakfalls, five side breakfalls on each side, five front breakfalls and five forward rolls on each side. Rest between rounds and keep it slow." },


  /* ── BATTLEMAGE ── */
  { id:"lib_b_trial", unlock:0, section:"Path Skills", pathId:"battlemage", pathName:"Battlemage", skillUnlockQuest:"b_trial",
    title:"Battlemage Trial", sub:"Heart, head, belly", sc:"hrt",
    body:[
      "The Battlemage works with three centers at once: the belly that drives, the head that directs, and the heart that holds them together. The trial visits each one. Three sessions, three minutes each.",
      "Stand, and rest attention in the center of the chest. Feel it as the place that holds the whole body together.",
      "Sit, and bring attention up into the head, behind the eyes. Let it be clear and bright, not tense.",
      "Walk, and let attention sink into the belly, below the navel. Feel each step drawn from there.",
      "After each session, choose the center your awareness landed on."
    ],
    practice:"Stand, Sit and Walk for three minutes each: heart, then head, then belly. Choose that center on the review screen after each one." },

  { id:"lib_b_stoke", unlock:0, section:"Path Skills", pathId:"battlemage", pathName:"Battlemage", skillUnlockQuest:"b_stoke",
    title:"Stoke the Furnace", sub:"Gathering the lower center", sc:"vit",
    body:[
      "The furnace is the lower belly, about three fingers below the navel and a little way inside. Many traditions name it: the dantien, the hara. You find it with the breath.",
      "Stand with feet shoulder-width, knees soft, weight settled into the feet. Rest a hand on the lower belly at first if it helps. Breathe slowly through the nose so the belly moves out on the inhale before the chest does.",
      "With each breath, let attention gather there a little more, and notice any warmth, fullness, or sense of weight. Don't squeeze, hold the breath, or push. Gentle and steady works; forcing does not.",
      "To finish, let the breath return to normal and feel your feet for a few moments. If you feel light-headed, pressure in the head, or discomfort, stop gathering and just stand."
    ],
    practice:"Choose Stoke the Furnace under Activities when you Stand. Breathe low and slow, gathering attention in the lower belly. Ten minutes total." },

  { id:"lib_b_core", unlock:0, section:"Path Skills", pathId:"battlemage", pathName:"Battlemage", skillUnlockQuest:"b_core",
    title:"Move from Core", sub:"Power from the center", sc:"vit",
    body:[
      "Any movement can start at the limbs or at the center. Started at the limbs, it is effort. Started at the center, the whole body moves behind it.",
      "Stoke the furnace for a minute first. Then choose one simple movement: a push with both hands, a punch, a turn, a step forward. Begin it from the belly. Let the hips turn or shift first, and the arms and legs follow a beat later, like the end of a whip.",
      "Go slowly enough to feel where each movement starts. If you notice the shoulder or hand leading, reset and try again.",
      "Count only the movements that truly began at the core. Five sets of ten, resting between sets."
    ],
    practice:"Stoke briefly, then do five sets of ten slow movements, each starting from the belly. Log the movements that began at the core until 50 are reached." },

  { id:"lib_b_flow", unlock:0, section:"Path Skills", pathId:"battlemage", pathName:"Battlemage", skillUnlockQuest:"b_flow",
    title:"Core Flow", sub:"Twenty minutes from the center", sc:"wil",
    body:[
      "Core Flow is Move from Core made continuous. Twenty minutes in one session, every movement drawn from the same center.",
      "Choose a form you know: shadowboxing, a martial form, flowing drills, free movement, or dance. The content doesn't matter. The source does.",
      "Keep a pace you can hold for the whole twenty minutes. When you notice a movement starting from the arms or the head, don't stop. Return attention to the belly and let the next movement begin there.",
      "End slowly. Let the movements get smaller and quieter until you're just standing, breathing low."
    ],
    practice:"Move continuously for 20 minutes in one session, returning to the belly each time a movement starts elsewhere." },

  { id:"lib_b_accel", unlock:0, section:"Path Skills", pathId:"battlemage", pathName:"Battlemage", skillUnlockQuest:"b_accel",
    title:"Hyper Focus", sub:"Focus as an action", sc:"wis",
    body:[
      "Hyper Focus trains attention like an interval workout: a short burst of total focus, then complete rest.",
      "Sit upright. Feel the lower belly for a few breaths. Then choose a single point: the breath at the nostrils, a sound, a spot on the floor. For ten seconds, put all of your attention there. Nothing else gets in.",
      "Then let go completely. Let attention go wide and soft for twenty or thirty seconds. The release is as important as the focus. Attention that can't let go is just tension.",
      "Hyper means above. This is focus raised above its normal level, into the present moment, as far as it will go.",
      "Count only the rounds where the focus really held. Ten honest rounds.",
      "Lengthen it over time: ten seconds is where it starts, not where it ends. When ten seconds holds cleanly, go to twenty, then thirty, then a minute and beyond. Keep the rest between rounds. The aim is to hold that raised level longer, not to strain harder.",
      "In motion: Hyper Focus comes alive when the world is moving at you. Sports, trail running, sparring, any moment with real stimulus or danger. The same raised attention, held through the action: every root and rock on the trail, every shift in a partner's weight. Stay within your skill. The point is to meet the moment fully, not to seek danger to feel it."
    ],
    practice:"Choose Hyper Focus under Activities when you Sit. Ten seconds of full focus on one point, then twenty to thirty seconds of rest. Ten rounds. Lengthen the focus as it steadies." },

  { id:"lib_b_barrier", unlock:0, section:"Path Skills", pathId:"battlemage", pathName:"Battlemage", skillUnlockQuest:"b_barrier",
    title:"Barrier", sub:"The field around you", sc:"hrt",
    body:[
      "You already sense the space around your body: someone standing too close, being watched from behind. The Barrier practice makes that sense deliberate.",
      "Stand, and settle attention in the center of the chest. Then let it widen, not leaving the body but including the space around it: in front, to each side, behind, above. Feel the whole shape of the space you occupy, with the heart at its center.",
      "You will lose it quickly at first. That's expected. Notice when it's gone, return to the chest, and widen again.",
      "Don't imagine walls or push anything outward. Just be aware of the space. Everything the barrier becomes later starts with this awareness."
    ],
    practice:"Choose Barrier under Activities when you Stand. Rest in the chest, widen attention to the space around you, and find it again each time it fades. Five minutes total." },

  { id:"lib_b_field", unlock:0, section:"Path Skills", pathId:"battlemage", pathName:"Battlemage", skillUnlockQuest:"b_field",
    title:"The Shifting Field", sub:"The barrier in motion", sc:"ali",
    body:[
      "Barrier in a quiet room is the start. The Shifting Field takes it outside, where things move.",
      "Walk somewhere with life in it: a street, a park, a trail in the wind. Keep the field around you, centered in the chest. Let the world pass through it: people, cars, animals, weather.",
      "Notice what happens at the edge when something crosses it. Does the field contract, collapse, or hold? There's no right answer. Just notice.",
      "Keep your eyes open and stay aware of traffic and footing. When you lose the field, find it again and keep walking."
    ],
    practice:"Choose The Shifting Field under Activities when you Walk outside. Hold the field from the chest as the world moves through it. Fifteen minutes total." },

  { id:"lib_b_proving", unlock:0, section:"Path Skills", pathId:"battlemage", pathName:"Battlemage", skillUnlockQuest:"b_proving",
    title:"The Proving Ground", sub:"The field meets another", sc:"wil",
    body:[
      "Until now you've practiced alone. The Proving Ground adds another person and something you can't predict.",
      "Find a partner and something with movement in it: light sparring, a ball game, a push-hands drill, tag. Hold the Barrier from the chest. When something comes toward you, sharpen attention like in Hyper Focus, then release it.",
      "Notice what you see before you think, and what the body does before you decide.",
      "Keep it safe. Agree on the intensity beforehand, go lighter than you think you need to, and stop if anyone is uncomfortable. Afterward, write a short note in the session: what met the field, and what happened."
    ],
    practice:"Practice with a partner or game, holding Barrier and Hyper Focus together. Log the minutes until 30 are reached, and write a reflection after one of those sessions." },

  /* ── HEALER LIBRARY (fully written) ── */
  { id:"lib_h_heart", unlock:0, section:"Path Skills", pathId:"healer", pathName:"Healer", skillUnlockQuest:"h_heart",
    title:"Heart Listening", sub:"Attention in the chest", sc:"hrt",
    body:[
      "Heart Listening is the practice of turning the same attention you'd offer a grieving friend toward your own chest. Not analysis. Not fixing. Just arriving, fully, in the place where feeling actually lives in the body.",
      "Sit, and let your attention settle in the chest rather than the head. Ask, gently, what's here right now? Not what should be here. Not what you'd prefer to find. Whatever's actually present — warmth, tightness, a dull ache, nothing in particular — meet it the way you'd meet a person who came to you in pain: without rushing them toward being fine.",
      "This is harder than it sounds precisely because it asks for no agenda. The instinct will be to immediately want to feel better, or to explain the feeling away. Resist both. The skill being built here is the capacity to simply stay — present, unhurried, undefended — with whatever the heart is actually holding."
    ],
    practice:"During a Sit, rest attention in the chest. When a feeling arises, name it quietly ('this is sadness,' 'this is relief') without elaborating on why. Stay with it for a few breaths before letting it go." },

  { id:"lib_h_forgive", unlock:0, section:"Path Skills", pathId:"healer", pathName:"Healer", skillUnlockQuest:"h_forgive",
    title:"Forgiveness", sub:"Setting it down", sc:"hrt",
    body:[
      "Forgiveness is a deliberate act of naming something you're ready to set down: a grudge, a disappointment, a way you've held yourself accountable for too long.",
      "It doesn't mean deciding the harm didn't matter, or owing anyone an apology on their behalf. It means refusing to keep paying for something twice, once when it happened, and again every day since by carrying it. You can release the weight without rewriting the facts.",
      "It can be aimed at another person or at yourself. The more you can forgive, the more pain you can let go."
    ],
    practice:"Speak or write one sentence naming what you're releasing. Stay with it until something loosens. Then open Restore in the journal, select Forgiveness, and write your entry to complete the quest alongside your 8 minutes of practice." },

  { id:"lib_h_gratitude", unlock:0, section:"Path Skills", pathId:"healer", pathName:"Healer", skillUnlockQuest:"h_gratitude",
    title:"Gratitude", sub:"What is still good", sc:"hrt",
    body:[
      "Gratitude is the second half of the same motion as forgiveness: once a hand opens to let something go, it has room to hold something else.",
      "Naming what's still good isn't denial of what was hard. It's simply true, at the same time, and worth saying out loud. Like every Healer practice it has infinite depth. The more practiced and skilled you are, the richer and more powerful it becomes, and it shows in your life."
    ],
    practice:"Bring to mind something genuinely good that is still true right now, and let yourself feel it rather than just list it. Then open Restore in the journal, select Gratitude, and write your entry to complete the quest alongside your 8 minutes of practice." },

  { id:"lib_h_tension", unlock:0, section:"Path Skills", pathId:"healer", pathName:"Healer", skillUnlockQuest:"h_tension",
    title:"Tension Release", sub:"Breath, stretch, touch", sc:"vit",
    body:[
      "The body holds what the mind has stopped tracking. A clenched jaw, shoulders pulled toward the ears, a held breath — patterns that started as a real response to something and quietly became permanent. Tension Release is the practice of noticing these and inviting them to soften, without force.",
      "Three doors into the same room: breath (slow, deliberate exhales that tell the nervous system it's safe to stand down), stretch (lengthening what's grown tight), and self-massage (a hand returning to a sore place, asking it to soften rather than guard). None require expertise — only attention and a willingness to go slowly.",
      "The releasing itself usually isn't forced. Bring clear attention to a held place, and it often loosens on its own, the way a fist softens once you actually look at it. The work is the noticing. The release tends to follow."
    ],
    practice:"Scan from scalp to feet. Wherever you find gripping, pick one door — a slow exhale into it, a gentle stretch, or a few seconds of self-massage — and stay until something shifts, even slightly." },

  { id:"lib_h_voice", unlock:0, section:"Path Skills", pathId:"healer", pathName:"Healer", skillUnlockQuest:"h_voice",
    title:"Voice Work", sub:"Sound as release", sc:"voi",
    body:[
      "Voice Work uses sustained sound — humming, toning, a single repeated note — as a way to finish releasing what breath and stillness loosen but don't always carry all the way out. The voice moves through the chest and throat in a way silence doesn't reach.",
      "This isn't singing, and there's no note to get right. Let a tone rise from wherever it wants to, hold it as long as a breath allows, and notice where it resonates — chest, throat, the bones of the face. Some traditions call this toning; the mechanism is simple: sustained vocal vibration is a real, felt sensation that pulls attention out of the head and into the body.",
      "Because Voice Work is genuinely active rather than meditative, it tends to ask more of you per minute than a quiet sit. Real practice here is unmistakable: your throat will know the difference between a held tone and a mumble."
    ],
    practice:"Take a full breath and let out a low, sustained hum until the breath runs out, several times in a row. Notice where you feel it most — chest, throat, skull — without trying to control the pitch." },

  { id:"lib_h_listen", unlock:0, section:"Path Skills", pathId:"healer", pathName:"Healer", skillUnlockQuest:"h_listen",
    title:"Deep Listening", sub:"Presence for another", sc:"hrt",
    body:[
      "Deep Listening happens with someone else present, which is why it doesn't live in a timed session — it lives in your Restore journal, logged afterward with however long it actually lasted. The skill is the same one Heart Listening built, now turned outward.",
      "The instinct to fix is the thing to resist hardest. Someone in pain is usually not asking for a solution — they're asking to be heard without your own reactions, advice, or discomfort crowding the space meant for theirs. Empty yourself first. Let their words land fully before deciding what they mean.",
      "A real Deep Listening session usually runs somewhere between 10 and 30 minutes — long enough that performing presence gives way to actually holding it. Log the real length afterward; the honesty of that number is part of the practice. Across a few real instances, this adds up — 30 minutes total is well within reach without inflating anything."
    ],
    practice:"After holding space for someone, open Restore in the journal, select Deep Listening, and log roughly how long it lasted. Write only what you're moved to write — the duration matters more than the word count." },

  { id:"lib_h_service", unlock:0, section:"Path Skills", pathId:"healer", pathName:"Healer", skillUnlockQuest:"h_service",
    title:"Service", sub:"Care made practical", sc:"wil",
    body:[
      "Service is the same chain made physical — listening turned into hands actually doing something. Like Deep Listening, it happens in the world rather than in a session, and gets logged afterward in Restore with however long it took.",
      "It doesn't need to be large. A genuine act that actually helped someone who actually needed it — that's the whole bar. The act doesn't need witnesses, and it doesn't need to feel selfless to count; feeling lighter after helping is human, not a flaw to suppress.",
      "The only real test: did this serve someone else's need, or did it mainly serve your need to feel useful? Both can be true at once, and that's fine — the practice is doing it because it was needed, not because you required it. As the Healer's final ask, this one accumulates across however many real acts it takes — 45 minutes total, however that's reached."
    ],
    practice:"After a genuine act of service, open Restore in the journal, select Service, and log roughly how long it took. No need to describe it in detail unless something about it is worth keeping." },

  { id:"lib_h_commune", unlock:0, section:"Path Skills", pathId:"healer", pathName:"Healer", skillUnlockQuest:"h_commune",
    title:"Commune", sub:"Speak, then listen", sc:"ali",
    body:[
      "Commune has two halves, in order: expressing what's actually true in your heart right now, then going fully quiet and listening for whatever comes back. Neither half works without the other — speaking without listening is just venting; listening without first speaking has nothing to listen past.",
      "The expressing doesn't need an audience or even words spoken aloud. It needs honesty. Say the real thing, not the composed thing — whatever you're actually carrying, addressed outward, to however you understand what's larger than yourself. You don't have to resolve what you don't believe about it; you only have to mean what you say.",
      "The listening half is the harder discipline. Most people, even when they intend to listen, immediately start narrating to themselves about what they just said. Let that quiet down. You may receive something that feels like a response — an image, a felt shift, a sentence that wasn't quite yours. You may receive nothing but the texture of the silence itself. Both are real outcomes; neither is a failure."
    ],
    practice:"Say one true thing from your heart, aloud or silently. Then stop completely — no analyzing what you said — and simply wait, attentive, for as long as the silence holds your attention." },

  /* ── MYSTIC LIBRARY (fully written) ── */
  { id:"lib_m_trial", unlock:0, section:"Path Skills", pathId:"mystic", pathName:"Mystic", skillUnlockQuest:"m_trial",
    title:"Mystic Trial", sub:"Crown, chest, belly", sc:"ali",
    body:[
      "The Mystic's trial asks the same three forms every class asks for — Sit, Stand, Walk, three minutes each — with attention placed at a specific center each time. Sit settles into the crown, where alignment and separateness first begin to loosen. Stand opens at the chest, where the heart unguards itself. Walk settles into the belly, where simple aliveness needs no permission to be felt.",
      "Nothing here requires belief in anything beyond what you can directly notice. The trial is a vow spoken through the body — three short proofs that you're willing to sit still long enough to find out what's actually there, rather than what you assume must be there."
    ],
    practice:"Complete one 3-minute Sit, Stand, and Walk, resting attention at the crown, chest, and belly in turn." },

  { id:"lib_m_pulse", unlock:0, section:"Path Skills", pathId:"mystic", pathName:"Mystic", skillUnlockQuest:"m_pulse",
    title:"Pulse", sub:"The nearest rhythm", sc:"ali",
    body:[
      "Pulse is the smallest possible test of the Mystic's central claim: that the line between 'you' and what you're attending to is thinner than it appears. Nothing is closer or more constant than your own heartbeat, and most people go years without directly feeling it.",
      "Settle — sitting upright tends to help, and a hand resting lightly on the chest or two fingers at the wrist can help locate it at first, though neither is required once you're practiced. Once found, the goal isn't to monitor it from a distance the way you might count breaths. Let the noticing and the beat become one continuous fact rather than two — an observer and an observed.",
      "Some sessions you'll find it quickly. Others you won't find it at all, and the settling itself is still the practice on those days. This isn't a skill that improves linearly; it improves the more honestly you sit with not-finding-it too."
    ],
    practice:"Sit upright, settle fully, and locate your pulse (hand on chest or fingers at the wrist if needed). Once found, let the sense of 'feeling it' and 'it beating' become one event, not two." },

  { id:"lib_m_breath", unlock:0, section:"Path Skills", pathId:"mystic", pathName:"Mystic", skillUnlockQuest:"m_breath",
    title:"Breath", sub:"Neither doing nor done", sc:"vit",
    body:[
      "Breath sits in a strange middle ground — automatic when ignored, deliberate the moment you reach for it. Most breathing practices ask you to pick a side: control it, or let it run on its own. This one asks you to find the seam between the two, where breath is simply happening and 'you, breathing' stops feeling like two separate things.",
      "Don't force a rhythm. Don't entirely check out either. Ride the breath the way you'd ride a wave — present to its rise and fall, without steering it. At some point, often without warning, the felt sense of 'me, doing this' can soften into something more like 'breathing, occurring, here.'",
      "This softening rarely holds for long, especially early on. That's expected. Each glimpse of it is real practice, whether or not it lasts past the next thought."
    ],
    practice:"Let the breath move without controlling it. Notice when it starts to feel like something happening TO 'you' versus something you're causing — and let that distinction relax." },

  { id:"lib_m_thought", unlock:0, section:"Path Skills", pathId:"mystic", pathName:"Mystic", skillUnlockQuest:"m_thought",
    title:"Thought", sub:"Watcher and watched", sc:"wis",
    body:[
      "This is the practice most easily confused with Sage's Observe Thought, and worth distinguishing clearly: Sage steps back from a thought to watch it pass, maintaining a clean distance between witness and witnessed. This practice does the opposite — it lets that distance go slack on purpose.",
      "A thought arises. Instead of stepping back, notice that the thinking and the awareness of the thinking have never actually occurred as two separate events side by side — that gap is a habit of interpretation, not a given fact. Let watcher and watched blur rather than separate.",
      "This will mostly fail at first, and that's fine — the mind reinstalls the gap almost instantly. Each time you catch the gap reappearing, you've also, for a flash, caught it being absent. That flash is the entire practice."
    ],
    practice:"When a thought arises, don't step back to observe it (that's Sage's move). Instead let the sense of a separate watcher soften, so thinking and noticing the thinking feel like one continuous event." },

  { id:"lib_m_senses", unlock:0, section:"Path Skills", pathId:"mystic", pathName:"Mystic", skillUnlockQuest:"m_senses",
    title:"The Senses", sub:"Contact before naming", sc:"wis",
    body:[
      "A sound arrives, and almost instantly the mind sorts it into 'the sound out there' and 'me hearing it in here.' This practice notices that the sorting is an extra step, added after the fact — not part of the raw contact itself.",
      "Let a sound, a color, a texture, a temperature simply arrive. Before naming it, before placing it outside yourself, there is just contact — undivided. Each sense is a small doorway into the same room; you don't need all five at once, and you don't need anything exotic to find it.",
      "This isn't a permanent state to achieve and hold. It's a noticing that gets easier to return to the more genuinely you've tasted it, in any single sense, even briefly."
    ],
    practice:"Pick one sense. Let something arrive through it before you name or place it. Notice the moment just before 'self' and 'world' get sorted into two separate things." },

  { id:"lib_m_other", unlock:0, section:"Path Skills", pathId:"mystic", pathName:"Mystic", skillUnlockQuest:"m_other",
    title:"Another Person", sub:"The thin line between", sc:"hrt",
    body:[
      "This isn't Healer's Deep Listening, and it asks nothing of the other person — not their participation, not even their awareness. A stranger on a bench, someone across a café, anyone at all is enough.",
      "Without engaging them, let your attention rest in their direction. Notice the line where 'me' is assumed to end and 'them' is assumed to begin — real enough to matter (you are not asked to forget your own boundaries), but thinner than habit suggests underneath. You're both, right now, simply here, made of the same kind of aliveness.",
      "Most people pass a hundred strangers a day without once actually feeling this. The practice is just slowing down enough to feel it on purpose, even once."
    ],
    practice:"Near a stranger (public space, no interaction needed), let attention rest in their direction. Hold both facts at once: your real separateness, and underneath it, your shared, plain aliveness." },

  { id:"lib_m_moment", unlock:0, section:"Path Skills", pathId:"mystic", pathName:"Mystic", skillUnlockQuest:"m_moment",
    title:"The Moment", sub:"Only now", sc:"ali",
    body:[
      "Pulse, breath, thought, the senses, another person — each was the same move, rehearsed on something small. This one applies it to something larger: not a thing inside time, but time itself.",
      "Most suffering involves leaving now — replaying what already happened, rehearsing what hasn't happened yet. The past is a memory occurring now. The future is an imagining occurring now. There has never been any moment actually available to you except this one.",
      "Let the felt sense of moving through time soften into something more like a single, continuous present that keeps revealing more of itself. You're not stopping time. You're noticing the water was never actually flowing away from you to begin with."
    ],
    practice:"Notice that any memory or anticipation you're having is itself happening right now. Let the sense of 'moving through time' rest into 'this, continuously, revealing more.'" },

  { id:"lib_m_henosis", unlock:0, section:"Path Skills", pathId:"mystic", pathName:"Mystic", skillUnlockQuest:"m_henosis",
    title:"Henosis", sub:"Oneness", sc:"ali",
    body:[
      "Henosis is an old Greek word for oneness — chosen deliberately because it belongs to no single tradition, even though nearly every tradition that has taken mysticism seriously eventually arrives at some version of the same claim under its own name.",
      "Everything practiced so far — pulse, breath, thought, the senses, another person, the moment — was never a separate warm-up. Each was this, in miniature. Henosis is what happens when the boundary that softened in each of them simply stops being rebuilt in between.",
      "One real caution, taken directly from those who've walked this longest: real union is supposed to return you to ordinary life changed, not absent from it. If this practice starts to feel like a way to avoid your life rather than meet it more fully, that's the signal to step back, not lean in further."
    ],
    practice:"Sit with nothing to achieve and nothing to avoid. Let everything practiced before — pulse, breath, thought, world, other, moment — rest together as one continuous fact rather than separate exercises." },

  /* ── HERBALIST ── Foundations first, then each quest's technique and the herb it introduces. */
  { id:"lib_he_trial", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_trial",
    title:"Herbalist Trial", sub:"Ground, belly, heart", sc:"wis",
    body:[
      "The Herbalist works in three movements: gather, prepare, consume. The trial gives each a place in the body. Three sessions, three minutes each.",
      "Stand, and rest attention in the feet and the ground beneath them. Every plant begins here: soil, water, light. Feel what holds you up.",
      "Sit, and bring attention to the belly. This is where whatever you take in is received. Let it be soft.",
      "Walk, and let attention rest in the chest. Care turns into action here. The hands that gather and prepare begin in the heart.",
      "After each session, choose the center your awareness landed on."
    ],
    practice:"Stand, Sit and Walk for three minutes each: ground, belly, then heart. Choose that center on the review screen after each one." },

  { id:"lib_he_principles", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_trial",
    title:"Five Principles", sub:"Ways of seeing a herb", sc:"wis",
    body:[
      "Herbalists have always sorted plants by what they do. Divine Arts uses five principles. They are lenses, not boxes. Most plants answer to several, and the first one named in an entry is only where it leads.",
      "Restoration: returning what has been depleted or disturbed. Digestion, sleep, tension, fatigue. The ground floor of health.",
      "Regulation: bringing balance instead of pushing in one direction. Neither stimulating nor suppressing, but helping a system find its own level.",
      "Activation: movement, warmth, circulation, alertness. What wakes things up.",
      "Protection: supporting resilience and the body's own defenses.",
      "Cultivation: supporting sustained development of capacity, attention and inner practice. This is where herbalism meets the rest of Ascend.",
      "A cup of ginger can settle a stomach, warm the body and guard against a chill, all at once. Ask what a plant leads with, and what else it does."
    ],
    practice:"Choose any herb or spice in your kitchen. Name the principle it leads with, then one more it might also serve." },

  { id:"lib_he_read", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_trial",
    title:"Reading a Herb", sub:"The language of qualities", sc:"wis",
    body:[
      "Traditional systems describe a plant by its qualities as well as its chemistry. These are not measured. They are what a trained person notices.",
      "Temperature: hot, warm, neutral, cool or cold. Ginger is warm to hot and brings heat to the body. Mint is cool. This is the felt effect, not the temperature of the cup.",
      "Moisture: drying, neutral or moistening. Some plants tighten and dry, others soften and soothe.",
      "Taste: sweet, bitter, pungent, sour, salty or astringent. Taste is the oldest diagnostic. Bitter wakes digestion, pungent warms and moves, astringent tightens, sweet nourishes.",
      "Action: what it does. Stimulating, relaxing, carminative (easing gas), astringent, nutritive, and so on.",
      "Speed: some plants act within minutes, like peppermint on a stomach. Others only show over weeks of regular use, like tonics.",
      "Taste before you read. Make the tea, drink it, and write down what you notice. Then read what tradition says, and see where you agree."
    ],
    practice:"Smell and taste a herb before you read about it. Write down its temperature, taste and effect in your own words, then compare." },

  { id:"lib_he_evidence", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_trial",
    title:"Evidence and Safety", sub:"Natural is not the same as safe", sc:"wis",
    body:[
      "Plants are not safe because they are natural. Some of the oldest poisons are plants. Herbalism asks you to hold several kinds of knowledge at once, and to know which is which.",
      "Traditional: what cultures have used a plant for, over generations. Valuable, and often right. But a tradition's claim is not a measurement.",
      "Experience: what you or others notice directly. Real, but personal, and easily colored by expectation.",
      "Research: what has been tested, in labs and in people. Strong evidence is rare for most herbs. Each entry here says which kind of knowledge it rests on.",
      "Safety: identify with certainty before you eat or drink anything you gathered. If you are not sure, do not use it. Take extra care with concentrated extracts, long-term use, pregnancy, children, liver or kidney conditions, and any medication. Herbs can interact with drugs. Ask a doctor or pharmacist first.",
      "Ascend teaches you how to learn about plants. It is not medical advice, and it does not replace a doctor."
    ],
    practice:"Read the safety paragraph twice. Make it a rule: certain, or not at all." },

  { id:"lib_he_identify", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_identify",
    title:"Identify", sub:"Know it before you gather it", sc:"wis",
    body:[
      "Misidentification is the real danger in gathering plants. Everything else in herbalism rests on this: you must know exactly what is in front of you.",
      "The whole plant: look at all of it, not one part. Note its size and habit (tree, shrub, vine, herb), where it grows (shade, wet ground, open field, disturbed soil) and the season.",
      "Leaves: how they attach to the stem (opposite, alternate or in whorls), their shape and edge (smooth, toothed, lobed) and their surface.",
      "Flowers and fruit: count petals, note color and arrangement. Flowers are often the surest clue.",
      "Smell and touch: crush a leaf and smell it. Many herbs identify themselves this way. Only handle what you are sure is harmless, since some plants irritate skin.",
      "Confirm: use two independent sources, such as a regional field guide and a local expert or plant group. A photo app is a starting point, never a verdict.",
      "Look-alikes: for every plant you learn, learn what it can be mistaken for.",
      "Rule: if you are not sure, you do not know it yet. Do not eat it, drink it or prepare it."
    ],
    practice:"Choose one plant near your home. Look at it every day for a week: leaves, flowers, smell, where it grows. Then learn its name and what it could be mistaken for." },

  { id:"lib_he_infuse", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_infuse",
    title:"Infuse", sub:"Steeping a plant in hot water", sc:"hrt",
    body:[
      "An infusion is the simplest preparation: a plant steeped in hot water. It suits leaves, flowers, soft plant parts and thinly sliced roots like ginger.",
      "Water: hot, near the boil, poured over the plant. For delicate leaves and flowers, let it cool for a moment first.",
      "Amount: a small handful of fresh herb, or about a teaspoon of dried, per cup is a typical starting point. For fresh ginger, a few thin slices.",
      "Cover: cover the cup while it steeps so the aromatic parts stay in the water instead of rising away.",
      "Time: five to ten minutes for most plants. Longer makes it stronger and, for some, more bitter.",
      "Taste first: smell it, take a small sip, then drink. Notice the warmth, the taste, and what it does in the body over the next quarter hour."
    ],
    practice:"Make ginger tea three times this week, changing one thing each time: the amount, the steeping time, or what you add. Notice what changes." },

  { id:"lib_he_ginger", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_infuse",
    title:"Ginger", sub:"Zingiber officinale", sc:"vit",
    body:[
      "Principles: Restoration first, then Activation and Protection.",
      "Qualities: warm to hot, pungent, stimulating, carminative.",
      "Traditional: used across Asia for thousands of years for the stomach, the chest and the cold. In Chinese and Ayurvedic medicine it is a warming herb that moves things along.",
      "Uses: nausea, indigestion, bloating, sore throat, and the first signs of a chill.",
      "Research: some of the better evidence of any herb, mainly for nausea. Evidence for pain and inflammation is smaller and mixed.",
      "Observation: ginger, especially with turmeric, has given noticeable relief from a sore throat and early cold symptoms. This is experience, not a trial result.",
      "Preparation: a few thin slices of fresh root, covered with hot water and steeped, or simmered a little longer for a stronger, hotter cup. Lemon and honey are traditional companions.",
      "Safety: large amounts can cause heartburn. Take care with blood-thinning medication, gallstones, and before surgery."
    ],
    practice:"Drink a cup of ginger tea slowly. Feel where the warmth goes, and how long it lasts." },

  { id:"lib_he_greentea", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_tea",
    title:"Green Tea", sub:"Camellia sinensis", sc:"vit",
    body:[
      "Principles: Activation first, then Cultivation and Regulation.",
      "Qualities: cooling, bitter and astringent. Contains caffeine, L-theanine and catechins.",
      "Traditional: grown and drunk in China for thousands of years, and long used by monastic communities to stay clear and awake through long hours of sitting.",
      "Research: caffeine together with L-theanine has been linked, in several small studies, to better attention and a calmer kind of alertness. This is the effect people describe as relaxed alertness.",
      "Preparation: water just off the boil, not rolling, about two to three minutes of steeping. Too hot or too long turns it bitter.",
      "Matcha: the whole leaf, ground to a powder and whisked into water. You drink the leaf itself, so it carries more caffeine and theanine than a steeped cup. Treat it as a stronger variant of the same plant.",
      "Safety: caffeine affects sleep, anxiety and the heart in sensitive people, and is limited in pregnancy. Avoid it late in the day. Concentrated green tea extracts in capsules have been linked to liver problems. The cup is not the capsule.",
      "Sit with Tea: drink the tea, then sit for ten minutes. Notice whether you feel alert without tension, or tense without ease, or neither. This is what the plant is for."
    ],
    practice:"Make green tea and drink it slowly. Then sit for ten minutes, and note in a line how your attention felt." },

  { id:"lib_he_decoct", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_decoct",
    title:"Decoct", sub:"Simmering the tough parts", sc:"hrt",
    body:[
      "Roots, bark, seeds, berries and mushrooms keep their goodness locked behind tough tissue. A quick steep barely touches it. A decoction simmers it out.",
      "Method: put the plant in cold water, bring it to a gentle simmer, cover, and keep it low. Strain, and drink warm.",
      "Time: about twenty minutes for firm roots. Tough mushrooms like turkey tail take an hour or more.",
      "Water: some boils away. Top it up, and keep the lid on to hold in what rises.",
      "Pot: use stainless steel, glass or enamel. Avoid aluminum.",
      "Keep: a decoction lasts a day or two in the refrigerator. Smell it before you drink.",
      "Start mild and taste as you go. Stronger is not better."
    ],
    practice:"Simmer one tough plant until the water has changed color and taste. Taste it at twenty minutes and again at sixty. Note the difference." },

  { id:"lib_he_turkeytail", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_decoct",
    title:"Turkey Tail", sub:"Trametes versicolor", sc:"vit",
    body:[
      "Principles: Protection first, then Regulation.",
      "Qualities: traditionally sweet and neutral. In the cup: mild, woody and slightly earthy.",
      "Traditional: known in Chinese medicine as yun zhi, the cloud mushroom, and used as a tonic for resilience.",
      "Research: extracts made from it have been studied in clinical research, notably in Japan and China, as an addition to cancer care. These are standardized extracts, not a cup of tea, and evidence for everyday use is limited.",
      "Identify: thin, leathery fans in overlapping tiers on dead hardwood logs and stumps, with colored concentric bands and a velvety top. Turn it over. The underside is pale with tiny pores. The common look-alike, false turkey tail, has a smooth underside with no pores.",
      "Gather: only what you can name with certainty. Take it away from roads, industrial sites and treated wood, since mushrooms absorb what is around them. If you cannot identify it, buy it dried from a good source.",
      "Preparation: simmer dried or fresh pieces as a decoction, an hour or more, then strain.",
      "Safety: generally considered very safe, though any mushroom can upset a stomach. Take care with mushroom allergies, and with immune-suppressing medication. If you are being treated for cancer or any serious illness, speak to your care team before using it."
    ],
    practice:"If turkey tail grows near you, find it, turn it over and look for the pores. If it doesn't, source it dried and simmer it for an hour." },

  { id:"lib_he_cacao", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_cacao",
    title:"Cacao", sub:"Theobroma cacao", sc:"vit",
    body:[
      "Principles: Activation first, then Restoration.",
      "Qualities: bitter, rich and mildly stimulating. Contains theobromine, a little caffeine, flavanols and magnesium.",
      "Traditional: the Maya and the Aztec drank it, unsweetened and often spiced, in daily life and in ceremony. It was once used as money. Chocolate as we know it is a recent invention.",
      "Research: cacao flavanols have been linked to modest improvements in blood vessel function and in some measures of thinking. The effects are small.",
      "Preparation: use pure cacao paste or ceremonial-grade cacao, not a sweetened bar. Chop it, warm it gently in water without boiling, and whisk until smooth. Add warm spices if you like, and little or no sugar.",
      "Consume: hold the cup, then drink it slowly. This is the practice. Notice the warmth, the taste, and how you feel ten minutes later.",
      "Safety: it is a stimulant, so it can disturb sleep and raise anxiety or heartbeat in sensitive people. It is toxic to dogs. Some cacao products contain traces of cadmium and lead, so choose sources that test for them."
    ],
    practice:"Prepare cacao as a warm drink and take ten minutes to finish it, with nothing else in your hands." },

  { id:"lib_he_blend", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_blend",
    title:"Blend", sub:"Complementary plants in one cup", sc:"wis",
    body:[
      "A formula is a conversation between plants. Traditional herbalists balance a blend: one herb that leads, one that supports, and one that helps the others work or taste better.",
      "Start with two: know each one alone first. Taste them separately, then together, then add a third.",
      "Change one thing at a time: one plant, one amount, one steeping time. Otherwise you will not know what did what.",
      "Keep notes: what you used, how it tasted, how you felt. A blend you can repeat is a blend you understand.",
      "Safety: more plants means more chances of interaction. Never combine a herb you have not tried alone, and check any blend against any medication you take.",
      "A simple pattern: a warming digestive herb, a calming herb and a restorative one."
    ],
    practice:"Blend ginger and turmeric, then add a third herb you know well. Write down what each one adds." },

  { id:"lib_he_turmeric", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_blend",
    title:"Turmeric", sub:"Curcuma longa", sc:"vit",
    body:[
      "Principles: Restoration first, then Regulation and Protection.",
      "Qualities: warm, bitter and pungent, a little drying.",
      "Traditional: a kitchen spice and a medicine in India and across Asia for thousands of years, used for digestion, joints, skin and general nourishment.",
      "Research: its main compound, curcumin, has been studied for inflammation and joint discomfort, with modest results. On its own it is poorly absorbed.",
      "Preparation: simmer fresh root or powder in water or milk. Black pepper and a little fat, such as coconut milk or ghee, help the body absorb it. It stains fabric and skin.",
      "Observation: with ginger, it has been part of a warming drink that gave relief from a sore throat. This is experience, not a trial result.",
      "Safety: food amounts are generally fine. Concentrated curcumin supplements have been linked to rare liver problems. Take care with blood-thinning medication, gallbladder problems, and before surgery."
    ],
    practice:"Make a cup of turmeric and ginger with a pinch of black pepper. Taste the way each one shows up." },

  /* ── HERBALIST MASTERY ── each level: a preparation skill, then the herbs it opens. */
  { id:"lib_he_settle", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_settle",
    title:"Settle", sub:"Blending for a purpose", sc:"hrt",
    body:[
      "Until now you made single herbs and simple blends. Now you choose herbs for a reason: you decide what is needed, and let the plants answer.",
      "Name the need: bloating after a heavy meal, a stomach tight with worry, a sluggish feeling after eating. A clear aim lets you see what helped.",
      "Pattern: one warming or moving herb, one gentle or calming herb, one that restores. Peppermint moves and cools, fennel warms and eases gas, chamomile soothes.",
      "Method: infuse covered for ten minutes, sip it slowly after a meal, and write down how your stomach feels before and after. Change one herb or one amount next time.",
      "Limits: a settled stomach is a small job. Severe or lasting pain, repeated vomiting, blood, fever or weight loss are for a doctor, not a tea."
    ],
    practice:"After your next meal, make a digestive blend and sip it slowly. Note how your stomach felt before and after." },

  { id:"lib_he_peppermint", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_settle", unlockMastery:{ herbalist:2 },
    title:"Peppermint", sub:"Mentha × piperita", sc:"vit",
    body:[
      "Principles: Activation first, then Restoration.",
      "Qualities: cool, pungent, aromatic. Carminative and antispasmodic.",
      "Traditional: used from Europe to the Middle East for the stomach and the head. A cup of mint after a meal is one of the oldest habits in herbalism.",
      "Research: enteric-coated peppermint oil has reasonable evidence for easing irritable bowel symptoms. The tea is gentler and less studied.",
      "Preparation: fresh or dried leaves, covered, steeped five to ten minutes. The scent clears the head before you taste it.",
      "Safety: it can worsen heartburn and reflux. Take care with gallstones. Keep concentrated peppermint oil away from children's faces."
    ],
    practice:"Smell fresh mint, then taste the tea. Notice how it feels cool even though the cup is hot." },

  { id:"lib_he_fennel", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_settle", unlockMastery:{ herbalist:2 },
    title:"Fennel", sub:"Foeniculum vulgare", sc:"vit",
    body:[
      "Principles: Restoration first, then Regulation.",
      "Qualities: warm, sweet, aromatic. Carminative.",
      "Traditional: eaten after meals across the Mediterranean and India, often as candied or roasted seeds, to ease digestion and freshen the breath.",
      "Research: limited. Some small studies suggest it eases bloating and cramping.",
      "Preparation: lightly crush the seeds, cover with hot water and steep covered for ten minutes.",
      "Safety: people allergic to carrot-family plants may react. Concentrated fennel oil is not for casual use, and fennel tea for infants should be discussed with a doctor."
    ],
    practice:"Chew a few seeds after a meal, then compare with a cup of fennel tea." },

  { id:"lib_he_chamomile", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_settle", unlockMastery:{ herbalist:2 },
    title:"Chamomile", sub:"Matricaria chamomilla", sc:"hrt",
    body:[
      "Principles: Restoration first, then Regulation.",
      "Qualities: cool, gently bitter, soothing. Mildly relaxing and carminative.",
      "Traditional: used in Egypt, Greece and across Europe for the stomach, for sleep and for nervous tension.",
      "Research: small studies suggest modest benefits for mild anxiety and for digestion. It is a gentle plant and the evidence is gentle too.",
      "Preparation: a spoonful of dried flowers per cup, covered, steeped about ten minutes.",
      "Safety: people allergic to daisy-family plants, including ragweed, may react."
    ],
    practice:"Drink chamomile in the evening and notice what changes in your body and your thoughts after twenty minutes." },

  { id:"lib_he_steady", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_steady",
    title:"Steady", sub:"Choosing the herb for the sit", sc:"wis",
    body:[
      "Herbs can support meditation by addressing different obstacles. They are not interchangeable, and none of them is the practice.",
      "Settling: reduces unnecessary mental activity. Lemon balm and passionflower lean this way.",
      "Clarity: supports alertness and attention. Green tea leans this way.",
      "Relaxed alertness: calm without dullness. The aim of most sitting practice, and the quiet gift of green tea and lemon balm.",
      "Grounding: settledness in the body and emotions. Tulsi is traditionally used for this.",
      "Sedation is not the goal. A herb that makes you sleepy has not helped you sit.",
      "Method: drink a cup twenty to thirty minutes before you sit, then sit as usual. Try the same sit on another day without the herb and compare.",
      "The point is a clear and stable awareness, not a quiet mind produced from outside."
    ],
    practice:"Sit twenty minutes after a cup of lemon balm or tulsi. Next day sit the same way without it. Note the difference in a line." },

  { id:"lib_he_lemonbalm", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_steady", unlockMastery:{ herbalist:3 },
    title:"Lemon Balm", sub:"Melissa officinalis", sc:"hrt",
    body:[
      "Principles: Regulation first, then Cultivation.",
      "Qualities: cool, lemon-scented, gently calming and uplifting.",
      "Traditional: grown in monastery gardens across Europe, long used for nervous tension, low spirits and the stomach.",
      "Research: small studies suggest a calming effect and some benefit to attention and mood. The evidence is modest.",
      "Preparation: fresh or dried leaves, covered, steeped about ten minutes. Fresh leaves are far more fragrant.",
      "Safety: take care with thyroid conditions and with sedative medication."
    ],
    practice:"Crush a fresh leaf and breathe it in for a full minute before you drink the tea." },

  { id:"lib_he_passionflower", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_steady", unlockMastery:{ herbalist:3 },
    title:"Passionflower", sub:"Passiflora incarnata", sc:"wis",
    body:[
      "Principles: Regulation first, then Restoration.",
      "Qualities: cool and calming. Traditionally used when the mind will not stop.",
      "Traditional: used in the Americas and later in European herbalism for restlessness and sleeplessness.",
      "Research: small studies suggest benefits for anxiety and sleep. Results are mixed.",
      "Preparation: dried aerial parts, covered, steeped ten minutes. The taste is grassy and mild.",
      "Safety: it can cause drowsiness. Avoid combining with sedatives or alcohol. Avoid in pregnancy."
    ],
    practice:"Notice the pace of your thoughts before the cup and twenty minutes after." },

  { id:"lib_he_tulsi", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_steady", unlockMastery:{ herbalist:3 },
    title:"Tulsi", sub:"Ocimum tenuiflorum", sc:"hrt",
    body:[
      "Principles: Regulation first, then Cultivation and Protection.",
      "Qualities: warm, pungent, aromatic.",
      "Traditional: a sacred plant in India, grown in homes and temple courtyards and offered in daily devotion. In Ayurveda it is a tonic for stress, breath and vitality, sometimes called the Queen of Herbs. Its devotional meaning is part of what it is. Learn it with respect.",
      "Research: small studies suggest benefits for stress and blood sugar. The evidence is limited.",
      "Preparation: fresh or dried leaves, covered, steeped about ten minutes.",
      "Safety: it may lower blood sugar. Take care with diabetes medication and blood thinners, and avoid in pregnancy."
    ],
    practice:"Drink tulsi slowly, and notice whether it settles you or lifts you." },

  { id:"lib_he_syrup", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_syrup",
    title:"Sweeten", sub:"Syrups", sc:"hrt",
    body:[
      "A syrup is a strong decoction preserved in honey or sugar. It keeps a plant's warmth for the cold months and makes bitter or sharp herbs easy to take.",
      "Method: simmer the plant in water, covered, then strain. Return the liquid to the pot and simmer it uncovered until reduced by about half. Let it cool until just warm, then stir in about an equal amount of honey.",
      "Keep: bottle it, refrigerate, and use within a few weeks. Smell it before using.",
      "Warming syrup: ginger, cinnamon and a little cayenne is a classic starting mix.",
      "Honey: never give honey to infants under one year.",
      "Garlic: never store fresh garlic in oil or honey at room temperature. Garlic preparations are made fresh and refrigerated."
    ],
    practice:"Make a small batch of ginger and cinnamon syrup. Take a spoonful when you feel cold." },

  { id:"lib_he_cinnamon", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_syrup", unlockMastery:{ herbalist:4 },
    title:"Cinnamon", sub:"Cinnamomum species", sc:"vit",
    body:[
      "Principles: Activation first, then Regulation.",
      "Qualities: warm, sweet, pungent.",
      "Traditional: one of the oldest spices in trade. Used in Chinese, Ayurvedic and European medicine to warm the body and ease digestion.",
      "Research: some studies suggest a modest effect on blood sugar. The evidence is mixed.",
      "Preparation: simmer a stick in water for ten to twenty minutes. Ground cinnamon can be stirred into drinks or food.",
      "Safety: common cassia cinnamon contains coumarin, which can stress the liver in large, regular amounts. Ceylon cinnamon has far less. Take care with diabetes medication."
    ],
    practice:"Smell a stick of cinnamon, then taste the simmered water. Notice where the warmth settles." },

  { id:"lib_he_garlic", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_syrup", unlockMastery:{ herbalist:4 },
    title:"Garlic", sub:"Allium sativum", sc:"vit",
    body:[
      "Principles: Protection first, then Activation.",
      "Qualities: hot and pungent.",
      "Traditional: eaten and used as medicine from Egypt to China for thousands of years, for the chest, the stomach and the cold.",
      "Research: some evidence of a modest effect on blood pressure and cholesterol. Evidence that it prevents colds is weak.",
      "Preparation: crush or chop it and let it rest about ten minutes before cooking or eating. This lets its active compounds form.",
      "Safety: it can irritate the stomach and may add to blood-thinning medication, and should be mentioned before surgery. Never store fresh garlic in oil at room temperature."
    ],
    practice:"Crush a clove and wait ten minutes before using it. Smell the difference." },

  { id:"lib_he_cayenne", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_syrup", unlockMastery:{ herbalist:4 },
    title:"Cayenne", sub:"Capsicum annuum", sc:"vit",
    body:[
      "Principles: Activation.",
      "Qualities: hot and pungent.",
      "Traditional: grown in the Americas for thousands of years, and used worldwide for warmth, circulation and the stomach.",
      "Research: its heat compound, capsaicin, is used in creams for pain. Evidence for most other uses is limited.",
      "Preparation: start with a pinch in a drink or syrup, and add very little at a time.",
      "Safety: keep it away from the eyes and mucous membranes, and wash your hands. It can upset the stomach."
    ],
    practice:"Add a pinch to warm water with honey and lemon. Notice how far the heat travels." },

  { id:"lib_he_tincture", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_tincture",
    title:"Extract", sub:"Tinctures", sc:"wil",
    body:[
      "A tincture draws a plant's constituents into alcohol, which some plants give up more readily than water. It keeps for years and is used in small amounts.",
      "Method (folk): chop the herb, fill a clean jar about half to two thirds, and cover completely with a high-proof spirit such as 40 percent vodka. Seal, shake daily, store out of light for four to six weeks, then strain and bottle.",
      "Label: write the plant, the date and the spirit on the jar the day you make it. An unlabelled jar is a hazard.",
      "Start gentle: use a plant you know well and that has no strong effects.",
      "Alternatives: vinegar and glycerin make milder extracts for people who avoid alcohol.",
      "Safety: tinctures are not for children, pregnancy or people avoiding alcohol. Check any medication before using one. Do not make tinctures of plants you have not identified with certainty."
    ],
    practice:"Make a small jar of a gentle herb you know well. Label it, date it, and put it somewhere you will see it." },

  { id:"lib_he_lavender", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_tincture", unlockMastery:{ herbalist:5 },
    title:"Lavender", sub:"Lavandula angustifolia", sc:"hrt",
    body:[
      "Principles: Restoration first, then Regulation.",
      "Qualities: cool, aromatic, relaxing to body and emotions.",
      "Traditional: used since Roman times in baths, linens and sachets, and in European medicine for tension, headache and sleep.",
      "Research: a standardized lavender oil capsule has been studied for anxiety with positive results. Home preparations are not the same.",
      "Preparation: a few buds per cup are enough. Too much tastes soapy.",
      "Safety: do not swallow essential oil. It can cause drowsiness, and some people are allergic."
    ],
    practice:"Breathe lavender before bed for a week and see whether the sit before sleep changes." },

  { id:"lib_he_valerian", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_tincture", unlockMastery:{ herbalist:5 },
    title:"Valerian", sub:"Valeriana officinalis", sc:"wis",
    body:[
      "Principles: Restoration first, then Regulation.",
      "Qualities: warm, bitter and heavy. A sedative root with a strong, earthy smell.",
      "Traditional: used in Europe since antiquity for restlessness and sleep. In European folklore it was associated with protection and charms, and is sometimes remembered as a magician's herb. That reputation is not universal.",
      "Research: mixed. Some trials suggest a modest effect on sleep, others none.",
      "Preparation: usually as a tincture or capsule. The tea is strong and unpleasant. Use it in the evening, not before a sit.",
      "Safety: it causes drowsiness, and can cause headache or vivid dreams. Do not combine with alcohol or sedatives, and do not drive after. Not for pregnancy or children. Long-term use is not well studied."
    ],
    practice:"Notice what you want from it. If you want to sit with a clear mind, this is the wrong herb." },

  { id:"lib_he_tonic", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_tonic",
    title:"Tonic", sub:"Slow plants, patient use", sc:"vit",
    body:[
      "A tonic is not a quick fix. It supports the body over weeks, usually taken daily in modest amounts.",
      "Three kinds of effect: stimulation lifts activity for a while, energization supports your ability to keep going, restoration supports recovery. A tonic should lean toward the last two.",
      "Method: simmer a root such as astragalus, covered, for an hour or more. Take a small cup each day, or add it to soup or broth.",
      "Course: take a tonic for a few weeks, then rest from it. Notice what you feel when you stop.",
      "Record: sleep, energy, appetite and mood each week. Slow changes are easy to miss.",
      "Honest about evidence: most tonics rest on tradition and experience. Say so to yourself."
    ],
    practice:"Choose one tonic. Take it every day for a week, and write one line each night on how your energy felt." },

  { id:"lib_he_moringa", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_tonic", unlockMastery:{ herbalist:6 },
    title:"Moringa", sub:"Moringa oleifera", sc:"vit",
    body:[
      "Principles: Restoration first, then Protection.",
      "Qualities: mild, green and slightly bitter. Nutritive.",
      "Traditional: eaten across India, Africa and Southeast Asia for thousands of years. The leaves, pods and seeds are food as well as medicine.",
      "Research: the leaves are rich in protein, vitamins and minerals. Claims beyond nutrition rest on small studies.",
      "Preparation: the leaf powder in smoothies, soups or tea, or the fresh leaves cooked like spinach.",
      "Safety: use the leaves. The root and bark are not safe for regular use. Avoid in pregnancy, and take care with thyroid and diabetes medication."
    ],
    practice:"Add a little leaf powder to a meal and notice the taste and how you feel afterwards." },

  { id:"lib_he_astragalus", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_tonic", unlockMastery:{ herbalist:6 },
    title:"Astragalus", sub:"Astragalus membranaceus", sc:"vit",
    body:[
      "Principles: Restoration first, then Protection and Cultivation.",
      "Qualities: slightly warm and sweet. A tonic root.",
      "Traditional: huang qi in Chinese medicine, a leading herb for tonifying qi, the body's sustained vitality. Usually simmered in soups, broths and decoctions for weeks.",
      "Research: some laboratory and small human studies on immune function. Evidence of benefit in daily life is limited.",
      "Preparation: simmer a few slices with water for an hour or more, or add to soup. The taste is mild and sweet.",
      "Safety: take care with immune-suppressing medication and autoimmune conditions. Safety in pregnancy is not well established."
    ],
    practice:"Put a few slices in a pot of soup and notice how the broth tastes by the end." },

  { id:"lib_he_ginseng", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_tonic", unlockMastery:{ herbalist:6 },
    title:"Panax Ginseng", sub:"Panax ginseng", sc:"vit",
    body:[
      "Principles: Activation first, then Cultivation.",
      "Qualities: warm, sweet and bitter. A tonic root, stimulating to many people.",
      "Traditional: used in Korea and China for over two thousand years for stamina, recovery and vitality. Prized for the body of the root, grown for years.",
      "Research: some trials suggest modest benefits for fatigue. Results are mixed.",
      "Preparation: simmer a thin slice of root, or take it in short courses.",
      "Safety: it can disturb sleep and raise heart rate or blood pressure. It can interact with blood thinners and diabetes medication. Avoid in pregnancy. Take it in courses with breaks, not continuously."
    ],
    practice:"Take it only in the morning, and notice what it does to your sleep." },

  { id:"lib_he_concentrate", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_concentrate",
    title:"Concentrate", sub:"Stronger preparations", sc:"wil",
    body:[
      "A concentrate draws more of a plant into less volume. It is more powerful, and for the same reason it deserves more caution.",
      "Double extraction: some plants, especially tough mushrooms such as reishi, give up different constituents to water and to alcohol. Simmer in water for an hour or more, strain, then soak the plant in alcohol for weeks, strain, and combine the two liquids.",
      "Standardized extracts: commercial products set to a measured amount of one constituent. They are not the same as a home preparation, and neither is better in every way.",
      "Stronger is not better. A concentrated preparation can overshoot what the body needs, and amplifies any interaction.",
      "Source: if you buy, choose suppliers that test for identity, contaminants and strength.",
      "Rule: smaller amounts, longer breaks, and a conversation with a doctor or pharmacist if you take any medication."
    ],
    practice:"Make one concentrate from a herb you know well. Take a smaller amount than you think you need." },

  { id:"lib_he_ashwagandha", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_concentrate", unlockMastery:{ herbalist:7 },
    title:"Ashwagandha", sub:"Withania somnifera", sc:"vit",
    body:[
      "Principles: Restoration first, then Regulation and Cultivation.",
      "Qualities: warm, bitter and earthy. A tonic root.",
      "Traditional: a rasayana in Ayurveda, a rejuvenative taken for strength, calm and resilience. Its name refers to the smell of a horse.",
      "Research: several small trials suggest modest reductions in stress and improvements in sleep. Quality varies.",
      "Preparation: root powder simmered in milk or water, or in capsules.",
      "Safety: rare cases of liver injury have been reported. It can affect the thyroid and cause drowsiness. Avoid in pregnancy, and take care with autoimmune conditions. It is a nightshade."
    ],
    practice:"Take it in the evening and watch your sleep over a week." },

  { id:"lib_he_rhodiola", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_concentrate", unlockMastery:{ herbalist:7 },
    title:"Rhodiola", sub:"Rhodiola rosea", sc:"vit",
    body:[
      "Principles: Activation first, then Regulation.",
      "Qualities: cool and bitter. A mountain root of the far north.",
      "Traditional: used in Scandinavia, Siberia and Central Asia for stamina and endurance in harsh conditions.",
      "Research: small trials suggest benefits for fatigue and stress. Results are modest.",
      "Preparation: usually as a tincture or capsule, in the morning.",
      "Safety: it can cause restlessness or poor sleep. Take care with anxiety, with bipolar disorder and with stimulants. Wild rhodiola is over-harvested, so choose cultivated sources."
    ],
    practice:"Take it only in the morning, and notice whether it sharpens you or makes you restless." },

  { id:"lib_he_reishi", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_concentrate", unlockMastery:{ herbalist:7 },
    title:"Reishi", sub:"Ganoderma lucidum", sc:"vit",
    body:[
      "Principles: Cultivation first, then Protection and Restoration.",
      "Qualities: bitter, tough and woody.",
      "Traditional: lingzhi in China, the mushroom of spiritual potency, associated in Daoist practice with calm of spirit and long life. A tonic for resilience and nourishment.",
      "Research: limited human evidence. Some small studies suggest effects on immune function and fatigue.",
      "Preparation: a long decoction of an hour or two, or a double extraction. It is too bitter and woody to eat.",
      "Safety: it can cause dry mouth, stomach upset and, rarely, liver problems. It may add to blood-thinning medication. Take care with immune-suppressing medication."
    ],
    practice:"Simmer it slowly and sip the bitter cup in silence. Notice how long the taste lasts." },

  { id:"lib_he_formula", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_formula",
    title:"Formulate", sub:"The structure of a formula", sc:"wis",
    body:[
      "A formula has a purpose, and each plant in it has a job. A pile of useful herbs is not a formula.",
      "Traditional structure: Chinese medicine names the roles chief, deputy, assistant and envoy. One herb leads, another supports it, another balances or softens it, and another carries the rest to where they are needed. You can borrow the idea.",
      "Method: state the aim in a sentence. Choose a lead herb. Add a supporting herb. Add one that balances or improves the taste. Keep the number small.",
      "One change at a time: otherwise you will not learn which plant did what.",
      "Record: the aim, the herbs, how it tasted, how you felt, and what you would change.",
      "Safety: more herbs means more chances of interaction, with each other and with medication. Beyond everyday use, work with a trained practitioner."
    ],
    practice:"Write one sentence about what you need. Build a three-herb formula around it and keep notes for a week." },

  { id:"lib_he_ferment", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_ferment",
    title:"Ferment", sub:"Letting life do the work", sc:"hrt",
    body:[
      "Fermentation lets microbes transform a plant. It changes taste, texture and what the plant offers, and it keeps living preparations alive.",
      "Ginger bug: a starter made of grated ginger, sugar and water. Feed it a spoonful of each daily for a few days, covered with a cloth, until it fizzes. Add a few spoonfuls to sweetened herbal tea, bottle it, and let it carbonate for a day or two.",
      "Clean: use clean jars and utensils. Fermentation favors the right microbes, but cleanliness helps.",
      "Trust your senses: pleasantly sour and fizzy is good. Fuzzy mold or a rotten smell means discard it and start again.",
      "Pressure: sealed bottles of fizzing liquid build pressure. Open them carefully, and refrigerate when ready.",
      "Not for everything: fermenting low-acid foods in oil or in sealed jars carries real risk. Begin with ginger bug and learn from a good source before going further."
    ],
    practice:"Start a ginger bug and feed it daily. Watch it change, and note the day it first fizzes." },

  { id:"lib_he_alchemy", unlock:0, section:"Path Skills", pathId:"herbalist", pathName:"Herbalist", skillUnlockQuest:"he_alchemy",
    title:"The Alchemist", sub:"Inner and outer", sc:"wis",
    body:[
      "Alchemy has always had two sides, and the old traditions rarely separated them.",
      "Outer alchemy: working with substances and their transformations. Plants, minerals, fire, extraction, fermentation, the long craft of separating, purifying and recombining. Its history includes chemistry, medicine and a great many accidents.",
      "Inner alchemy: working with yourself. The refinement of body, breath and mind, until what is coarse becomes subtle. Daoist traditions call it neidan. Western traditions speak of the Great Work. It is practiced through the same disciplines you have been walking since the first Sit.",
      "Divine Arts holds them together: working consciously with substances in ways that support human development and connection with the Divine. The definition is open, and will grow through practice, not before it.",
      "No single page can teach this. Find a teacher, or follow the questions yourself through the texts and traditions. Take your time, and trust slow understanding over quick results.",
      "Safety: outer alchemy has a long record of harm. Historical alchemists poisoned themselves with mercury, arsenic and lead. Do not work with toxic substances, and do not work with psychoactive plants. Do not attempt fire or distillation without a teacher.",
      "Complexity or concentration does not make a preparation better."
    ],
    practice:"Choose one question about alchemy, inner or outer, and follow it for a week. Write down what you find, and what you still do not know." },

  /* ── WIZARD ── Understand, Will, Surrender. */
  { id:"lib_wz_trial", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_trial",
    title:"Wizard Trial", sub:"Belly, crown, brow", sc:"wil",
    body:[
      "The Wizard brings thought into form through three movements: understanding how things work, willing them, and surrendering them to Source. The trial gives each a place in the body. Three sessions, three minutes each.",
      "Stand, and gather attention in the belly. Will is held low, not in the head. Feel it settle and steady.",
      "Sit, and let attention rise to the crown. Open upward, without reaching. This is where you meet what is larger than you.",
      "Walk, and rest attention at the brow. Watch how the world moves around you: cause, pattern, consequence.",
      "After each session, choose the center your awareness landed on."
    ],
    practice:"Stand, Sit and Walk for three minutes each: belly, crown, then brow. Choose that center on the review screen after each one." },

  { id:"lib_wz_way", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_trial",
    title:"The Wizard's Way", sub:"Understand, Will, Surrender", sc:"wis",
    body:[
      "The Wizard seeks to understand, as deeply as possible, how reality works, and to use will to bring thought into form. It does this in union with Source, not against it.",
      "Understand: study the mechanics. Physics and biology, the mind, and the maps the traditions drew. The deeper you see, the more precisely you can act.",
      "Will: hold an intention clearly, and act on it. Will is not wanting. Will is the step taken.",
      "Surrender: offer the outcome to Source. You plant, and something larger decides when and how it grows. Surrender is not giving up. It is what lets will move without force.",
      "Mystic and Wizard: the Mystic seeks union for its own sake. The Wizard seeks union in order to create.",
      "An honest note: if something does not come to pass, it is not proof that you failed to believe. Reality is larger than any one will. The Ledger exists so you can learn from what actually happens."
    ],
    practice:"Name one thing you want. Ask: do I understand what it takes? Am I acting on it? Can I let go of how it turns out?" },

  { id:"lib_wz_why", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_why",
    title:"Why", sub:"Following a question down", sc:"wis",
    body:[
      "Every ordinary thing rests on something deeper. A child's chain of whys is one of the oldest tools of understanding.",
      "Method: choose one thing, such as fire, a seed or a thought. Ask why it happens. Look up or work out the answer, then ask why about that answer. Write each layer down.",
      "Keep going: after a few layers you reach chemistry, then physics, then questions science is still working on. Mark where knowledge ends and guesses begin.",
      "Honesty: when you reach what no one fully knows, say so. Do not fill the gap with a pleasing story.",
      "Two kinds of answer: how something happens, and why it exists at all. Science answers the first. The second belongs to philosophy and the traditions. Keep them apart, and learn from both."
    ],
    practice:"Take one ordinary thing down five layers of why. Write the last layer, and whether anyone truly knows the answer." },

  { id:"lib_wz_pattern", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_pattern",
    title:"As Above, So Below", sub:"Patterns across scales", sc:"wis",
    body:[
      "As above, so below is a Hermetic saying: the same principles appear at every level of reality. Modern science finds something similar: many patterns recur across scales.",
      "Spirals: in shells, sunflower seeds, hurricanes and galaxies.",
      "Branching: in rivers, lungs, trees, blood vessels and lightning.",
      "Cycles: in breath, days, seasons, populations and economies.",
      "Networks: in neurons, roots and fungi, cities and friendships.",
      "Method: choose one pattern. Study it at two scales and ask what is truly the same and what only looks similar. Some resemblances share a cause, others are coincidence.",
      "Then turn it inward: where does this pattern appear in your own life?"
    ],
    practice:"Choose one pattern. Find it in nature, then in your own life. Write what each teaches about the other." },

  { id:"lib_wz_vision", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_vision",
    title:"Vision", sub:"The vision board", sc:"wil",
    body:[
      "A vision board makes what you want visible. It turns a vague wish into something you see every day.",
      "Start from your values: if you have forged My Path, build the board from your values and your ideal. The board is the picture of the story you have already named.",
      "Few and true: a handful of images, each one something you truly want, not what you think you should want. Remove anything that does not move you.",
      "Specific: a particular place, a kind of work, a way of feeling in the body. Specific images are easier to act on.",
      "Visible: put it where you will see it daily, on paper, a wall or a screen.",
      "Research: studies by Gabriele Oettingen found that imagining only the outcome can lower the drive to act. People do better when they picture the outcome, then the obstacle in the way, then plan what they will do. Pair the board with action and surrender: that is the rest of this path.",
      "Revisit it: a board is a living thing. Change it when you change."
    ],
    practice:"Make your board. For each image, write one obstacle and one action you could take this week." },

  { id:"lib_wz_intend", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_intend",
    title:"Intention", sub:"Will is the step", sc:"wil",
    body:[
      "An intention is a clear decision about what you will bring into being. Will is what carries it from thought into form.",
      "Clear: state it in one sentence, in the present or as a commitment. Vague intentions produce vague results.",
      "Small enough to act on: choose something you can take a step toward today.",
      "Action: each day, one action, however small. An email sent, a page written, a phone call made. The step is the will.",
      "Notice resistance: when you avoid the step, notice what you feel. That is part of the study.",
      "Hold it lightly: will without surrender becomes force. The next quest is the other half."
    ],
    practice:"Write one intention in a sentence. Each day this week, take one action toward it and log it." },

  { id:"lib_wz_surrender", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_surrender",
    title:"Surrender", sub:"Offering the outcome", sc:"ali",
    body:[
      "Surrender is not giving up. It is giving over: doing your part fully, then offering the result to Source.",
      "Why it matters: will alone grips. Gripping creates tension, fear and narrow sight. Surrender lets will move freely, and opens you to outcomes larger than you planned.",
      "Method: sit, and bring your intention to mind. Feel how much you want it. Then offer it. Thy will, not mine, or whatever words are true for you. Feel the grip loosen, and stay with that.",
      "In the body: surrender often feels like an exhale, a softening in the belly and chest, a lightness at the crown.",
      "Repeat: surrender is rarely done once. The grip returns. Offer it again."
    ],
    practice:"Sit with one intention for ten minutes. Each time you notice gripping, exhale and offer it again." },

  { id:"lib_wz_ledger", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_ledger",
    title:"The Ledger", sub:"An honest record, with no deadline", sc:"wis",
    body:[
      "The Ledger is where you record what you intend and what actually happens. It is how the Wizard studies manifestation in their own life.",
      "Open an intention: write it in one line. It is dated the day you open it.",
      "Add notes: whenever something moves. An action, a sign, a setback, a surprise. Next week, or years from now.",
      "No deadline: some things take a decade to fall into place. An intention can stay open as long as it is alive.",
      "Close it, if you want: came to pass, changed shape, or released. Released is not failure. Sometimes the wanting was the lesson.",
      "Read it back: once a year or so, read the whole Ledger. Patterns appear over years that cannot be seen in a week.",
      "The Ledger is found in this quest. Open it whenever you need it."
    ],
    practice:"Open three intentions. Add a note to one of them when something moves." },

  { id:"lib_wz_work", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_work",
    title:"The Work", sub:"Thought into form", sc:"wil",
    body:[
      "The Work is the Wizard's first manifestation with proof you can touch: one real thing brought from thought into form.",
      "Choose something small and concrete: a shelf, a garden bed, a letter written and sent, something broken made whole.",
      "Understand: learn what it takes. Materials, steps, skills.",
      "Will: decide, and act until it is done.",
      "Surrender: offer the outcome. It may come out differently than you imagined.",
      "Finish it: an unfinished work is still a thought. The Wizard finishes.",
      "Afterwards, write it in the Ledger. You have done the thing this path is about."
    ],
    practice:"Choose one small thing to bring into form this week. Finish it." },

  { id:"lib_wz_dream", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_dream",
    title:"Dream", sub:"Lucid dreaming", sc:"wis",
    body:[
      "A lucid dream is one in which you know you are dreaming. In it, thought and form are very close: you can study how intention shapes experience directly.",
      "Dream journal: keep a notebook by the bed. Write whatever you remember the moment you wake, before you move. Recall grows with practice.",
      "Reality checks: several times a day, ask honestly whether you are dreaming. Look at text twice, or check your hands. The habit carries into dreams.",
      "Intention before sleep: as you fall asleep, repeat that you will recognize the next dream. This method was developed by the researcher Stephen LaBerge.",
      "Once lucid: stay calm, or you will wake. Look at your hands, touch the ground, then explore.",
      "Rest first: sleep matters more than lucidity. Do not trade good sleep for dream practice. Sleep paralysis can happen and is harmless, though frightening."
    ],
    practice:"Keep a dream journal for two weeks. Do five reality checks each day." },

  { id:"lib_wz_matter", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_matter",
    title:"Matter and Energy", sub:"What things are made of", sc:"wis",
    body:[
      "Matter is not what it seems. Solid things are made of atoms, which are mostly empty space held in place by fields and forces.",
      "Energy and mass: Einstein showed that mass is a form of energy. A small amount of matter holds an enormous amount of it.",
      "Fields: modern physics describes particles as excitations in fields that fill all of space.",
      "Where it stops: no one knows what most of the universe is made of. Dark matter and dark energy are names for what is not yet understood.",
      "Honesty: in quantum physics, observation means measurement, an interaction with the system. It is not proof that consciousness creates reality. Be wary of anyone who says it is.",
      "Study it well and the real picture is stranger and more beautiful than the shortcuts."
    ],
    practice:"Choose one question about matter or energy. Study it from a good source until you can explain it simply." },

  { id:"lib_wz_season", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_season",
    title:"A Season", sub:"Holding will over time", sc:"wil",
    body:[
      "Many intentions fail not because they are wrong but because they are dropped. A season, about three months, teaches will to last.",
      "Choose: one intention that matters, too large for a week, small enough for a season.",
      "Open it in the Ledger, with the date.",
      "Each week: take at least one real action, and sit once to surrender it.",
      "Notice: the season will have its own rhythm. Effort rises and falls. Keep going through the low weeks.",
      "At the end, write what happened, whether or not it came to pass."
    ],
    practice:"Open a season's intention in the Ledger today. Write the first action you will take this week." },

  { id:"lib_wz_mind", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_mind",
    title:"Mind", sub:"The instrument studies itself", sc:"wis",
    body:[
      "Every act of will passes through the mind. To understand reality, the Wizard must understand the one doing the understanding.",
      "What science knows: thoughts, emotions and perceptions correlate with activity in the brain. Attention can be trained, and practice changes the brain.",
      "What it does not: why any of this is experienced at all. Philosophers call this the hard problem of consciousness. It is still open.",
      "What the traditions say: many hold that awareness is primary, and the world appears within it. Vedanta, Buddhism and Western mysticism each describe this differently.",
      "Your own evidence: you have spent many hours watching your mind. That is study too.",
      "Hold both: the brain, and the awareness that knows it. Do not let either swallow the other."
    ],
    practice:"Sit for twenty minutes. Notice the difference between a thought and the awareness that knows it." },

  { id:"lib_wz_wuwei", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_wuwei",
    title:"Wu Wei", sub:"Surrender in action", sc:"ali",
    body:[
      "Wu wei is a Daoist idea, often translated as effortless action. It is not doing nothing. It is acting in harmony with how things move, without forcing.",
      "The Bhagavad Gita teaches the same in another language: you have a right to your action, but not to its fruits.",
      "In practice: give the work your full attention and skill. Let go of the outcome while your hands are still moving.",
      "Signs of forcing: tension, hurry, arguing with what is. Signs of flow: ease, timing, the next step appearing.",
      "Surrender in the sit becomes surrender in the day."
    ],
    practice:"Choose one task today. Do it as well as you can, and each time you catch yourself gripping the result, let it go." },

  { id:"lib_wz_hermetic", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_hermetic",
    title:"The Hermetic Principles", sub:"An old map of reality", sc:"wis",
    body:[
      "Hermeticism is a Western tradition drawn from texts attributed to Hermes Trismegistus, written in the early centuries of the common era.",
      "The seven principles commonly taught today come from The Kybalion, published in 1908. They are a modern summary, not an ancient text.",
      "Mentalism: the All is mind. Correspondence: as above, so below. Vibration: nothing rests, everything moves. Polarity: everything has its opposite. Rhythm: everything flows, out and in. Cause and effect: every cause has its effect. Gender: masculine and feminine principles are in everything.",
      "Use it as a map: test each principle against your life. Keep what you find true. Notice what is metaphor.",
      "Go deeper: this is a whole tradition. Find a teacher, or read the original texts and their scholars, and follow the questions yourself."
    ],
    practice:"Choose one principle. For a week, look for it in your life, and write where it holds and where it does not." },

  { id:"lib_wz_maps", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_maps",
    title:"The Maps", sub:"How the traditions drew reality", sc:"wis",
    body:[
      "Every tradition drew a map of how reality is layered, and how the human being moves through it.",
      "Kabbalah: the Tree of Life, ten emanations through which the divine becomes the world.",
      "Vedanta: five sheaths, from the body through breath, mind and wisdom to bliss, around the Self.",
      "Daoism: the three treasures, essence, energy and spirit, refined one into the next.",
      "Use them side by side: notice where they agree. That agreement may point at something real.",
      "A map is not the territory: each was drawn in a culture and a language. Respect the source, and do not mistake the drawing for the ground.",
      "Go deeper: each is a lifetime's study. Find a teacher, or follow the questions yourself."
    ],
    practice:"Choose two maps. Draw them side by side, and mark where they line up." },

  { id:"lib_wz_year", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_year",
    title:"A Year", sub:"The long will", sc:"wil",
    body:[
      "A year turns will into a way of life. Seasons pass, energy changes, and the intention has to survive them all.",
      "Choose: the intention that matters most to you now.",
      "Open it in the Ledger, with the date.",
      "Rhythm: act every week. Surrender every week. Review at each change of season.",
      "Allow it to change shape: in a year, the intention may grow, narrow or become something else. Note it in the Ledger.",
      "At the end, read the year back. Write what you understand now that you did not before."
    ],
    practice:"Open your year's intention in the Ledger. Write the four dates you will review it." },

  { id:"lib_wz_onewill", unlock:0, section:"Path Skills", pathId:"wizard", pathName:"Wizard", skillUnlockQuest:"wz_onewill",
    title:"One Will", sub:"Will and Source as one", sc:"ali",
    body:[
      "Every tradition that goes deep enough arrives here: the will you have been training was never separate from Source.",
      "Christian mystics say thy will be done. Daoists speak of following the Dao. Vedanta says the Self and the absolute are not two.",
      "In practice: intention arises, and you notice it was given. Action follows, and you notice it is carried. Surrender stops being an act, and becomes how you live.",
      "This is not passivity. The Wizard still studies, chooses and works, often more fully than before.",
      "No page can bring you here. Practice, teachers and time can."
    ],
    practice:"Sit, and let intention arise without choosing it. Notice where it comes from." },

  /* ── SWORD SAINT ── Divine Sword, Intent Action, Feel Future. */
  { id:"lib_ss_trial", unlock:0, section:"Path Skills", pathId:"sword", pathName:"Sword Saint", skillUnlockQuest:"ss_trial",
    title:"Sword Saint Trial", sub:"The three centers as one", sc:"ali",
    body:[
      "The Sword Saint's practice rests on one thing: the three centers lined up as a single column. The trial builds it before any sword is held.",
      "Belly: the lower center, below the navel. Often called the lower dantien. This is where attention will rest.",
      "Heart: the center of the chest.",
      "Head: the center behind the brow.",
      "Sit for ten minutes, then stand for ten. In each, feel all three at once, one above the other. If you lose one, find it again, without strain.",
      "After each session, select all three centers on the review screen: belly, heart and head."
    ],
    practice:"Sit ten minutes and stand ten minutes, holding belly, heart and head as one column. Select all three after each session." },

  { id:"lib_ss_wood", unlock:0, section:"Path Skills", pathId:"sword", pathName:"Sword Saint", skillUnlockQuest:"ss_trial",
    title:"The Wooden Sword", sub:"What to train with, and safely", sc:"str",
    body:[
      "Train with a wooden sword (a bokken) or a plain straight stick about the length of your arm and body together. Never a live blade outside a school, under a teacher.",
      "Space: clear room in every direction, overhead too. Check behind you before you begin. Outdoors is best.",
      "Grip: two hands, a fist's width apart. The lower hand at the very end of the handle, the upper hand just below the guard. Hold mostly with the last three fingers, wrists soft.",
      "Guard: feet a little apart, one forward. The tip points at the throat of an imagined opponent, hands in front of the belly. The sword extends from the center, not from the arms.",
      "Partners: slow, with no contact, and only with someone who agrees. Speed comes years later, if at all.",
      "Stop if anything hurts. Wrists, elbows and shoulders adapt slowly."
    ],
    practice:"Find your sword. Hold it in guard for one minute and feel where it connects to your center." },

  { id:"lib_ss_sense", unlock:0, section:"Path Skills", pathId:"sword", pathName:"Sword Saint", skillUnlockQuest:"ss_sense",
    title:"Divine Sense", sub:"Feeling the Divine in yourself", sc:"ali",
    body:[
      "Divine Sense is the ability to feel the Divine nature in yourself. Everything in this class grows from it.",
      "Line up: bring belly, heart and head into one column, as in the trial.",
      "Release: let go of will and effort. Stop trying to feel anything. As effort drops, attention sinks on its own into the belly, the lower dantien.",
      "Rest: let attention rest there. Notice what is present when nothing is being pushed: often warmth, fullness, quiet, a sense of being held or of something larger.",
      "Don't chase it: if you grab at the feeling, it fades. Release again, and let it return.",
      "This sense becomes your reference. Later you will compare other feelings against it."
    ],
    practice:"Sit, line up the three centers, then release all effort. Rest in the belly for ten minutes and note what you feel there." },

  { id:"lib_ss_breath", unlock:0, section:"Path Skills", pathId:"sword", pathName:"Sword Saint", skillUnlockQuest:"ss_breath",
    title:"Divine Breath", sub:"Breathing it into the body", sc:"vit",
    body:[
      "Divine Breath takes the Divine Sense from the belly and fills the body with it.",
      "Begin with Divine Sense: three centers aligned, effort released, attention resting low.",
      "Inhale: breathe gently into the belly and feel the sense there grow.",
      "Exhale: let it spread outward, into the chest, the arms, the legs, the skin.",
      "Each breath widens it a little more, until the whole body feels filled.",
      "Never force the breath. Slow, quiet and natural. If you feel dizzy, return to normal breathing."
    ],
    practice:"Stand and breathe Divine Sense outward for ten minutes, until it reaches the hands and the feet." },

  { id:"lib_ss_sword", unlock:0, section:"Path Skills", pathId:"sword", pathName:"Sword Saint", skillUnlockQuest:"ss_sword",
    title:"Divine Sword", sub:"Letting it flow into the blade", sc:"ali",
    body:[
      "Divine Sword extends the Divine Sense beyond the body, into the sword.",
      "Stand in guard: three centers aligned, effort released, attention low.",
      "Breathe it outward as in Divine Breath, until it reaches the hands.",
      "Then let it continue: through the handle, along the blade, to the tip. The sword becomes part of you, not a thing you are holding.",
      "Stay still: this practice is stationary. Ten minutes in guard, with the current running from belly to tip.",
      "Signs: the sword feels lighter, or alive, or simply connected. If it feels heavy and separate, return to the belly and begin again."
    ],
    practice:"Stand in guard for ten minutes and feel the current move from the three centers to the tip of the sword." },

  { id:"lib_ss_motion", unlock:0, section:"Path Skills", pathId:"sword", pathName:"Sword Saint", skillUnlockQuest:"ss_motion",
    title:"Sword in Motion", sub:"The cut", sc:"str",
    body:[
      "Now the sword moves, and the current must keep flowing through every cut.",
      "Raise: lift the sword overhead along the center line, from the belly, not the shoulders.",
      "Cut: bring it straight down the center line. Stop with the tip at the height of an imagined opponent's head or chest. Exhale as you cut.",
      "Return: back to guard, unhurried, still connected.",
      "Footwork: step forward with the cut, back with the return, or stay planted at first.",
      "Quality over speed: a slow cut with the Divine Sword running through it is worth more than a hundred empty ones. When you lose the current, stop and find it again."
    ],
    practice:"Make cuts in sets of 50, resting between sets. Count only the cuts in which the current stayed alive, until you reach 500." },

  { id:"lib_ss_intent", unlock:0, section:"Path Skills", pathId:"sword", pathName:"Sword Saint", skillUnlockQuest:"ss_intent",
    title:"Intent Action", sub:"Moving from the heart and gut", sc:"wil",
    body:[
      "Intent Action is movement with purpose behind it. No gap between knowing and doing.",
      "Purpose: hold a direction in your life, something you are moving toward. Let it be felt in the heart and the gut, not only thought in the head.",
      "Heart and gut: practice moving straight from that connection. The cut begins there, not in the mind.",
      "Alignment: heart, body, action and purpose lined up, the way the three centers line up in stillness.",
      "No hesitation: when the cut is decided, it is already moving.",
      "Off the mat: the same practice works in life. Notice when action comes from the heart and gut, and when it comes from doubt or habit."
    ],
    practice:"Before each set, name your direction in one word. Cut from the heart and gut, not from the head, until you reach 1000." },

  { id:"lib_ss_unity", unlock:0, section:"Path Skills", pathId:"sword", pathName:"Sword Saint", skillUnlockQuest:"ss_unity",
    title:"Sword Unity", sub:"Divine Sword and Intent Action, blended", sc:"ali",
    body:[
      "Sword Unity brings the two together: the Divine current filling the sword, and purpose moving it.",
      "Begin still: Divine Sense, Divine Breath, then Divine Sword in guard.",
      "Add purpose: let your direction come alive in the heart and gut.",
      "Then move: cut, step, turn, and return. The current fills the blade. The purpose moves it.",
      "Blend until there are not two things happening, but one.",
      "If either drops, the current or the purpose, slow down until both return."
    ],
    practice:"Practice for fifteen minutes, moving only when both the current and the purpose are present." },

  { id:"lib_ss_future", unlock:0, section:"Path Skills", pathId:"sword", pathName:"Sword Saint", skillUnlockQuest:"ss_future",
    title:"Feel Future", sub:"Feeling the direction, and changing it", sc:"wis",
    body:[
      "Feel Future is feeling where a direction leads, and being able to change direction or position in time.",
      "The reference: begin in Divine Sense. That feeling is the measure.",
      "The long path: hold one direction in your life in mind, a choice, a relationship, a project, and feel where it leads. Then compare that feeling with the Divine Sense. Does it widen, settle, warm? Or narrow, tighten, dim?",
      "Compare: hold a different direction, and feel again. Notice which ones feel like the Divine, and which do not.",
      "The immediate path: in training, with a partner if you can, feel which way the attack is coming before it arrives, and change position. Alone, move and turn by feel, not by plan.",
      "Honesty: a feeling is information, not certainty. Check it against what actually happens, and learn from the difference.",
      "Change direction: the practice is not only feeling the future, but moving when it asks you to."
    ],
    practice:"Sit in Divine Sense. Hold two possible directions in your life, one at a time, and compare each with it. Write which felt closer to the Divine." },

];
/* Any quest without a written page still gets one, so Library links never dead-end. */
const LIBRARY_ENTRIES = [
  ...LIBRARY_AUTHORED,
  ...Object.entries(QUEST_CHAINS).flatMap(([cid,chain]) => chain
    .filter(q=>q.libId && !LIBRARY_AUTHORED.some(e=>e.id===q.libId))
    .map(q=>({ id:q.libId, unlock:0, section:"Path Skills", pathId:cid, pathName:CLASS_BY_ID[cid]?.name||"",
      skillUnlockQuest:q.id, title:q.title, sub:"", sc:CLASS_BY_ID[cid]?.primaryStats?.[0]||"wis",
      body:[ q.criteria || "Follow the quest page for this practice." ], practice:"" }))),
];

const ANCHOR_SUBQUESTS = [
  { id:"alignment", libId:"alignment", label:"Alignment",  hint:"The Vertical Axis",       sc:"str" },
  { id:"release",   libId:"release",   label:"Release",    hint:"Deliberate Softening",     sc:"hrt" },
  { id:"breath",    libId:"breath",    label:"Breath",     hint:"The Current Already Moving", sc:"wis" },
];

const CHAPTER_META = [
  {n:1, title:"The Current",                sub:"Recognition",                        act:"ACT I"},
  {n:2, title:"The Doorway",               sub:"Where attention goes, energy flows",  act:"ACT I"},
  {n:3, title:"The First Ground",          sub:"A place in the world",               act:"ACT I"},
  {n:4, title:"Foundations of Mastery",    sub:"The hidden foundations",              act:"ACT I"},
  {n:5, title:"The Living World",          sub:"The oldest teacher",                 act:"ACT I"},
  {n:6, title:"Cultivating the Capacities",sub:"The invisible harvest",              act:"ACT I"},
  {n:7, title:"The Three Fires",           sub:"Centers of being",                   act:"ACT I"},
];
const CHAPTER_SCENES = { 1:DRIFT_SCENES, 2:DOORWAY_SCENES, 3:PLACED_SCENES, 4:MASTERY_SCENES, 5:LIVING_WORLD_SCENES, 6:GROWING_SCENES, 7:THREE_FIRES_SCENES };
const CHAPTER_QUESTS = {
  1: { label:"The Current",          desc:"Recognize the current that carries us — and the turning that calls us back." },
  2: { label:"Who are you, really?", desc:"Anchor once. Enter the house of your soul." },
  3: { label:"Plant your feet",      desc:"Anchor a session. Mark your ground on the map." },
  4: { label:"The three gates",      desc:"Read each form. Practice Sit, Stand, and Walk — five minutes each." },
  5: { label:"Enter the world",      desc:"Take your practice outside. Complete one walking session in the living world." },
  6: { label:"Build the vessel",     desc:"Bring every capacity to 30 XP. Practice across all forms." },
  7: { label:"Tend the fires",       desc:"Read each Center. Complete a 5-minute session in each — awareness landing on that center." },
};

/* ════════════════════════ CLASS SYSTEM — UI ════════════════════════════════ */

/* The "Choose Your Path" screen, shown when the gate is met and no class chosen.
   Picking a class sets it active and drops the player into the Foundation Trial. */
/* ─── PATH BADGES + PORTAL ───────────────────────────────────────────────
   Character sheet: one badge per path the player can see. Walked paths show
   their mastery (or chain progress while still learning); foundation paths
   not yet chosen sit faint; advanced paths appear only once their gate opens.
   Tapping a walked path opens its portal: one screen, mostly numbers. */
/* Mastery / Presence stars: one tiny star per level, drifting in slow orbits
   around the node like dust. Placement and size are seeded from the node's id,
   so the same level always looks the same. The more stars there are, the
   smaller each one gets (so 100 still reads as a fine cloud, not a clump), and
   they spread across more orbit lanes as the count grows. Lanes turn at
   different speeds and in alternating directions; reduced-motion keeps them
   still. r0 = the node's radius; the stars live just outside its ring. */
function starSeed(str){ let h=1779033703^str.length; for(let i=0;i<str.length;i++){ h=Math.imul(h^str.charCodeAt(i),3432918353); h=h<<13|h>>>19; } return h>>>0; }
function seededRand(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=Math.imul(a^a>>>15,1|a); t=(t+Math.imul(t^t>>>7,61|t))^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function starLayout(level, r0, seedStr){
  const n=Math.min(300, Math.max(0, Math.floor(level||0)));
  if(!n) return { lanes:[], reach:0 };
  const rnd=seededRand(starSeed(seedStr));
  const laneCount=Math.min(6, 1+Math.floor((n-1)/12));
  const base=r0+9, gap=4.5;
  const lanes=Array.from({length:laneCount},(_,i)=>({ R:base+i*gap, dur:46+i*17, dir:i%2?-1:1, stars:[] }));
  const scale=4.4/(1+n/44);                 // shrinks as the count grows
  for(let i=0;i<n;i++){
    const lane=lanes[i%laneCount];
    const size=Math.max(1.4, Math.min(3.4, scale*(0.4+rnd()*1.6)));
    lane.stars.push({ ang:rnd()*Math.PI*2, off:(rnd()-0.5)*3.2, size, op:0.45+rnd()*0.55, spark:size>=2.4 });
  }
  return { lanes, reach: base+(laneCount-1)*gap+3 };
}
function MasteryStars({ level, color, r0, seed }){
  const lay=useMemo(()=>starLayout(level, r0, seed),[level, r0, seed]);
  if(!lay.lanes.length) return null;
  return (
    <>
      {lay.lanes.map((ln,li)=>{
        const S=(ln.R+4)*2, c=S/2;
        return (
          <svg key={li} aria-hidden="true" className="asc-star-lane" width={S} height={S} viewBox={`0 0 ${S} ${S}`}
            style={{position:"absolute",left:"50%",top:"50%",marginLeft:-c,marginTop:-c,pointerEvents:"none",overflow:"visible",
              animation:`ascStarSpin ${ln.dur}s linear infinite ${ln.dir<0?"reverse":"normal"}`}}>
            {ln.stars.map((st,i)=>{
              const rr=ln.R+st.off, x=c+Math.cos(st.ang)*rr, y=c+Math.sin(st.ang)*rr, z=st.size;
              return st.spark
                ? <path key={i} d={`M${x} ${y-z*1.5} L${x+z*0.4} ${y-z*0.4} L${x+z*1.5} ${y} L${x+z*0.4} ${y+z*0.4} L${x} ${y+z*1.5} L${x-z*0.4} ${y+z*0.4} L${x-z*1.5} ${y} L${x-z*0.4} ${y-z*0.4}Z`} fill={color} opacity={st.op}/>
                : <circle key={i} cx={x} cy={y} r={z*0.5} fill={color} opacity={st.op}/>;
            })}
          </svg>
        );
      })}
    </>
  );
}
function classBadgeState(cid, classState){
  const chosen=(classState?.chosenClasses||[]).includes(cid);
  const qp=classState?.questProgress||{};
  const chain=(QUEST_CHAINS[cid]||[]).filter(isChainQuest);
  const done=chain.filter(q=>qp[q.id]).length;
  const complete=chainComplete(cid, qp);
  const level=complete ? masteryLevelFromXP(cid, classState?.mastery?.[cid]?.xp||0) : 0;
  return { chosen, done, total:chain.length, complete, level };
}
function PathSigil({ cls, size=44, faint=false }){
  return (
    <div style={{width:`${size}px`,height:`${size}px`,borderRadius:"50%",border:`1px solid ${AC(cls.accent)}${faint?"55":""}`,
      background:faint?"transparent":`${AC(cls.accent)}1f`,display:"flex",alignItems:"center",justifyContent:"center",
      boxShadow:faint?"none":`0 0 10px ${AC(cls.accent)}33`}}>
      <span style={{...dsp(`${Math.round(size*0.4)}px`,faint?C.dim:C.cream,500,"0")}}>{cls.name[0]}</span>
    </div>
  );
}
function PathBadges({ classState, gateOpen=false, onOpenPath=()=>{} }){
  if(!gateOpen && !(classState?.chosenClasses||[]).length) return null;
  const visible=CLASSES.filter(c=>{
    const chosen=(classState?.chosenClasses||[]).includes(c.id);
    if(chosen) return true;
    if(ADVANCED_CLASS_REQS[c.id]) return advancedGateMet(c.id, classState?.questProgress||{}, classState?.mastery||{});
    return true;
  });
  return (
    <div style={{margin:"14px 14px 0"}}>
      <SL title="Classes"/>
      <div style={{display:"flex",flexWrap:"wrap",justifyContent:"center",gap:"14px 10px"}}>
        {visible.map(c=>{
          const st=classBadgeState(c.id, classState);
          const label = !st.chosen ? "—" : st.complete ? `MASTERY ${st.level}` : `${st.done}/${st.total}`;
          return (
            <button key={c.id} onClick={()=>st.chosen&&onOpenPath(c.id)} disabled={!st.chosen}
              style={{background:"none",border:"none",padding:0,cursor:st.chosen?"pointer":"default",width:"64px",display:"flex",flexDirection:"column",alignItems:"center",gap:"5px",opacity:st.chosen?1:0.55}}>
              <div style={{position:"relative"}}>
                <PathSigil cls={c} faint={!st.chosen}/>
                {(()=>{ const cap=(QUEST_CHAINS[c.id]||[]).find(q=>q.isCapstone); return cap&&classState?.ascents?.[cap.id] ? <svg width="12" height="10" viewBox="0 0 14 12" style={{position:"absolute",right:"-3px",top:"-3px"}}><polygon points="7,1 13,11 1,11" fill={C.gold} stroke={C.goldB} strokeWidth="1"/></svg> : null; })()}
              </div>
              <span style={{...body("11px",st.chosen?C.cream:C.dim)}}>{c.name}</span>
              <span style={{...dsp("7px",st.chosen?c.accent:C.dim,400,"0.12em"),marginTop:"-3px"}}>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ─── CULTIVATE — the class map, home screen and practice selector ─────────
   The app opens here. The Center (Align, Relax, Breath, Attention through
   Sit, Stand, Walk) sits in the middle; foundation paths orbit it, and each
   path unlocked by others sits one orbit out at the mean angle of its
   parents. Tapping a node selects what you will practice; the Cultivate
   button in the nav then starts that session (a chosen path opens in its
   own mode: Train, Restore, Sit...).
   Reveal-when-open: foundations appear once the class gate opens, advanced
   paths once their gate opens (or they are chosen), and planned paths with
   no chain yet ("coming") once every parent path is complete.
   Adapted from Dominique's ClassMapTab: same orbit layout, icons and
   pan/zoom, drawn in the app's own themes and fed by the app's real data. */
const CM_ICONS = {
  sage: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  warrior: "M12 3l7 2.5v5.5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V5.5z M9 11.5l3 2 3-2",
  healer: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z M12 10v4 M10 12h4",
  battlemage: "M13 3L5 13.5h6L10 21l9-11.5h-6z",
  mystic: "M5 13.5S8 9 12 9 19 13.5 19 13.5 16 18 12 18 5 13.5 5 13.5z M12 11.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z M12 2.5v3.5 M5.5 5.5l2.3 2.6 M18.5 5.5l-2.3 2.6 M2 11.5l3 1 M22 11.5l-3 1 M7 21l1.3-2 M17 21l-1.3-2",
  sword: "M12 2.5l2 2.5v9.5h-4V5z M8 14.5h8 M12 14.5V21 M10 21h4",
  martial: "M12 3.2a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8z M12 7.5V13 M12 9h7.3 M21.7 9a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0z M12 9.5l-3.5 1.5v2.2 M12 13l-5 2.5V21 M12 13l5 2.5V21",
  wizard: "M12 3L7.5 17h9z M4 17.5h16 M9.6 12.5h4.8",
  herbalist: "M5 19C5 10 10 5 19 5c0 9-5 14-14 14z M5 19l8-8",
};
/* Planned paths: on the map, no quest chain yet. */
const CM_COMING = [
];
const CM_ANGLE = { sage:0, healer:120, warrior:240 };
/* The Forge (My Path) opens once this Act I chapter is complete. */
const FORGE_AFTER_CHAPTER = 3;
/* Where attention rests in each trial step (from the trial texts). */
const TRIAL_FOCUS = {
  warrior:    { sitting:"belly", standing:"root", walking:"solar plexus" },
  healer:     { sitting:"heart", standing:"throat", walking:"solar plexus" },
  sage:       { sitting:"tip of the nose", standing:"crown", walking:"throat" },
  mystic:     { sitting:"crown", standing:"chest", walking:"belly" },
  battlemage: { standing:"chest", sitting:"head", walking:"belly" },
  martial:    { standing:"crown, then the ground" },
  herbalist:  { standing:"ground", sitting:"belly", walking:"chest" },
  wizard:     { standing:"belly", sitting:"crown", walking:"brow" },
  sword:      { sitting:"belly, heart and head", standing:"belly, heart and head" },
};
const CM_ORBITS = [0, 180, 320, 460, 600];
/* The session mode a chosen path opens in when you press Cultivate. */
const CLASS_MODE = { warrior:"train", martial:"train", healer:"restore", sage:"sitting", mystic:"sitting", battlemage:"standing", herbalist:"restore", wizard:"sitting", sword:"standing" };
const MODE_LABEL = { train:"Train", restore:"Restore", sitting:"Sit", standing:"Stand", walking:"Walk" };

function cmNodes(){
  const all=[
    ...CLASSES.map(c=>({ id:c.id, name:c.name, accent:AC(c.accent), blurb:c.blurb, parents:ADVANCED_CLASS_REQS[c.id]||null, real:true })),
    ...CM_COMING.map(c=>({ ...c, real:false })),
  ];
  const by=Object.fromEntries(all.map(n=>[n.id,n]));
  const rad=d=>d*Math.PI/180;
  const place=n=>{
    if(n.pos) return n.pos;
    let tier=1, ang=CM_ANGLE[n.id]??0;
    if(n.parents){
      const ps=n.parents.filter(p=>by[p]).map(p=>place(by[p]));
      tier=1+Math.max(...ps.map(p=>p.tier));
      const sx=ps.reduce((t,p)=>t+Math.sin(rad(p.ang)),0), sy=ps.reduce((t,p)=>t+Math.cos(rad(p.ang)),0);
      ang=((Math.atan2(sx,sy)*180/Math.PI)+360)%360;
    }
    const r=CM_ORBITS[tier]??(CM_ORBITS[CM_ORBITS.length-1]+150*(tier-CM_ORBITS.length+1));
    n.pos={tier, ang, r, x:r*Math.sin(rad(ang)), y:-r*Math.cos(rad(ang))};
    return n.pos;
  };
  all.forEach(place);
  return all;
}
/* Plain-words unlock condition for a locked path. */
function cmUnlockText(n, classState, gateOpen){
  const qp=classState?.questProgress||{};
  if(!n.real) return "Coming. Its practices are still being written.";
  if(!n.parents) return gateOpen ? "" : "Unlocks when you complete The Crucible.";
  const unmet=Object.entries(advancedReqs(n.id)).filter(([c,l])=>classMasteryLevel(c, qp, classState?.mastery||{})<l);
  if(!unmet.length) return "";
  const join = a => a.length>1 ? a.slice(0,-1).join(", ")+" and "+a[a.length-1] : a[0];
  const levels=[...new Set(unmet.map(([,l])=>l))];
  const name = c => CLASS_BY_ID[c]?.name||c;
  if(levels.length===1 && levels[0]===1) return `Unlocks when you complete the ${join(unmet.map(([c])=>name(c)))} quests.`;
  if(levels.length===1) return `Unlocks at ${join(unmet.map(([c])=>name(c)))} Mastery ${levels[0]}.`;
  return `Unlocks at ${join(unmet.map(([c,l])=>`${name(c)} Mastery ${l}`))}.`;
}
const CM_LOCK_D = "M7 11V8a5 5 0 0 1 10 0v3 M5 11h14v10H5z";
/* Does the player "have" a class, for the purpose of revealing what grows from it?
   Today that means its path is complete. Kept apart from the unlock gate
   (advancedGateMet) so the gate can later become e.g. "Warrior level 10" while
   this stays "you hold the class". */
const classHeld = (cid, classState) => chainComplete(cid, classState?.questProgress||{});
/* How a node appears on the class map:
   hidden  — nothing yet (foundations before the Crucible; paths with no prerequisite held)
   mystery — some, but not all, prerequisites held: a "?" with no name
   named   — shown with its name (greyed while locked) */
function cmNodeState(n, classState, gateOpen){
  if((classState?.chosenClasses||[]).includes(n.id)) return "named";
  if(!n.parents) return gateOpen ? "named" : "hidden";
  const held = n.parents.filter(p=>classHeld(p, classState)).length;
  if(held===0) return "hidden";
  return held<n.parents.length ? "mystery" : "named";
}
function cmVisible(n, classState, gateOpen){
  const qp=classState?.questProgress||{};
  if((classState?.chosenClasses||[]).includes(n.id)) return true;
  if(!n.parents) return !!gateOpen;
  if(n.real) return advancedGateMet(n.id, qp, classState?.mastery||{});
  return n.parents.every(p=>chainComplete(p, qp));
}

/* XP and activity breakdown for a Fundamental, from history.
   A session's XP is shared out between the activities it used (time XP split
   evenly, rep/km bonus to the activity that earned it); a Fundamental gets the
   shares of its own activities. Tend entries earn their logged XP (as when
   saved); an Inquire entry earns its 3. Approximate by design: sessions never
   recorded XP per activity. */
const TEND_XP_MULT = { "Deep Listening": 1.5, "Service": 1 };
function fundamentalDetail(f, sessions=[], jEnt=[], activities=[]){
  const own=f.activity===false ? [] : [f.name];
  /* a category lists its exercises, then what the player added under it */
  const added=f.category ? (activities||[]).filter(a=>a.category===f.id && !(f.sources||[]).includes(a.name)).map(a=>a.name) : [];
  const names=[...new Set([...own, ...(f.sources||[]), ...added, ...(f.legacy||[])])];
  const per=Object.fromEntries(names.map(n=>[n,{name:n, own:n===f.name&&f.activity!==false, legacy:(f.legacy||[]).includes(n), userAdded:added.includes(n), days:new Set(), total:0, unit:null}]));
  const rowFor=a=>per[a.name] || (f.category && a.category===f.id ? (per[a.name]={name:a.name, userAdded:true, days:new Set(), total:0, unit:null}) : null);
  let xp=0;
  (sessions||[]).forEach(s=>{
    const acts=s.activities||[];
    const reflectHit = !!(f.reflectSit && s.typeId==="sitting" && s.reflection && String(s.reflection).trim());
    const mine=acts.filter(a=>rowFor(a));
    if(!mine.length && !reflectHit) return;
    const bonusOf=a=> (a.unit && a.unit!=="minutes") ? (Number(s.loggedCounts?.[a.id])||0)*COUNT_BONUS_PER_UNIT : 0;
    const totalBonus=acts.reduce((t,a)=>t+bonusOf(a),0);
    const members=Math.max(1, acts.length + (f.reflectSit?1:0));
    const timeShare=Math.max(0,(s.xp||0)-totalBonus)/members;
    xp += timeShare*(mine.length + (reflectHit?1:0)) + mine.reduce((t,a)=>t+bonusOf(a),0);
    mine.forEach(a=>{
      const r=rowFor(a); if(s.date) r.days.add(s.date);
      if(!a.unit || a.unit==="minutes"){ r.total+=(s.elapsed||0)/60; r.unit=r.unit||"min"; }
      else { r.total+=Number(s.loggedCounts?.[a.id])||0; r.unit=a.unit; }
    });
  });
  const journalRows=[];
  (f.journal||[]).forEach(j=>{
    const label = j.tag==="tend" ? `Restore · ${j.tendKind}` : j.tag==="release" ? (j.releaseKind?`${j.releaseKind} entries`:"Release entries") : j.tag==="inquire" ? "Inquiries" : j.tag;
    const row={name:label, journal:true, days:new Set(), total:0, unit:j.tag==="tend"?"min":"entries"};
    (jEnt||[]).forEach(e=>{
      if(!(e.tag===j.tag && (!j.tendKind||e.tendKind===j.tendKind) && (!j.releaseKind||e.releaseKind===j.releaseKind))) return;
      if(e.date) row.days.add(e.date);
      if(j.tag==="tend"){ const m=Number(e.tendMinutes)||0; row.total+=m; xp+=Math.round(m*6*(TEND_XP_MULT[e.tendKind]??1)); }
      else { row.total+=1; if(j.tag==="inquire") xp+=3; }
    });
    journalRows.push(row);
  });
  if(f.reflectSit){
    const row={name:"Sits with a reflection", journal:true, days:new Set(), total:0, unit:"sits"};
    (sessions||[]).forEach(s=>{ if(s.typeId==="sitting" && s.reflection && String(s.reflection).trim()){ row.total+=1; if(s.date) row.days.add(s.date); } });
    journalRows.push(row);
  }
  const rows=[...Object.values(per).filter(r=>!r.legacy || r.days.size), ...journalRows].map(r=>({...r, days:r.days.size}));
  return { xp:Math.round(xp), rows };
}
const fmtTotal = r => !r.total ? "—" : r.unit==="min" ? `${Math.round(r.total)} min` : `${Math.round(r.total*10)/10} ${r.unit||""}`.trim();


/* ── My Path — the player's own map. Center: the name their values point to.
   First orbit: the values. Outer orbit: practices, each hanging from the
   value it serves. Laid out fresh from the story every render. */
const MP_R1 = 170, MP_R2 = 310, MP_R2B = 400;
function myPathNodes(story){
  if(!story || !story.values?.length) return [];
  const vals=story.values, nV=vals.length, out=[];
  const rad=d=>d*Math.PI/180;
  vals.forEach((v,i)=>{
    const ang=i*360/nV;
    out.push({ id:`v:${v}`, kind:"value", name:v, value:v, ang, pos:{x:MP_R1*Math.sin(rad(ang)), y:-MP_R1*Math.cos(rad(ang)), r:MP_R1} });
    const ps=story.practices.filter(p=>p.value===v), n=ps.length;
    const step=Math.min(26, n>1 ? (360/nV)*0.8/(n-1) : 26);
    ps.forEach((p,j)=>{
      const a=ang+(j-(n-1)/2)*step, r=n>3 && j%2 ? MP_R2B : MP_R2;
      out.push({ id:`p:${p.id}`, kind:"practice", hidden:true, name:p.name, practice:p, value:v, parents:[`v:${v}`], pos:{...out.find(o=>o.id===`v:${v}`).pos} });
    });
  });
  return out;
}
const practiceAccent = p => p?.stat ? AC(STAT_COLORS[p.stat]) : C.sageB;
const statLabel = k => STATS.find(s=>s.k===k)?.l || "";
const modeLabel = id => PRACTICE_MODES.find(m=>m.id===id)?.label || "Sit";

/* Add or edit one practice. A practice serves a value; a capacity is optional. */
function PracticeForm({ initial=null, values=[], value, modes=["sitting","standing","walking"], onSave, onCancel, onRemove=null }){
  const [name,setName]=useState(initial?.name||"");
  const [val,setVal]=useState(initial?.value||value||values[0]);
  const [mode,setMode]=useState(initial?.mode||"sitting");
  const [track,setTrack]=useState(initial && initial.unit && initial.unit!=="minutes" ? "count" : "time");
  const [unit,setUnit]=useState(initial && initial.unit && initial.unit!=="minutes" ? initial.unit : "");
  const [stat,setStat]=useState(initial?.stat||null);
  const [confirmRm,setConfirmRm]=useState(false);
  const ok=!!name.trim();
  const lab={...dsp("8px",C.muted,400,"0.2em"),margin:"14px 0 7px"};
  const pill=on=>({padding:"6px 11px",borderRadius:"14px",cursor:"pointer",border:`0.5px solid ${on?C.sageB:C.bord}`,background:on?`rgba(${C.sageRGB},0.14)`:"transparent",...body("13px",on?C.cream:C.muted)});
  const save=()=>{ if(!ok) return; onSave({ ...(initial||{}), id:initial?.id||`${Date.now().toString(36)}${Math.random().toString(36).slice(2,5)}`,
    name:name.trim().slice(0,40), value:val, mode, unit: track==="time" ? "minutes" : (unit.trim().toLowerCase().slice(0,12)||"times"), stat:stat||null,
    createdAt: initial?.createdAt || new Date().toISOString() }); };
  const modeOpts=PRACTICE_MODES.filter(m=>modes.includes(m.id) || m.id===initial?.mode);
  return (
    <div style={{padding:"4px 0 8px"}}>
      <input autoFocus value={name} onChange={e=>setName(e.target.value)} placeholder="Practice name" maxLength={40}
        style={{width:"100%",boxSizing:"border-box",background:"transparent",border:"none",borderBottom:`1px solid ${ok?C.sageB:C.bord}`,color:C.cream,...body("17px",C.cream),padding:"8px 2px",outline:"none"}}/>
      {values.length>1 && <>
        <div style={lab}>SERVES</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:"6px"}}>{values.map(v=><button key={v} onClick={()=>setVal(v)} style={pill(val===v)}>{v}</button>)}</div>
      </>}
      <div style={lab}>PRACTICED AS</div>
      <div style={{display:"flex",flexWrap:"wrap",gap:"6px"}}>{modeOpts.map(m=><button key={m.id} onClick={()=>setMode(m.id)} style={pill(mode===m.id)}>{m.label}</button>)}</div>
      <div style={lab}>TRACK</div>
      <div style={{display:"flex",flexWrap:"wrap",gap:"6px",alignItems:"center"}}>
        <button onClick={()=>setTrack("time")} style={pill(track==="time")}>Time</button>
        <button onClick={()=>setTrack("count")} style={pill(track==="count")}>Count</button>
        {track==="count" && <input value={unit} onChange={e=>setUnit(e.target.value)} placeholder="reps, km, pages…" maxLength={12}
          style={{flex:1,minWidth:"90px",background:"transparent",border:"none",borderBottom:`0.5px solid ${C.bord}`,color:C.cream,...body("14px",C.cream),padding:"5px 2px",outline:"none"}}/>}
      </div>
      <div style={lab}>CAPACITY <span style={{color:C.dim,letterSpacing:"0.08em"}}>· OPTIONAL</span></div>
      <div style={{display:"flex",flexWrap:"wrap",gap:"6px"}}>
        <button onClick={()=>setStat(null)} style={pill(!stat)}>None</button>
        {STATS.map(s=>{ const on=stat===s.k, sc=AC(STAT_COLORS[s.k]); return (
          <button key={s.k} onClick={()=>setStat(s.k)} style={{...pill(on),border:`0.5px solid ${on?sc:C.bord}`,background:on?sc+"22":"transparent",color:on?C.cream:C.muted}}>{s.l}</button>); })}
      </div>
      <div style={{display:"flex",gap:"8px",marginTop:"18px"}}>
        <button onClick={onCancel} style={{padding:"10px 16px",background:"transparent",border:`0.5px solid ${C.bord}`,borderRadius:"6px",cursor:"pointer",...dsp("9px",C.muted,400,"0.16em")}}>CANCEL</button>
        <button onClick={save} disabled={!ok} style={{flex:1,padding:"10px",background:ok?`rgba(${C.sageRGB},0.12)`:"transparent",border:`0.5px solid ${ok?C.sageB:C.bord}`,borderRadius:"6px",cursor:ok?"pointer":"default",...dsp("9px",ok?C.sageB:C.dim,400,"0.18em")}}>{initial?"SAVE":"ADD PRACTICE"}</button>
      </div>
      {onRemove && (
        <button onClick={()=>{ if(confirmRm) onRemove(); else setConfirmRm(true); }} style={{marginTop:"14px",background:"none",border:"none",cursor:"pointer",...body("13px",confirmRm?"#c07060":C.dim)}}>
          {confirmRm ? "Tap again to remove. Its history stays in your logs." : "Remove practice"}
        </button>
      )}
    </div>
  );
}

/* Sheet body for My Path — what the selected node holds. */
function MyPathSheetBody({ story, node, sessions=[], modes, onPick=()=>{}, onStoryChange=()=>{}, onOpenForge=()=>{}, forgeLabel="THE FORGE ›" }){
  const [form,setForm]=useState(null); // null | "add" | "edit"
  useEffect(()=>{ setForm(null); },[node?.id]);
  const setPractices=fn=>onStoryChange(s=>({...s, practices:fn(s.practices||[])}));
  const rowBtn={width:"100%",display:"flex",alignItems:"baseline",gap:"8px",padding:"11px 0",background:"none",border:"none",borderBottom:`0.5px solid ${C.bord}`,cursor:"pointer",textAlign:"left"};
  if(!node){
    return (
      <div>
        <div style={{...dsp("8px",C.muted,400,"0.2em"),margin:"6px 0 2px"}}>VALUES</div>
        {story.values.map(v=>{ const ps=story.practices.filter(p=>p.value===v); return (
          <div key={v} style={{borderBottom:`0.5px solid ${C.bord}`,paddingBottom:ps.length?"6px":0}}>
            <button onClick={()=>onPick(`v:${v}`)} style={{...rowBtn,borderBottom:"none"}}>
              <span style={{...body("15px",C.cream),flex:1}}>{v}</span>
              {!ps.length && <span style={{...body("12px",C.dim)}}>no practices yet</span>}
              <span style={{...body("12px",C.dim)}}>›</span>
            </button>
            {ps.map(p=>(
              <button key={p.id} onClick={()=>onPick(`p:${p.id}`)} style={{width:"100%",display:"flex",alignItems:"center",gap:"8px",padding:"5px 0 5px 12px",background:"none",border:"none",cursor:"pointer",textAlign:"left"}}>
                <span style={{width:"6px",height:"6px",borderRadius:"50%",background:practiceAccent(p),flexShrink:0}}/>
                <span style={{...body("13.5px",C.muted),flex:1}}>{p.name}</span>
                <span style={{...body("11.5px",C.dim)}}>{practiceHistory(p, sessions).days}d</span>
              </button>
            ))}
          </div>); })}
        <button onClick={onOpenForge} style={{marginTop:"16px",padding:"8px 16px",background:"transparent",border:`0.5px solid ${C.bord}`,borderRadius:"6px",cursor:"pointer",...dsp("8.5px",C.muted,400,"0.16em")}}>{forgeLabel}</button>
      </div>
    );
  }
  if(node.kind==="value"){
    const ps=story.practices.filter(p=>p.value===node.value);
    if(form==="add") return <PracticeForm values={story.values} value={node.value} modes={modes} onCancel={()=>setForm(null)}
      onSave={p=>{ setPractices(list=>[...list,p]); setForm(null); onPick(`p:${p.id}`); }}/>;
    return (
      <div>
        {ps.length>0 && <div style={{...dsp("8px",C.muted,400,"0.2em"),margin:"6px 0 2px"}}>PRACTICES</div>}
        {ps.map(p=>{ const h=practiceHistory(p, sessions); return (
          <button key={p.id} onClick={()=>onPick(`p:${p.id}`)} style={rowBtn}>
            <span style={{width:"7px",height:"7px",borderRadius:"50%",background:practiceAccent(p),flexShrink:0,alignSelf:"center"}}/>
            <span style={{...body("15px",C.cream),flex:1}}>{p.name}</span>
            <span style={{...body("12px",C.muted)}}>{h.days} {h.days===1?"day":"days"}</span>
            <span style={{...body("12px",C.dim)}}>›</span>
          </button>); })}
        <button onClick={()=>setForm("add")} style={{marginTop:"14px",padding:"9px 18px",background:"transparent",border:`0.5px solid ${C.sageB}`,borderRadius:"6px",cursor:"pointer",...dsp("9px",C.sageB,400,"0.16em")}}>+ ADD PRACTICE</button>
      </div>
    );
  }
  const p=node.practice, h=practiceHistory(p, sessions);
  if(form==="edit") return <PracticeForm initial={p} values={story.values} modes={modes} onCancel={()=>setForm(null)}
    onSave={np=>{ setPractices(list=>list.map(x=>x.id===np.id?np:x)); setForm(null); }}
    onRemove={()=>{ setPractices(list=>list.filter(x=>x.id!==p.id)); onPick(`v:${p.value}`); }}/>;
  const cell=(k,v)=>(
    <div style={{flex:1,minWidth:0,padding:"10px 0",borderRight:`0.5px solid ${C.bord}`,textAlign:"center"}}>
      <div style={{...body("17px",C.cream)}}>{v}</div>
      <div style={{...dsp("7.5px",C.muted,400,"0.18em"),marginTop:"3px"}}>{k}</div>
    </div>);
  return (
    <div>
      <button onClick={()=>onPick(`v:${p.value}`)} style={{background:"none",border:"none",cursor:"pointer",padding:"2px 0 6px",...body("13px",C.muted)}}>‹ {p.value}</button>
      <div style={{display:"flex",border:`0.5px solid ${C.bord}`,borderRadius:"8px",margin:"2px 0 14px",overflow:"hidden"}}>
        {cell("DAYS", h.days)}{cell("SESSIONS", h.sessions)}{cell("TOTAL", h.total?fmtAmt(h.total,h.unit):"—")}
        <div style={{flex:1,minWidth:0,padding:"10px 0",textAlign:"center"}}>
          <div style={{...body("17px",C.cream)}}>{h.best?fmtAmt(h.best,h.unit):"—"}</div>
          <div style={{...dsp("7.5px",C.muted,400,"0.18em"),marginTop:"3px"}}>BEST</div>
        </div>
      </div>
      <div style={{...dsp("8px",C.muted,400,"0.2em"),margin:"0 0 2px"}}>HISTORY</div>
      {h.rows.length===0 && <div style={{...body("13px",C.dim),fontStyle:"italic",padding:"8px 0"}}>Nothing yet. Press Cultivate to begin.</div>}
      {h.rows.slice(0,30).map((r,i)=>(
        <div key={i} style={{display:"flex",gap:"8px",padding:"7px 0",borderBottom:`0.5px solid ${C.bord}`}}>
          <span style={{...body("13.5px",C.cream),flex:1}}>{r.date ? new Date(r.date+"T12:00:00").toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}) : "—"}</span>
          <span style={{...body("12px",C.dim)}}>{r.type}</span>
          <span style={{...body("13px",C.muted),minWidth:"64px",textAlign:"right"}}>{r.amt?fmtAmt(r.amt,h.unit):"—"}</span>
        </div>
      ))}
      <button onClick={()=>setForm("edit")} style={{marginTop:"16px",padding:"8px 16px",background:"transparent",border:`0.5px solid ${C.bord}`,borderRadius:"6px",cursor:"pointer",...dsp("8.5px",C.muted,400,"0.16em")}}>EDIT PRACTICE</button>
    </div>
  );
}

/* A path's Foundation Trial, inside the class sheet. */
function TrialSteps({ cls, classState, devMode=false, onDevSkipTrial=()=>{} }){
  const [vow,setVow]=useState(false);
  const prog=classState?.trialProgress?.[cls.id]||{};
  const next=nextTrialStep(classState, cls.id);
  const trialQuest=(QUEST_CHAINS[cls.id]||[]).find(q=>q.isTrial);
  return (
    <div>
      <div style={{...dsp("8px",C.muted,400,"0.2em"),margin:"6px 0 6px"}}>THE TRIAL</div>
      {cls.trial.map(step=>{ const done=!!prog[step.type], isNext=next?.type===step.type; return (
        <div key={step.type} style={{display:"flex",alignItems:"center",gap:"12px",padding:"8px 0",borderBottom:`0.5px solid ${C.bord}`}}>
          <div style={{width:"24px",height:"24px",borderRadius:"50%",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",
            border:`1px solid ${done?C.sageB:isNext?AC(cls.accent):C.dim}`,background:done?`rgba(${C.sageRGB},0.12)`:"transparent"}}>
            {done && <span style={{color:C.sageB,fontSize:"12px"}}>✓</span>}
          </div>
          <span style={{...body("15px",done?C.muted:C.cream),flex:1}}>{step.label} · {step.minutes||3} min</span>
          {isNext && <span style={{...dsp("8px",AC(cls.accent),400,"0.16em")}}>NEXT</span>}
        </div>); })}
      {trialQuest && (
        <button onClick={()=>setVow(v=>!v)} style={{marginTop:"10px",background:"none",border:"none",cursor:"pointer",padding:"4px 0",...body("13px",C.muted)}}>{vow?"Hide the vow":"Read the vow ›"}</button>
      )}
      {vow && (trialQuest.myth||"").split("\n\n").map((p,i)=>(
        <div key={i} style={{...body("14px",C.txt),lineHeight:1.7,margin:"8px 0",whiteSpace:"pre-line"}}>{p}</div>
      ))}
      {devMode && <button onClick={()=>onDevSkipTrial(cls.id)} style={{display:"block",marginTop:"10px",padding:"6px 10px",background:"none",border:"0.5px dashed rgba(180,100,100,0.5)",color:"rgba(180,100,100,0.85)",fontFamily:"monospace",fontSize:"9px",cursor:"pointer",borderRadius:"5px"}}>DEV · SKIP TRIAL</button>}
    </div>
  );
}

/* Add an exercise under a category Fundamental (e.g. Chin-ups under Arms). */
function CategoryAddForm({ f, taken=[], onAdd, onCancel }){
  const [name,setName]=useState("");
  const [unit,setUnit]=useState(f.unit==="minutes"?"minutes":(f.unit||"reps"));
  const clean=name.trim().replace(/\s+/g," ").slice(0,32);
  const dup=taken.some(n=>n.toLowerCase()===clean.toLowerCase());
  const ok=!!clean && !dup;
  const pill=on=>({padding:"5px 11px",borderRadius:"14px",cursor:"pointer",border:`0.5px solid ${on?C.sageB:C.bord}`,background:on?`rgba(${C.sageRGB},0.14)`:"transparent",...body("12.5px",on?C.cream:C.muted)});
  return (
    <div style={{padding:"6px 0 4px"}}>
      <input autoFocus value={name} onChange={e=>setName(e.target.value)} placeholder={`Add to ${f.name}…`} maxLength={32}
        onKeyDown={e=>{ if(e.key==="Enter"&&ok) onAdd({name:clean, unit}); }}
        style={{width:"100%",boxSizing:"border-box",background:"transparent",border:"none",borderBottom:`1px solid ${ok?C.sageB:C.bord}`,color:C.cream,...body("15px",C.cream),padding:"6px 2px",outline:"none"}}/>
      {dup && <div style={{...body("11.5px",C.dim),marginTop:"4px"}}>You already have that one.</div>}
      <div style={{display:"flex",gap:"6px",flexWrap:"wrap",marginTop:"9px",alignItems:"center"}}>
        {[["reps","Reps"],["minutes","Minutes"],["km","Km"]].map(([u,l])=><button key={u} onClick={()=>setUnit(u)} style={pill(unit===u)}>{l}</button>)}
        <span style={{flex:1}}/>
        <button onClick={onCancel} style={{background:"none",border:"none",cursor:"pointer",...body("12.5px",C.dim)}}>Cancel</button>
        <button onClick={()=>ok&&onAdd({name:clean, unit})} disabled={!ok} style={{padding:"6px 14px",borderRadius:"6px",cursor:ok?"pointer":"default",background:ok?`rgba(${C.sageRGB},0.12)`:"transparent",border:`0.5px solid ${ok?C.sageB:C.bord}`,...dsp("8.5px",ok?C.sageB:C.dim,400,"0.16em")}}>ADD</button>
      </div>
    </div>
  );
}

/* The centre of the class map: Presence. Its dailies, the three base
   practices (Sit, Stand, Walk) broken down like a class's Fundamentals, and
   the four it all rests on, each opening its Library page. */
const PRESENCE_FOUR = [
  { name:"Align",     lib:"alignment", line:"The vertical axis: crown to ground." },
  { name:"Relax",     lib:"release",   line:"Soften everything that isn't holding you up." },
  { name:"Breath",    lib:"breath",    line:"Let it move on its own." },
  { name:"Attention", lib:null,        line:"Rest it where the practice asks." },
];
function presenceBreakdown(sessions){
  const out={};
  ["sitting","standing","walking"].forEach(t=>{
    const ss=(sessions||[]).filter(s=>s.typeId===t);
    const days=new Set(ss.map(sessionDay));
    out[t]={ days:days.size, xp:ss.reduce((a,s)=>a+(s.xp||0),0),
      mins:Math.round(ss.reduce((a,s)=>a+(s.elapsed||0),0)/60),
      longest:Math.round(Math.max(0,...ss.map(s=>s.elapsed||0))/60),
      last:ss.length ? [...days].sort().pop() : null };
  });
  return out;
}
function PresenceSheetBody({ onAddCategoryItem=()=>{}, classState, onClassState, sessions=[], activities=[], storyValues=[], forged=false, gateOpen=false,
  onQuickLog, onUndoLog, onStartDaily, onGoDaily=()=>{}, onGoQuests=()=>{}, onOpenLib=()=>{} }){
  const [openRow,setOpenRow]=useState(null);
  const br=useMemo(()=>presenceBreakdown(sessions),[sessions]);
  const hasPresenceDaily=(classState?.dailies||[]).some(d=>tiedTo(d,"presence"));
  const fmtH = m => m>=60 ? `${Math.floor(m/60)} h ${m%60} min` : `${m} min`;
  const fmtDay = d => { try{ return new Date(d+"T00:00:00").toLocaleDateString(undefined,{month:"short",day:"numeric"}); }catch(e){ return d; } };
  const head = t => <div style={{...dsp("8px",C.muted,400,"0.2em"),margin:"10px 0 4px"}}>{t}</div>;
  return (
    <div>
      {(gateOpen || hasPresenceDaily) && (<>
        {head("DAILY")}
        <DailyList classState={classState} setClassState={onClassState} sessions={sessions} activities={activities} onAddCategoryItem={onAddCategoryItem}
          values={storyValues} forged={forged} scope="presence" showHeader={false}
          onQuickLog={onQuickLog} onUndoLog={onUndoLog} onStart={onStartDaily}/>
        <button onClick={()=>onGoDaily("presence")} style={{margin:"6px 0 6px",background:"none",border:"none",cursor:"pointer",padding:"4px 0",...body("13px",C.sageB)}}>All dailies ›</button>
      </>)}
      {head("PRACTICE")}
      {[["sitting","Sit"],["standing","Stand"],["walking","Walk"]].map(([t,l])=>{
        const b=br[t], open=openRow===t;
        return (
          <div key={t} style={{borderBottom:`0.5px solid ${C.bord}`}}>
            <button onClick={()=>setOpenRow(o=>o===t?null:t)} aria-expanded={open}
              style={{width:"100%",display:"flex",alignItems:"baseline",gap:"8px",padding:"7px 0",background:"none",border:"none",cursor:"pointer",textAlign:"left"}}>
              <span style={{...body("14px",C.cream),flex:1}}>{l}</span>
              <span style={{...body("12px",C.muted)}}>{b.days} {b.days===1?"day":"days"}</span>
              <span style={{...dsp("9px",C.gold,400,"0.08em"),minWidth:"58px",textAlign:"right"}}>{b.xp} XP</span>
            </button>
            {open && (
              <div style={{...body("12px",C.dim),padding:"0 0 9px",lineHeight:1.6}}>
                {b.days ? <>{fmtH(b.mins)} in all · longest {fmtH(b.longest)} · last {fmtDay(b.last)}</> : "Not practiced yet."}
              </div>
            )}
          </div>
        );
      })}
      {head("THE FOUR")}
      {PRESENCE_FOUR.map(x=>(
        <button key={x.name} onClick={()=>x.lib && onOpenLib(x.lib)} disabled={!x.lib}
          style={{width:"100%",display:"flex",alignItems:"baseline",gap:"10px",padding:"8px 0",background:"none",border:"none",borderBottom:`0.5px solid ${C.bord}`,cursor:x.lib?"pointer":"default",textAlign:"left"}}>
          <span style={{...body("15px",C.cream),minWidth:"78px"}}>{x.name}</span>
          <span style={{...body("12px",C.dim),fontStyle:"italic",flex:1}}>{x.line}</span>
          {x.lib && <span style={{...body("12px",C.dim)}}>›</span>}
        </button>
      ))}
      <button onClick={()=>onGoQuests("presence")} style={{marginTop:"14px",padding:"8px 16px",background:"transparent",border:`0.5px solid ${C.gold}`,borderRadius:"6px",cursor:"pointer",...dsp("8.5px",C.gold,400,"0.16em")}}>THE CRUCIBLE ›</button>
    </div>
  );
}

function CultivateTab({ classState, sessions=[], jEnt=[], gateOpen=false, sel:pathSel="center", onSelect:onPathSelect=()=>{}, onOpenPath=()=>{}, onChoosePath=()=>{},
  activities=[], onAddCategoryItem=()=>{}, onRemoveActivity=()=>{},
  onOpenClassQuest=()=>{}, onOpenLib=()=>{}, onAcknowledgeTrial=()=>{}, devMode=false, onDevSkipTrial=()=>{},
  story=null, mode="paths", onMode=()=>{}, mySel="center", onMySel=()=>{}, onStoryChange=()=>{}, practiceModes=["sitting","standing","walking"], onOpenForge=()=>{}, presenceLevel=1, onDevSetMastery=()=>{}, onDevSetPresence=()=>{}, onGoQuests=()=>{}, onGoDaily=()=>{}, onToggleVow=()=>{}, forgedStory=null, customTpl=null, onPickTemplate=()=>{}, onClassState=()=>{}, next=null, onQuickLog=()=>null, onUndoLog=()=>{}, onStartDaily=()=>{} }){
  const storyValues = (story?.values||[]).map(v=>typeof v==="string"?v:(v?.name||v?.label||"")).filter(Boolean);
  const customMine = customTpl?.kind==="mine";
  const hasStory=!!(story && story.name && (story.values?.length || customMine));
  const mine = mode==="mine" && hasStory;
  const pathNodes=useMemo(cmNodes,[]);
  const myNodes=useMemo(()=>myPathNodes(story),[story]);
  const nodes = mine ? myNodes : pathNodes;
  const sel = mine ? (mySel==="center"||myNodes.some(n=>n.id===mySel) ? mySel : "center") : pathSel;
  const onSelect = mine ? onMySel : onPathSelect;
  const [tplOpen,setTplOpen]=useState(false);
  const [mapMenu,setMapMenu]=useState(false);   // the map switcher dropdown
  const [tplEdit,setTplEdit]=useState(null);     // id of the custom template being edited
  const [tplNewVal,setTplNewVal]=useState("");
  const tplNodes = customTpl?.kind==="classes" ? (customTpl.nodes||[]) : null;
  const shownPaths = useMemo(()=> tplNodes ? pathNodes.filter(n=>tplNodes.includes(n.id)) : pathNodes, [pathNodes, customTpl]);
  const cmState = useMemo(()=>Object.fromEntries(pathNodes.map(n=>[n.id, cmNodeState(n, classState, gateOpen)])),
    [pathNodes, classState?.questProgress, classState?.chosenClasses, gateOpen]);
  const visible = mine ? myNodes : shownPaths.filter(n=>cmState[n.id]!=="hidden");   // hidden nodes stay off the map until earned
  const openIds = new Set(mine ? [] : pathNodes.filter(n=>n.real && cmVisible(n, classState, gateOpen)).map(n=>n.id));
  const visIds=new Set(visible.map(n=>n.id));
  const wrapRef=useRef(null);
  const [box,setBox]=useState({w:390,h:560});
  useEffect(()=>{
    const el=wrapRef.current; if(!el) return;
    const m=()=>{ if(el.clientWidth&&el.clientHeight) setBox({w:el.clientWidth,h:el.clientHeight}); };
    m();
    if(typeof ResizeObserver==="undefined") return;
    const ro=new ResizeObserver(m); ro.observe(el); return ()=>ro.disconnect();
  },[]);
  const vw=box.w, VH=box.h;

  /* ── Info sheet: a peek at the bottom; tap to open to 75%, drag down to close. ── */
  const PEEK=132, OPEN=Math.round(VH*0.75), SHEET_TUCK=54;
  const [sheetOpen,setSheetOpen]=useState(false);
  const [dragH,setDragH]=useState(null);           // live height while dragging
  const sheetH = dragH ?? (sheetOpen ? OPEN : PEEK);
  const drag=useRef(null);
  const onSheetDown=e=>{ drag.current={y:e.clientY, h:sheetH, moved:false}; try{ e.currentTarget.setPointerCapture(e.pointerId); }catch(_){} };
  const onSheetMove=e=>{ const d=drag.current; if(!d) return; const dy=e.clientY-d.y; if(Math.abs(dy)>5) d.moved=true; if(d.moved) setDragH(Math.max(PEEK-30, Math.min(OPEN+20, d.h-dy))); };
  const onSheetUp=()=>{ const d=drag.current; drag.current=null; if(!d) return;
    if(!d.moved){ setSheetOpen(o=>!o); setDragH(null); return; }
    const h=dragH ?? d.h; setSheetOpen(h > (PEEK+OPEN)/2); setDragH(null); };

  /* ── Map view: pinch / drag only. The map centres in the space above the peek. ── */
  const mapH=VH-PEEK;
  const shown = visible.filter(n=>!n.hidden);   // practices stay off the map, in their value's panel
  const maxR=Math.max(0,...shown.map(n=>n.pos.r));
  const fitK=maxR ? Math.min(0.85, (Math.min(vw,mapH)/2-(mine?40:22))/maxR) : 0.85;
  const [view,setView]=useState(null);
  const v=view||{k:fitK, ox:0, oy:0};
  const tx=vw/2+v.ox, ty=mapH/2+v.oy, k=v.k;
  useEffect(()=>{ setView(null); },[visible.length, mine]);
  const raf=useRef(0);
  const stop=()=>{ if(raf.current){ cancelAnimationFrame(raf.current); raf.current=0; } };
  useEffect(()=>stop,[]);
  const glide=(wx,wy)=>{
    stop();
    const s0={...v}, x1=-wx*v.k, y1=-wy*v.k, t0=performance.now();
    let calm=false; try{ calm=!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches); }catch(e){}
    const D=calm?0:320;
    const step=now=>{ const t=D?Math.min(1,(now-t0)/D):1, e=1-Math.pow(1-t,3);
      setView({k:s0.k, ox:s0.ox+(x1-s0.ox)*e, oy:s0.oy+(y1-s0.oy)*e});
      raf.current=t<1?requestAnimationFrame(step):0; };
    raf.current=requestAnimationFrame(step);
  };
  const zoomAt=(px,py,f)=>{ stop(); setView(s0=>{ const s=s0||v; const nk=Math.max(0.35,Math.min(2.5,s.k*f)), r=nk/s.k;
    const cx=vw/2+s.ox, cy=mapH/2+s.oy; const ncx=px-(px-cx)*r, ncy=py-(py-cy)*r; return {k:nk, ox:ncx-vw/2, oy:ncy-mapH/2}; }); };
  const ptrs=useRef({}), lastD=useRef(0);
  const onDown=e=>{ stop(); ptrs.current[e.pointerId]={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,cap:false};
    const ids=Object.keys(ptrs.current);
    if(ids.length===2){ const a=ptrs.current[ids[0]], b=ptrs.current[ids[1]]; lastD.current=Math.hypot(a.x-b.x,a.y-b.y); a.cap=b.cap=true; try{ e.currentTarget.setPointerCapture(e.pointerId); }catch(_){} } };
  const onMove=e=>{ const p=ptrs.current[e.pointerId]; if(!p) return;
    const ids=Object.keys(ptrs.current), r=e.currentTarget.getBoundingClientRect();
    if(ids.length>=2){ p.x=e.clientX; p.y=e.clientY; const a=ptrs.current[ids[0]], b=ptrs.current[ids[1]], d=Math.hypot(a.x-b.x,a.y-b.y);
      if(lastD.current>0&&d>0) zoomAt((a.x+b.x)/2-r.left,(a.y+b.y)/2-r.top,d/lastD.current); lastD.current=d; return; }
    if(!p.cap){ if(Math.hypot(e.clientX-p.sx,e.clientY-p.sy)>6){ p.cap=true; try{ e.currentTarget.setPointerCapture(e.pointerId); }catch(_){} } else return; }
    const dx=e.clientX-p.x, dy=e.clientY-p.y; p.x=e.clientX; p.y=e.clientY;
    setView(s0=>{ const s=s0||v; return {...s, ox:s.ox+dx, oy:s.oy+dy}; }); };
  const onUp=e=>{ delete ptrs.current[e.pointerId]; lastD.current=0; };
  const onWheel=e=>{ const r=e.currentTarget.getBoundingClientRect(); zoomAt(e.clientX-r.left,e.clientY-r.top,Math.exp(-e.deltaY*0.0015)); };

  const X=x=>tx+x*k, Y=y=>ty+y*k;
  const trim=(x1,y1,x2,y2,t1,t2)=>{ const d=Math.hypot(x2-x1,y2-y1)||1, ux=(x2-x1)/d, uy=(y2-y1)/d; return `M ${x1+ux*t1} ${y1+uy*t1} L ${x2-ux*t2} ${y2-uy*t2} `; };
  let solid="", dashed="", faint="", rings="";
  const radii=new Set();
  shown.forEach(n=>{
    radii.add(Math.round(n.pos.r));
    const locked = !mine && !openIds.has(n.id);
    if(!n.parents){ const seg=trim(tx,ty,X(n.pos.x),Y(n.pos.y),mine?42:36,mine?26:28); if(locked) faint+=seg; else solid+=seg; }
    else n.parents.filter(p=>visIds.has(p)).forEach(p=>{ const pp=nodes.find(m=>m.id===p).pos; const seg=trim(X(pp.x),Y(pp.y),X(n.pos.x),Y(n.pos.y),28,mine?22:28); if(mine) solid+=seg; else if(locked) faint+=seg; else dashed+=seg; });
  });
  radii.forEach(r0=>{ const rr=r0*k; if(rr>0) rings+=`M ${tx-rr} ${ty} a ${rr} ${rr} 0 1 0 ${2*rr} 0 a ${rr} ${rr} 0 1 0 ${-2*rr} 0 `; });

  const selNode = sel!=="center" && visIds.has(sel) ? nodes.find(n=>n.id===sel) : null;
  const centerOn = !selNode;
  const selLocked = !mine && !!selNode && !openIds.has(selNode.id);
  const selMystery = !mine && !!selNode && cmState[selNode.id]==="mystery";
  const st = !mine&&selNode&&selNode.real ? classBadgeState(selNode.id, classState) : null;
  const trialDone = st ? classTrialDone(classState, selNode.id) : false;
  const funds = st ? (FUNDAMENTALS[selNode.id]||[]) : [];
  /* Cached: these walk the whole session log, so only redo them when the log,
     the journal or the dailies actually change — not on every map render. */
  const selId = st ? selNode.id : null, selChosen = !!(st&&st.chosen);
  const fundStats = useMemo(()=> selChosen ? Object.fromEntries(computeFundamentals(selId, sessions, jEnt, classState).map(f=>[f.id,f])) : {},
    [selId, selChosen, sessions, jEnt, classState?.dailies, classState?.dailyChecks]);
  const fundDetails = useMemo(()=> selChosen ? Object.fromEntries((FUNDAMENTALS[selId]||[]).map(f=>[f.id,fundamentalDetail(f, sessions, jEnt, activities)])) : {},
    [selId, selChosen, sessions, jEnt, activities]);
  const today = localDateStr();
  const todaySessions = useMemo(()=>sessions.filter(x=>sessionDay(x)===today),[sessions,today]);
  const dailyFills = useMemo(()=>Object.fromEntries((classState?.chosenClasses||[]).map(c=>[c,classDailyFill(c,classState,todaySessions,today)])),
    [classState?.chosenClasses, classState?.dailies, classState?.dailyChecks, classState?.dailyAmounts, todaySessions, today]);
  /* Bands for the centre (Presence, or My Path as a whole) and each My Path value. */
  const centreFills = useMemo(()=>{
    const ds=classState?.dailies||[], f=list=>dailySetFill(list, classState, todaySessions, today);
    const out={ presence:f(ds.filter(d=>tiedTo(d,"presence"))), mine:f(ds.filter(tiedToMine)) };
    storyValues.forEach(v=>{ out["v:"+v]=f(ds.filter(d=>tiedTo(d,"mine:"+v))); });
    return out;
  },[classState?.dailies, classState?.dailyChecks, classState?.dailyAmounts, todaySessions, today, storyValues.join("|")]); // eslint-disable-line
  const cMode = st&&st.chosen&&trialDone ? CLASS_MODE[selNode.id] : null;
  const [openFund,setOpenFund]=useState(null);
  const [addingTo,setAddingTo]=useState(null);
  const [sheetTab,setSheetTab]=useState(null); // "quests" | "fundamentals"; null = pick by progress
  useEffect(()=>{ setOpenFund(null); setAddingTo(null); setSheetTab(null); },[sel]);
  const celebrated = st&&st.chosen&&trialDone ? (!!classState?.trialCelebrated?.[selNode.id] || (QUEST_CHAINS[selNode.id]||[]).some(q=>classState?.questProgress?.[q.id])) : true;
  const showTabs = !!(st && st.chosen && trialDone && celebrated);
  /* The sheet itself always shows Fundamentals; "Quests" opens the Quest tab full screen. */
  const tabNow = "fundamentals";
  const myPr = mine && selNode?.kind==="practice" ? selNode.practice : null;
  const hint = mine ? (centerOn ? "Press Cultivate to practice: Sit, Stand or Walk."
      : myPr ? `Press Cultivate to practice ${myPr.name} · ${modeLabel(myPr.mode)}.`
      : "Add the practices that serve this value.")
    : centerOn ? "Press Cultivate to practice: Sit, Stand or Walk."
    : selMystery ? ""
    : selLocked ? cmUnlockText(selNode, classState, gateOpen)
    : !st.chosen ? "Open to you. Choose it to begin its trial."
    : !trialDone ? (CLASS_BY_ID[selNode.id]?.trial?.length===1 ? `Trial: ${CLASS_BY_ID[selNode.id].trial[0].label} for ${CLASS_BY_ID[selNode.id].trial[0].minutes} minutes. Press Cultivate to begin.` : `Trial: Sit, Stand and Walk, three minutes each. Press Cultivate for your ${nextTrialStep(classState, selNode.id)?.label||"next"}.`)
    : `Press Cultivate to practice ${selNode.name} · ${MODE_LABEL[cMode]||"Practice"}.`;
  const accent = mine ? (myPr ? practiceAccent(myPr) : C.gold) : selLocked ? C.muted : selNode ? AC(selNode.accent) : C.gold;
  const eyebrow = mine ? (centerOn ? "MY PATH" : myPr ? `SERVES ${myPr.value.toUpperCase()}${myPr.stat?` · ${statLabel(myPr.stat).toUpperCase()}`:""}` : "VALUE")
    : centerOn ? "THE CENTER" : !selNode.real ? "COMING · LOCKED" : selLocked ? "LOCKED" : st.chosen ? (st.complete?`MASTERY LVL ${st.level}`:`QUESTS ${st.done}/${st.total}`) : "OPEN";
  const sheetTitle = mine ? (centerOn ? story.name : selNode.name) : (centerOn ? "Presence" : selMystery ? "?" : selNode.name);
  const sheetBlurb = mine ? (centerOn ? (story.ideal || "The name your values point to.") : myPr ? `${modeLabel(myPr.mode)} · ${myPr.unit==="minutes"?"tracked by time":`counted in ${myPr.unit}`}` : `${story.practices.filter(p=>p.value===selNode.value).length||"No"} practice${story.practices.filter(p=>p.value===selNode.value).length===1?"":"s"} serve ${selNode.name}.`)
    : centerOn ? (gateOpen ? "Every class draws on these four, practiced through Sit, Stand and Walk." : "Align, relax, breathe, attend: practiced through Sit, Stand and Walk.") : selMystery ? "A class not yet revealed." : selNode.blurb;

  return (
    <div ref={wrapRef} style={{position:"relative",height:"100%",minHeight:"420px"}}>
      <style>{`@keyframes ascStarSpin{to{transform:rotate(360deg)}} @media (prefers-reduced-motion: reduce){.asc-star-lane{animation:none !important}}`}</style>
      {tplOpen && (()=>{
        const forged=!!(forgedStory && forgedStory.name && forgedStory.values?.length);
        const own=classState?.mapTemplates||[];
        const activeId = customTpl ? customTpl.id : (mode==="mine" && forged ? "mine" : "classes");
        const realIds=CLASSES.map(c=>c.id);
        const pick=id=>{ onPickTemplate(id); onPathSelect("center"); setView(null); setTplOpen(false); setTplEdit(null); };
        const act={background:"none",border:"none",padding:"4px 0",cursor:"pointer",...dsp("8.5px",C.muted,400,"0.14em")};
        const inp={boxSizing:"border-box",background:C.bg,border:`0.5px solid ${C.bord}`,borderRadius:"6px",padding:"7px 9px",...body("13.5px",C.cream)};
        const dup=src=>onClassState(cs=>duplicateTemplate(cs, src).cs);
        const dots=cols=>(<div style={{display:"flex",gap:"5px",marginTop:"9px"}}>{[C.gold,...cols].map((c,i)=><span key={i} style={{width:"9px",height:"9px",borderRadius:"50%",background:c}}/>)}</div>);
        const shell=(key,on,head,actions,extra)=>(
          <div key={key} style={{border:`${on?1:0.5}px solid ${on?C.gold:C.bord}`,borderRadius:"10px",padding:"13px 14px 9px",marginBottom:"10px",background:C.surf}}>
            {head}
            <div style={{display:"flex",gap:"18px",marginTop:"8px",paddingTop:"6px",borderTop:`0.5px solid ${C.bord}`}}>{actions}</div>
            {extra}
          </div>);
        const head=(id,name,on,desc,cols,note)=>(
          <button aria-pressed={on} onClick={()=>pick(id)} style={{display:"block",width:"100%",textAlign:"left",cursor:"pointer",background:"none",border:"none",padding:0}}>
            <span style={{...body("15.5px",C.cream)}}>{name}</span>
            {on && <span style={{...dsp("8px",C.gold,400,"0.16em"),marginLeft:"8px"}}>IN USE</span>}
            {note && <span style={{...dsp("8px",C.muted,400,"0.16em"),marginLeft:"8px"}}>{note}</span>}
            <div style={{...body("12.5px",C.muted),marginTop:"4px",lineHeight:1.45}}>{desc}</div>
            {dots(cols)}
          </button>);
        return (
          <div style={{position:"absolute",inset:0,zIndex:20,background:C.bg,overflowY:"auto",padding:"14px 20px 110px"}}>
            <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:"14px"}}>
              <div><div style={{...dsp("8px",C.muted,400,"0.24em")}}>CULTIVATE</div><div style={{...dsp("15px",C.cream,400,"0.14em"),marginTop:"3px"}}>TEMPLATES</div></div>
              <button onClick={()=>{ setTplOpen(false); setTplEdit(null); }} style={{padding:"6px 12px",borderRadius:"14px",cursor:"pointer",background:"none",border:`0.5px solid ${C.bord}`,...dsp("8.5px",C.muted,400,"0.14em")}}>DONE</button>
            </div>

            {/* Classes — built in; can be copied, not edited or deleted */}
            {shell("classes", activeId==="classes",
              head("classes","Classes",activeId==="classes","The class map. Presence at the centre, each class unlocked in turn.",CLASSES.map(c=>AC(c.accent))),
              <button onClick={()=>dup({kind:"classes",name:"Classes",nodes:null})} style={act}>DUPLICATE</button>)}

            {/* My Path — the forged story; edited in the Forge */}
            {forged ? shell("mine", activeId==="mine",
              head("mine","My Path",activeId==="mine",`${forgedStory.name}. Your values and the practices that serve them.`,forgedStory.values.map(()=>"#d8783c")),
              <>
                <button onClick={()=>{ setTplOpen(false); onOpenForge(); }} style={act}>EDIT</button>
                <button onClick={()=>dup({kind:"mine",story:forgedStory})} style={act}>DUPLICATE</button>
              </>)
            : (<button onClick={()=>{ setTplOpen(false); onOpenForge(); }} style={{display:"block",width:"100%",textAlign:"left",cursor:"pointer",border:`0.5px solid ${C.bord}`,borderRadius:"10px",padding:"13px 14px",marginBottom:"10px",background:C.surf,opacity:0.75}}>
                <span style={{...body("15.5px",C.cream)}}>My Path</span><span style={{...dsp("8px",C.muted,400,"0.16em"),marginLeft:"8px"}}>FORGE FIRST ›</span>
                <div style={{...body("12.5px",C.muted),marginTop:"4px",lineHeight:1.45}}>Your own map, built from your values. Forge your story to open it.</div>
              </button>)}

            {/* The player's own templates */}
            {own.map(t=>{ const on=activeId===t.id, ed=tplEdit===t.id, isMine=t.kind==="mine";
              const st=isMine ? migrateStory(t.story) : null;
              const nodes=isMine ? [] : (t.nodes||[]);
              const upd=fn=>onClassState(cs=>patchTemplate(cs, t.id, fn));
              const updStory=fn=>upd(x=>({...x, story:fn(migrateStory(x.story))}));
              return shell(t.id, on,
                head(t.id, tplName(t), on,
                  isMine ? `${st.values.length} value${st.values.length===1?"":"s"} · ${st.practices.length} practice${st.practices.length===1?"":"s"}` : `Class map · ${nodes.length} class${nodes.length===1?"":"es"} shown`,
                  isMine ? st.values.map(()=>"#d8783c") : nodes.map(id=>AC(CLASS_BY_ID[id]?.accent)||C.dim)),
                <>
                  <button onClick={()=>setTplEdit(ed?null:t.id)} style={{...act,color:ed?C.gold:C.muted}}>{ed?"CLOSE":"EDIT"}</button>
                  <button onClick={()=>dup(t)} style={act}>DUPLICATE</button>
                  <button onClick={()=>{ if(on) onPickTemplate("classes"); onClassState(cs=>({...cs, mapTemplates:(cs.mapTemplates||[]).filter(x=>x.id!==t.id)})); if(ed) setTplEdit(null); }} style={act}>DELETE</button>
                </>,
                ed && (
                  <div style={{padding:"10px 0 6px"}}>
                    <div style={{...dsp("8px",C.muted,400,"0.2em"),marginBottom:"5px"}}>NAME</div>
                    <input value={isMine?st.name:(t.name||"")} maxLength={28}
                      onChange={e=>{ const v=e.target.value; isMine ? updStory(x=>({...x,name:v})) : upd(x=>({...x,name:v})); }}
                      style={{...inp,width:"100%",marginBottom:"12px"}}/>
                    {isMine ? (<>
                      <div style={{...dsp("8px",C.muted,400,"0.2em"),marginBottom:"6px"}}>VALUES · UP TO {STORY_MAX_VALUES}</div>
                      <div style={{display:"flex",gap:"6px",flexWrap:"wrap",marginBottom:"8px"}}>
                        {st.values.map(v=>(
                          <button key={v} aria-label={`Remove ${v}`} onClick={()=>updStory(x=>({...x, values:x.values.filter(y=>y!==v), practices:x.practices.filter(p=>p.value!==v)}))}
                            style={{padding:"5px 10px",borderRadius:"6px",cursor:"pointer",background:"none",border:`0.5px solid #d8783c`,...dsp("8.5px",C.cream,400,"0.1em")}}>{v.toUpperCase()} ✕</button>))}
                        {st.values.length===0 && <span style={{...body("12px",C.dim),fontStyle:"italic"}}>No values yet.</span>}
                      </div>
                      {st.values.length<STORY_MAX_VALUES && (
                        <div style={{display:"flex",gap:"8px"}}>
                          <input value={tplNewVal} onChange={e=>setTplNewVal(e.target.value)} placeholder="Add a value" maxLength={20} style={{...inp,flex:1,minWidth:0}}/>
                          <button onClick={()=>{ const v=tplNewVal.trim(); if(!v || st.values.some(y=>y.toLowerCase()===v.toLowerCase())) return; updStory(x=>({...x, values:[...x.values, v]})); setTplNewVal(""); }}
                            style={{padding:"7px 14px",borderRadius:"6px",cursor:"pointer",background:"none",border:`0.5px solid ${C.bord}`,...dsp("9px",C.gold,400,"0.14em")}}>ADD</button>
                        </div>)}
                      <div style={{...body("11.5px",C.dim),fontStyle:"italic",marginTop:"8px"}}>Removing a value removes its practices. Add practices on the map, under each value.</div>
                    </>) : (<>
                      <div style={{...dsp("8px",C.muted,400,"0.2em"),marginBottom:"6px"}}>CLASSES SHOWN</div>
                      <div style={{display:"flex",gap:"6px",flexWrap:"wrap"}}>
                        {realIds.map(id=>{ const sel=nodes.includes(id), ac=AC(CLASS_BY_ID[id]?.accent)||C.sageB; return (
                          <button key={id} aria-pressed={sel} onClick={()=>upd(x=>{ const a=x.nodes||[]; return {...x, nodes: a.includes(id)?a.filter(y=>y!==id):realIds.filter(y=>a.includes(y)||y===id)}; })}
                            style={{padding:"5px 10px",borderRadius:"6px",cursor:"pointer",background:sel?`${ac}22`:"none",border:`0.5px solid ${sel?ac:C.bord}`,...dsp("8.5px",sel?C.cream:C.muted,400,"0.1em")}}>{(CLASS_BY_ID[id]?.name||id).toUpperCase()}</button>); })}
                      </div>
                      <div style={{...body("11.5px",C.dim),fontStyle:"italic",marginTop:"8px"}}>This only changes what the map shows. Classes still unlock the usual way.</div>
                    </>)}
                  </div>));
            })}

            {/* New slot */}
            <button onClick={()=>{ const id=tplId(); onClassState(cs=>({...cs, mapTemplates:[...(cs.mapTemplates||[]), {id, kind:"mine", story:{...freshStory(), name:"New map"}}]})); setTplEdit(id); }}
              style={{display:"block",width:"100%",padding:"18px 14px",borderRadius:"10px",cursor:"pointer",background:"none",border:`0.5px dashed ${C.gold}`,...dsp("9.5px",C.gold,400,"0.16em")}}>+ NEW TEMPLATE</button>
          </div>
        );
      })()}
      {/* Map */}
      <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel}
        style={{position:"absolute",left:0,top:0,width:"100%",height:`${mapH}px`,overflow:"hidden",touchAction:"none",cursor:"grab"}}>
        <div aria-hidden="true" style={{position:"absolute",left:0,top:0,right:0,height:"84px",pointerEvents:"none",zIndex:3,background:`linear-gradient(to bottom, ${C.bg} 0%, ${C.bg} 55%, transparent 100%)`}}/>
        <div style={{position:"absolute",left:"20px",top:"12px",pointerEvents:"none",zIndex:4}}>
          <div style={{...dsp("15px",C.cream,400,"0.14em")}}>CULTIVATE</div>
        </div>
        {devMode && !mine && (centerOn || (selNode?.real && openIds.has(selNode.id))) && (()=>{
          const lv = centerOn ? presenceLevel : masteryLevelFromXP(selNode.id, classState?.mastery?.[selNode.id]?.xp||0);
          const col = centerOn ? C.gold : AC(selNode.accent);
          return (
            <div onPointerDown={e=>e.stopPropagation()} style={{position:"absolute",left:"20px",top:"54px",width:"110px",zIndex:4}}>
              <div style={{display:"flex",alignItems:"center",gap:"4px",marginBottom:"3px"}}>
                <span style={{...dsp("7.5px",col,400,"0.1em")}}>{centerOn?"PRESENCE":selNode.name.toUpperCase()} LVL</span>
                <span style={{...body("10px",col),marginLeft:"auto"}}>{lv}</span>
              </div>
              <input type="range" min="1" max="100" value={lv} className="dev-slider"
                onChange={e=>{ const L=parseInt(e.target.value); if(centerOn) onDevSetPresence(L); else onDevSetMastery(selNode.id, L); }}
                style={{width:"100%",height:"3px",display:"block",margin:0,padding:0,borderRadius:"2px",
                  background:`linear-gradient(to right,${col} 0%,${col} ${lv}%,${C.bord} ${lv}%,${C.bord} 100%)`}}/>
            </div>
          );
        })()}
        {/* Map switcher: names the map in use (the last one chosen is remembered);
            the dropdown lists the maps, and "Manage maps" opens the Templates screen. */}
        <button onPointerDown={e=>e.stopPropagation()} onClick={()=>setMapMenu(m=>!m)} aria-label="Switch map" aria-expanded={mapMenu} aria-haspopup="menu"
          style={{position:"absolute",right:"14px",top:"14px",zIndex:4,padding:"6px 13px",borderRadius:"16px",cursor:"pointer",border:`0.5px solid ${C.bord}`,background:`linear-gradient(${C.surf},${C.surf}), ${C.bg}`,maxWidth:"170px",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",...dsp("8.5px",C.gold,400,"0.14em")}}>
          {(customTpl ? tplName(customTpl) : mine ? "My Path" : "Classes").toUpperCase()} ▾
        </button>
        {mapMenu && (()=>{
          const forged=!!(forgedStory && forgedStory.name && forgedStory.values?.length);
          const own=classState?.mapTemplates||[];
          const activeId = customTpl ? customTpl.id : (mine && forged ? "mine" : "classes");
          const items=[{id:"classes",name:"Classes"}, ...(forged?[{id:"mine",name:"My Path"}]:[]), ...own.map(t=>({id:t.id,name:tplName(t)}))];
          const pick=id=>{ setMapMenu(false); if(id===activeId) return; onPickTemplate(id); onPathSelect("center"); setView(null); };
          const row={display:"flex",alignItems:"center",gap:"8px",width:"100%",padding:"10px 14px",background:"none",border:"none",cursor:"pointer",textAlign:"left"};
          return (<>
            <button aria-label="Close map menu" onPointerDown={e=>e.stopPropagation()} onClick={()=>setMapMenu(false)}
              style={{position:"absolute",inset:0,zIndex:5,background:"transparent",border:"none",cursor:"default"}}/>
            <div role="menu" onPointerDown={e=>e.stopPropagation()}
              style={{position:"absolute",right:"14px",top:"48px",zIndex:6,minWidth:"190px",maxWidth:"240px",borderRadius:"10px",overflow:"hidden",
                background:`linear-gradient(${C.surf},${C.surf}), ${C.bg}`,border:`0.5px solid ${C.bord}`,boxShadow:"0 8px 24px rgba(0,0,0,0.28)"}}>
              {items.map(it=>{ const on=it.id===activeId; return (
                <button key={it.id} role="menuitemradio" aria-checked={on} onClick={()=>pick(it.id)} style={row}>
                  <span style={{width:"14px",...body("12px",C.gold)}}>{on?"✓":""}</span>
                  <span style={{...body("14px",on?C.cream:C.muted),overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{it.name}</span>
                </button>
              ); })}
              <div style={{borderTop:`0.5px solid ${C.bord}`}}/>
              <button role="menuitem" onClick={()=>{ setMapMenu(false); setTplOpen(true); }} style={row}>
                <span style={{width:"14px"}}/>
                <span style={{...dsp("8.5px",C.muted,400,"0.14em")}}>MANAGE MAPS</span>
              </button>
            </div>
          </>);
        })()}
        <svg aria-hidden="true" width={vw} height={mapH} viewBox={`0 0 ${vw} ${mapH}`} style={{position:"absolute",left:0,top:0,fill:"none",strokeLinecap:"round",pointerEvents:"none"}}>
          <path d={rings} stroke={INK(0.14)} strokeWidth="1" strokeDasharray="2 6"/>
          <path d={solid} stroke={INK(0.3)} strokeWidth="1.4"/>
          <path d={dashed} stroke={INK(0.3)} strokeWidth="1.4" strokeDasharray="4 5"/>
          <path d={faint} stroke={INK(0.13)} strokeWidth="1.2" strokeDasharray="3 6"/>
        </svg>
        {/* Star dust lives on its own layer UNDER every circle, so a neighbour's stars never show on a node. */}
        <div aria-hidden="true" style={{position:"absolute",left:0,top:0,width:0,height:0,pointerEvents:"none"}}>
          <div style={{position:"absolute",left:tx,top:ty,width:0,height:0}}><MasteryStars level={presenceLevel} color={C.gold} r0={mine?38:32} seed="presence"/></div>
          {!mine && visible.map(n=>{ if(!n.real) return null; const b=classBadgeState(n.id, classState); if(!(b.chosen&&b.complete&&openIds.has(n.id))) return null;
            return <div key={n.id} style={{position:"absolute",left:X(n.pos.x),top:Y(n.pos.y),width:0,height:0}}><MasteryStars level={b.level} color={AC(n.accent)} r0={24} seed={n.id}/></div>; })}
        </div>
        <button type="button" aria-label={mine?story.name:"Presence"} aria-pressed={centerOn} onClick={()=>{ onSelect("center"); glide(0,0); }}
          style={{position:"absolute",zIndex:2,left:tx-(mine?38:32),top:ty-(mine?38:32),width:mine?76:64,height:mine?76:64,borderRadius:"50%",padding:0,cursor:"pointer",border:`${(centreFills[mine?"mine":"presence"]??0)>=1?2.5:1.5}px solid ${C.gold}`,
            background:`linear-gradient(${centerOn?`rgba(${C.goldRGB},0.16)`:`rgba(${C.goldRGB},0.06)`},${centerOn?`rgba(${C.goldRGB},0.16)`:`rgba(${C.goldRGB},0.06)`}), ${C.bg}`,boxShadow:centerOn?`0 0 14px rgba(${C.goldRGB},0.45)`:"none",display:"flex",alignItems:"center",justifyContent:"center"}}>
          {mine ? (()=>{ const longest=Math.max(...story.name.split(/\s+/).map(w=>w.length)); const fs=Math.max(6.5,Math.min(11,62/(Math.max(1,longest)*0.8)));
            return <span style={{...dsp(`${fs}px`,C.gold,400,"0.06em"),textAlign:"center",lineHeight:1.2,padding:"0 5px",overflow:"hidden",maxHeight:"44px"}}>{story.name.toUpperCase()}</span>; })()
            : <span style={{...dsp("7.5px",C.gold,400,"0.14em")}}>PRESENCE</span>}
          <DailyBand fill={centreFills[mine?"mine":"presence"]} color={C.gold} r={mine?39.5:33.5}/>
        </button>
        {mine && shown.map(n=>{
          const on=sel===n.id || (selNode?.kind==="practice" && selNode.value===n.value), val=n.kind==="value";
          const nPr=story.practices.filter(p=>p.value===n.value).length;
          const ac = val ? C.gold : practiceAccent(n.practice);
          const D = val ? 46 : 34;
          const vFill = val ? (centreFills["v:"+n.value] ?? null) : null;
          return (
            <button key={n.id} type="button" aria-pressed={on} onClick={()=>{ onSelect(n.id); glide(n.pos.x,n.pos.y); }}
              style={{position:"absolute",left:X(n.pos.x)-44,top:Y(n.pos.y)-D/2,width:88,padding:0,background:"none",border:0,cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
              <div style={{position:"relative",width:D,height:D,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",
                border:`${val?(vFill!=null&&vFill>=1?2.5:1.5):1.2}px solid ${ac}`,background:on?`${ac}2e`:C.surf,boxShadow:on?`0 0 0 5px ${ac}33`:"none"}}>
                {val && <DailyBand fill={vFill} color={ac} r={D/2+2}/>}
                <span style={{...dsp(val?"17px":"13px",ac)}}>{n.name[0].toUpperCase()}</span>
              </div>
              <span style={{...body(val?"12.5px":"11.5px",on?C.cream:C.muted),lineHeight:"13px",textShadow:`0 0 6px ${C.bg}`,maxWidth:88,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{n.name}</span>
              {nPr>0 && <span style={{...body("10.5px",C.dim),lineHeight:"11px",marginTop:"-2px"}}>{nPr} practice{nPr===1?"":"s"}</span>}
            </button>
          );
        })}
        {!mine && visible.map(n=>{
          const on=sel===n.id;
          const chosen=(classState?.chosenClasses||[]).includes(n.id);
          const locked=!openIds.has(n.id);
          const mystery = cmState[n.id]==="mystery";
          const bs=n.real ? classBadgeState(n.id, classState) : null;
          const mastered=!!(bs && bs.chosen && bs.complete);
          /* The three foundation paths are grey (locked) until the Crucible is complete, then take their color. */
          const dormant = false;
          const ac = locked ? C.dim : AC(n.accent);
          const starReach = mastered ? starLayout(bs.level, 24, n.id).reach : 0;
          /* Ring is grey until the path is mastered; the logo keeps its color. */
          const ringGrey = !locked && !dormant && chosen && !mastered;
          /* Daily band: 0..1, or null when the class has no dailies. At 100% the thick band is
             dropped and the node's own ring takes the class color instead (normal thickness). */
          const dFill = (n.real && chosen && !locked) ? (dailyFills[n.id] ?? null) : null;
          const dailyDone = dFill!==null && dFill>=1;
          const edge = ringGrey && !dailyDone ? C.muted : ac;
          return (
            <button key={n.id} type="button" aria-pressed={on} aria-label={`${mystery?"Undiscovered class":n.name}${locked?", locked":dormant?", not yet chosen":mastered?`, mastery level ${bs.level}`:""}`} onClick={()=>{ onSelect(n.id); glide(n.pos.x,n.pos.y); }}
              style={{position:"absolute",left:X(n.pos.x)-44,top:Y(n.pos.y)-24,width:88,padding:0,background:"none",border:0,cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:5}}>
              <div style={{position:"relative",zIndex:2,width:48,height:48,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",color:ac,
                border:`${chosen?2:1.5}px ${locked||(n.parents&&!chosen)?"dashed":"solid"} ${edge}`,
                /* solid under the tint so nothing behind shows through, except on greyed-out (locked) paths */
                background:locked ? (on?`${ac}2e`:C.surf) : `linear-gradient(${on?`${ac}2e`:C.surf},${on?`${ac}2e`:C.surf}), ${C.bg}`,
                boxShadow:mastered ? `0 0 14px ${AC(n.accent)}${on?"88":"59"}` : on?`0 0 12px ${ac}66`:"none",
                opacity:locked?0.55:1}}>
                {dFill!==null && !dailyDone && (()=>{
                  const R=26.5, SW=4, Cc=2*Math.PI*R;
                  return (<svg aria-hidden="true" width="56" height="56" viewBox="0 0 56 56" style={{position:"absolute",left:-5,top:-5,pointerEvents:"none",transform:"rotate(-90deg)",overflow:"visible"}}>
                    <circle cx="28" cy="28" r={R} fill="none" stroke={C.bord} strokeWidth={SW} opacity="0.7"/>
                    {dFill>0 && <circle cx="28" cy="28" r={R} fill="none" stroke={ac} strokeWidth={SW} strokeDasharray={`${Cc*dFill} ${Cc}`} strokeLinecap="butt"/>}
                  </svg>); })()}
                {mystery ? <span style={{...dsp("19px",ac)}}>?</span>
                  : CM_ICONS[n.id] ? <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={CM_ICONS[n.id]}/></svg>
                  : <span style={{...dsp("19px",ac)}}>{n.name[0]}</span>}
              </div>
              <span style={{...body("12.5px",on?C.cream:locked?C.dim:C.muted),lineHeight:"14px",textShadow:`0 0 6px ${C.bg}`,marginTop:Math.max(0,starReach-27)}}>{mystery?"?":n.name}</span>
            </button>
          );
        })}
      </div>

      {/* Info sheet */}
      {/* The tab area keeps 118px clear for the nav; the nav itself is 64px, so the
          sheet runs SHEET_TUCK px further down to meet it with no gap. */}
      <div style={{position:"absolute",left:0,right:0,bottom:`-${SHEET_TUCK}px`,height:`${sheetH+SHEET_TUCK}px`,paddingBottom:`${SHEET_TUCK}px`,boxSizing:"border-box",zIndex:3,background:C.surf,borderTop:`0.5px solid ${C.bord}`,
        borderRadius:"14px 14px 0 0",boxShadow:`0 -6px 20px ${PANEL(0.35)}`,display:"flex",flexDirection:"column",
        transition:dragH==null?"height .28s cubic-bezier(.22,1,.36,1)":"none"}}>
        <div onPointerDown={onSheetDown} onPointerMove={onSheetMove} onPointerUp={onSheetUp} onPointerCancel={onSheetUp}
          role="button" aria-label={sheetOpen?"Collapse details":"Expand details"} aria-expanded={sheetOpen}
          style={{padding:"8px 20px 10px",cursor:"pointer",touchAction:"none",flexShrink:0,userSelect:"none",WebkitUserSelect:"none"}}>
          <div style={{width:"38px",height:"4px",borderRadius:"2px",background:C.bord,margin:"0 auto 10px"}}/>
          <div style={{...dsp("8px",accent,400,"0.22em")}}>{eyebrow}</div>
          <div style={{display:"flex",alignItems:"baseline",gap:"10px",marginTop:"4px"}}>
            <div style={{...dsp("19px",C.cream,400,"0.06em"),flex:1,minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{sheetTitle}</div>
            <span style={{...body("12px",C.dim)}}>{sheetOpen?"▾":"▴"}</span>
          </div>
          <div style={{...body("13.5px",C.muted),lineHeight:1.45,marginTop:"4px",display:"-webkit-box",WebkitLineClamp:sheetOpen?99:1,WebkitBoxOrient:"vertical",overflow:"hidden"}}>
            {sheetBlurb}
          </div>
          {centerOn && next && (
            <button onPointerDown={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} onClick={e=>{ e.stopPropagation(); onGoQuests(next.go); }}
              style={{display:"flex",alignItems:"baseline",gap:"8px",width:"100%",marginTop:"8px",background:"none",border:"none",padding:0,cursor:"pointer",textAlign:"left"}}>
              <span style={{...dsp("8px",next.accent||C.gold,400,"0.18em"),flexShrink:0}}>NEXT</span>
              <span style={{...body("12.5px",C.cream),minWidth:0,whiteSpace:sheetOpen?"normal":"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{next.text}</span>
              <span style={{...body("12px",C.dim),flexShrink:0}}>›</span>
            </button>
          )}
          <div style={{...body("12px",C.dim),fontStyle:"italic",marginTop:"6px",whiteSpace:sheetOpen?"normal":"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{hint}</div>
        </div>
        <div style={{flex:1,overflowY:sheetOpen?"auto":"hidden",padding:"0 20px 18px",opacity:(sheetOpen||dragH!=null)?1:0,transition:"opacity .2s"}}>
          {mine ? (
            <MyPathSheetBody story={story} node={selNode} sessions={sessions} modes={practiceModes}
              onPick={id=>{ onSelect(id); const nd=myNodes.find(m=>m.id===id); if(nd) glide(nd.pos.x,nd.pos.y); }}
              onStoryChange={onStoryChange} onOpenForge={customMine ? ()=>{ setTplEdit(customTpl.id); setTplOpen(true); } : onOpenForge} forgeLabel={customMine?"EDIT MAP ›":"THE FORGE ›"}/>
          ) : centerOn ? (
            <PresenceSheetBody onAddCategoryItem={onAddCategoryItem} classState={classState} onClassState={onClassState} sessions={sessions} activities={activities}
              storyValues={storyValues} forged={!!story?.name} gateOpen={gateOpen}
              onQuickLog={onQuickLog} onUndoLog={onUndoLog} onStartDaily={onStartDaily}
              onGoDaily={onGoDaily} onGoQuests={onGoQuests} onOpenLib={onOpenLib}/>
          ) : !selNode.real ? (selNode.foundations ? (
            <div>
              <div style={{...dsp("8px",C.muted,400,"0.2em"),margin:"6px 0 4px"}}>FOUNDATIONS</div>
              {selNode.foundations.map(x=>(
                <div key={x} style={{...body("15px",C.cream),padding:"9px 0",borderBottom:`0.5px solid ${C.bord}`}}>{x}</div>
              ))}
            </div>
          ) : null) : st.chosen && !trialDone ? (
            <TrialSteps cls={CLASS_BY_ID[selNode.id]} classState={classState} devMode={devMode} onDevSkipTrial={onDevSkipTrial}/>
          ) : st.chosen && !celebrated ? (
            <TrialCompleteScreen classId={selNode.id} onContinue={()=>onAcknowledgeTrial(selNode.id)}
              hasDaily={(classState?.dailies||[]).some(d=>tiedTo(d,selNode.id))} onAddDaily={()=>onClassState(cs=>withStarterDaily(cs, selNode.id))}/>
          ) : (<>
            {showTabs && (
              <div role="tablist" style={{display:"flex",gap:"6px",margin:"4px 0 10px"}}>
                {[["quests","Quests"],["fundamentals","Fundamentals"]].map(([id,l])=>{ const on=tabNow===id; return (
                  <button key={id} role="tab" aria-selected={on} onClick={()=>{ if(id==="quests") onGoQuests(selNode.id); else setSheetTab(id); }} style={{flex:1,padding:"8px",borderRadius:"6px",cursor:"pointer",
                    border:`0.5px solid ${on?accent:C.bord}`,background:on?`${accent}1f`:"transparent",...dsp("9px",on?C.cream:C.muted,400,"0.16em")}}>{l.toUpperCase()}</button>); })}
              </div>
            )}
            {showTabs && tabNow==="quests" ? (
              <ClassQuestSection classId={selNode.id} questProgress={classState.questProgress||{}}
                inquireAnswered={classState.inquireAnswered||{}} epilogueRevealed={classState.epilogueRevealed||{}}
                masteryXP={classState.mastery?.[selNode.id]?.xp||0} isActivePath={true}
                activities={activities} jEnt={jEnt} ascents={classState.ascents||{}}
                onOpenQuest={qid=>onOpenClassQuest(selNode.id, qid)} onOpenLib={onOpenLib}/>
            ) : (<>
            {st.chosen && (<>
              <div style={{...dsp("8px",C.muted,400,"0.2em"),margin:"6px 0 6px"}}>DAILY</div>
              <DailyList classState={classState} setClassState={onClassState} sessions={sessions} activities={activities} onAddCategoryItem={onAddCategoryItem}
                values={storyValues} forged={!!story?.name} scope={selNode.id} showHeader={false}
                onQuickLog={onQuickLog} onUndoLog={onUndoLog} onStart={onStartDaily}/>
              <button onClick={()=>onGoDaily(selNode.id)} style={{margin:"6px 0 6px",background:"none",border:"none",cursor:"pointer",padding:"4px 0",...body("13px",C.sageB)}}>All dailies ›</button>
            </>)}
            <div style={{...dsp("8px",C.muted,400,"0.2em"),margin:"10px 0 2px"}}>FUNDAMENTALS</div>
            {funds.map(f=>{
              const d=st.chosen ? (fundDetails[f.id]||null) : null;
              const canAdd = f.category && st.chosen && fundamentalUnlocked(f, selNode.id, classState);
              const fs=fundStats[f.id];
              const open=openFund===f.id;
              return (
                <div key={f.id} style={{borderBottom:`0.5px solid ${C.bord}`}}>
                  <button onClick={()=>setOpenFund(o=>o===f.id?null:f.id)} aria-expanded={open}
                    style={{width:"100%",display:"flex",alignItems:"baseline",gap:"8px",padding:"7px 0",background:"none",border:"none",cursor:"pointer",textAlign:"left"}}>
                    <span style={{...body("14px",C.cream),flex:1}}>{f.name}</span>
                    {d && <span style={{...body("12px",C.muted)}}>{fs?.days||0} {fs?.days===1?"day":"days"}</span>}
                    {d && <span style={{...dsp("9px",accent,400,"0.08em"),minWidth:"58px",textAlign:"right"}}>{d.xp} XP</span>}
                    <span style={{...body("12px",C.dim),width:"12px",textAlign:"right"}}>{open?"−":"+"}</span>
                  </button>
                  {open && (
                    <div style={{padding:"0 0 10px 10px"}}>
                      {fs&&fs.best ? <div style={{...body("12px",C.dim),fontStyle:"italic",marginBottom:"4px"}}>Best {fmtFundBest(fs)}</div> : null}
                      {(d ? d.rows : [...(f.activity===false?[]:[{name:f.name,own:true}]), ...(f.sources||[]).map(n=>({name:n}))]).map(r=>{
                        const mineAct = r.userAdded ? activities.find(a=>a.name===r.name && a.category===f.id) : null;
                        return (
                        <div key={r.name} style={{display:"flex",alignItems:"baseline",gap:"8px",padding:"3px 0"}}>
                          <span style={{...body("13px",C.cream),flex:1}}>{r.name}{r.own&&<span style={{...body("11px",C.dim)}}> · any variation</span>}{r.legacy&&<span style={{...body("11px",C.dim)}}> · earlier</span>}</span>
                          {d && <span style={{...body("12px",C.muted)}}>{fmtTotal(r)}</span>}
                          {d && <span style={{...body("11px",C.dim),minWidth:"48px",textAlign:"right"}}>{r.days} {r.days===1?"day":"days"}</span>}
                          {canAdd && <span style={{width:"16px",textAlign:"right"}}>{mineAct && !r.days && <button aria-label={`Remove ${r.name}`} onClick={()=>onRemoveActivity(mineAct.id)} style={{background:"none",border:"none",cursor:"pointer",padding:0,...body("14px",C.dim)}}>×</button>}</span>}
                        </div>);
                      })}
                      {canAdd && (addingTo===f.id
                        ? <CategoryAddForm f={f} taken={activities.map(a=>a.name)} onCancel={()=>setAddingTo(null)} onAdd={x=>{ onAddCategoryItem(f, x); setAddingTo(null); }}/>
                        : <button onClick={()=>setAddingTo(f.id)} style={{marginTop:"6px",background:"none",border:"none",cursor:"pointer",padding:"4px 0",...body("13px",C.sageB)}}>+ Add to {f.name}</button>)}
                    </div>
                  )}
                </div>
              );
            })}
            </>)}
            {!st.chosen && !selLocked && (
              <button onClick={()=>onChoosePath(selNode.id)} style={{marginTop:"14px",padding:"9px 18px",background:"transparent",border:`0.5px solid ${accent}`,borderRadius:"6px",cursor:"pointer",...dsp("9px",accent,400,"0.16em")}}>CHOOSE THIS CLASS</button>
            )}
            {st.chosen && (
              <button onClick={()=>onOpenPath(selNode.id)} style={{marginTop:"14px",padding:"8px 16px",background:"transparent",border:`0.5px solid ${C.bord}`,borderRadius:"6px",cursor:"pointer",...dsp("8.5px",C.muted,400,"0.16em")}}>OPEN CLASS ›</button>
            )}
          </>)}
        </div>
      </div>
    </div>
  );
}

function PathPortal({ classId, classState, sessions=[], jEnt=[], activities=[], onBack }){
  const cls=CLASS_BY_ID[classId]; if(!cls) return null;
  const st=classBadgeState(classId, classState);
  const qp=classState?.questProgress||{};
  const funds=computeFundamentals(classId, sessions, jEnt, classState);
  const xp=classState?.mastery?.[classId]?.xp||0;
  const lvlFloor=masteryTotalXPForLevel(classId, st.level), lvlNext=masteryTotalXPForLevel(classId, st.level+1);
  const lvlPct = st.complete ? Math.min(100, Math.round((xp-lvlFloor)/Math.max(1,lvlNext-lvlFloor)*100)) : Math.round(st.done/Math.max(1,st.total)*100);
  const chain=(QUEST_CHAINS[classId]||[]).filter(isChainQuest);
  const trialDone=classTrialDone(classState, classId);
  const skills=[];
  (QUEST_CHAINS[classId]||[]).filter(q=>!q.isTrial && !q.isEpilogue).forEach(q=>{
    if(!questActiveOrDone(classId, q.id, qp, c=>classTrialDone(classState,c), classState?.mastery?.[classId]?.xp||0)) return;
    (q.unlocks||[]).forEach(u=>{ if(u.kind==="activity" && !skills.includes(u.name)) skills.push(u.name); });
  });
  (MASTERY_BONUSES[classId]||[]).forEach(b=>{ if(st.complete && st.level>=b.level && !skills.includes(b.name)) skills.push(b.name); });
  const leadsTo=Object.entries(ADVANCED_CLASS_REQS).filter(([,reqs])=>reqs.includes(classId))
    .map(([aid,reqs])=>{ const others=reqs.filter(r=>r!==classId).map(r=>CLASS_BY_ID[r]?.name); const lvl=advancedReqs(aid)[classId]||1; return `${CLASS_BY_ID[aid]?.name}${lvl>1?` at Mastery ${lvl}`:""}${others.length?` (with ${others.join(", ")})`:""}`; });
  const builtOn=(ADVANCED_CLASS_REQS[classId]||[]).map(r=>CLASS_BY_ID[r]?.name);
  const unlockTitle = f => (QUEST_CHAINS[classId]||[]).find(q=>q.id===f.unlockQuest)?.title;
  const row = {display:"flex",alignItems:"baseline",gap:"8px"};
  return (
    <Overlay title={cls.name} onBack={onBack}>
      <div style={{display:"flex",alignItems:"center",gap:"16px",marginBottom:"22px"}}>
        <PathSigil cls={cls} size={58}/>
        <div style={{flex:1}}>
          <div style={{...dsp("12px",AC(cls.accent),400,"0.16em"),marginBottom:"3px"}}>{st.complete?`MASTERY ${st.level}`:`QUESTS ${st.done}/${st.total}`}</div>
          <div style={{...body("13px",C.muted),fontStyle:"italic",lineHeight:1.4,marginBottom:"8px"}}>{cls.blurb}</div>
          <div style={{height:"3px",background:C.bord,borderRadius:"2px",overflow:"hidden"}}><div style={{height:"100%",width:`${lvlPct}%`,background:AC(cls.accent)}}/></div>
        </div>
      </div>

      <SL title="Fundamentals"/>
      <div style={{marginBottom:"22px"}}>
        {funds.map(f=>{
          const open = f.activity===false ? trialDone : fundamentalUnlocked(f, classId, classState);
          const span = f.next ? f.next-f.prev : 1;
          const pct = f.next ? Math.round((f.days-f.prev)/span*100) : 100;
          return (
            <div key={f.id} style={{padding:"9px 0",borderBottom:`0.5px solid ${C.bord}`,opacity:open||f.days?1:0.45}}>
              <div style={row}>
                <span style={{...body("15px",C.cream),flex:1}}>{f.name}</span>
                <span style={{...body("13px",C.cream)}}>{f.days}<span style={{...body("11px",C.dim)}}> {f.days===1?"day":"days"}</span></span>
                {f.unit && <span style={{...body("11px",C.muted),minWidth:"64px",textAlign:"right"}}>best {fmtFundBest(f)}</span>}
              </div>
              <div style={{...body("11px",C.dim),margin:"1px 0 6px"}}>{open||f.days ? f.variations : `Opens with ${unlockTitle(f)||"the trial"}`}</div>
              <div style={{display:"flex",alignItems:"center",gap:"8px"}}>
                <div style={{flex:1,height:"3px",background:C.bord,borderRadius:"2px",overflow:"hidden"}}><div style={{height:"100%",width:`${pct}%`,background:AC(cls.accent),opacity:0.8}}/></div>
                <span style={{...dsp("7px",C.dim,400,"0.1em"),minWidth:"52px",textAlign:"right"}}>{f.next?`NEXT ${f.next}`:"BEYOND MARKS"}</span>
              </div>
            </div>
          );
        })}
        <div style={{...body("11px",C.dim),fontStyle:"italic",marginTop:"8px"}}>A day counts whenever you train it, in any amount.</div>
      </div>

      {skills.length>0 && (<>
        <SL title="Skills"/>
        <div style={{...body("13px",C.muted),lineHeight:1.7,marginBottom:"22px"}}>{skills.join(" · ")}</div>
      </>)}

      <SL title="Quests"/>
      <div style={{marginBottom:"22px"}}>
        {chain.map(q=>(
          <div key={q.id} style={{...row,padding:"3px 0"}}>
            <span style={{...body("12px",qp[q.id]?cls.accent:C.dim),width:"14px"}}>{qp[q.id]?"✓":"○"}</span>
            <span style={{...body("13px",qp[q.id]?C.cream:C.muted)}}>{q.title}</span>
            {q.isCapstone&&<span style={{...dsp("7px",C.dim,400,"0.12em")}}>CAPSTONE</span>}
            {q.isCapstone&&classState?.ascents?.[q.id]&&<span style={{...dsp("7px",C.gold,400,"0.12em")}}>▲ ASCENT · {String(classState.ascents[q.id].peak||"").toUpperCase()}</span>}
          </div>
        ))}
      </div>

      {(leadsTo.length>0 || builtOn.length>0) && (<>
        <SL title={builtOn.length?"Built on":"Leads to"}/>
        <div style={{...body("13px",C.muted),lineHeight:1.7}}>{(builtOn.length?builtOn:leadsTo).join(" · ")}</div>
      </>)}
    </Overlay>
  );
}

function ClassChoiceScreen({ onChoose, alreadyChosen=[], activeClass=null, onReturn=()=>{}, questProgress={}, trialComplete=()=>true, mastery={} }){
  const [sel,setSel]=useState(null);
  /* Mystic stays hidden entirely (not just disabled) until both Healer and
     Sage have reached Mastery 1 — a deliberately simple first gate for
     testing; already-active/walked classes always remain visible regardless,
     so this never hides a class the player has already committed to. */
  const visibleClasses = CLASSES.filter(c=>
    activeClass===c.id || alreadyChosen.includes(c.id) || advancedGateMet(c.id, questProgress, mastery)
  );
  return (
    <div style={{padding:"4px 4px 20px"}}>
      <div style={{...dsp("13px",C.gold,400,"0.16em"),marginBottom:"6px"}}>CHOOSE YOUR CLASS</div>
      <div style={{...body("14px",C.muted),lineHeight:"1.6",marginBottom:"20px",fontStyle:"italic"}}>
        You have returned to yourself. Now choose how you will cultivate. This is a direction, not a cage — you may take a different class later, and your progress on this one will be waiting when you return.
      </div>
      {visibleClasses.map(c=>{
        const isOpen = sel===c.id;
        const isActive = activeClass===c.id;
        const walked = alreadyChosen.includes(c.id) && !isActive;
        const trialDone = trialComplete(c.id);
        const chainQuests = (QUEST_CHAINS[c.id]||[]).filter(isChainQuest);
        const doneCount = chainQuests.filter(q=>questProgress[q.id]).length;
        const isMastered = trialDone && doneCount===chainQuests.length;
        const masteryLvl = isMastered ? masteryLevelFromXP(c.id, mastery[c.id]?.xp||0) : 0;
        const progressLabel = !trialDone ? ""
          : isMastered ? ` · MASTERY ${masteryLvl}`
          : (isActive||walked) ? ` · ${doneCount}/${chainQuests.length}` : "";
        return (
          <div key={c.id}
            onClick={()=>setSel(isOpen?null:c.id)}
            style={{border:`0.5px solid ${isOpen?c.accent:isActive?AC(c.accent)+"88":C.bord}`,background:isOpen?INK(0.03):C.surf,
              borderRadius:"7px",padding:"14px 16px",marginBottom:"10px",cursor:"pointer",transition:"all .2s"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
              <div style={{...dsp("17px",C.cream,500,"0.04em")}}>{c.name}</div>
              <div style={{...dsp("10px",AC(c.accent),400,"0.14em")}}>{c.verb.toUpperCase()}{isActive&&trialDone?" · ACTIVE":""}{progressLabel}</div>
            </div>
            <div style={{...body("13px",C.muted),marginTop:"5px",lineHeight:"1.5"}}>{c.blurb}</div>
            {isOpen && (
              <>
                <div style={{...body("13px",C.txt),lineHeight:"1.75",marginTop:"14px",marginBottom:"6px",fontStyle:"italic"}}>
                  {(QUEST_CHAINS[c.id]?.[0]?.myth||"").split("\n\n")[0]}
                </div>
                <div style={{display:"flex",gap:"10px",marginTop:"10px",marginBottom:"4px"}}>
                  {c.trial.map(st=>{
                    const sm=STATS.find(s=>s.k===st.stat);
                    return <span key={st.type} style={{...dsp("8px",AC(c.accent),400,"0.1em")}}>{st.label.toUpperCase()} · {sm?.s}</span>;
                  })}
                </div>
                {!isActive && (
                  <button onClick={(e)=>{e.stopPropagation();onChoose(c.id);}}
                    style={{marginTop:"12px",width:"100%",padding:"11px",background:INK(0.04),
                      border:`0.5px solid ${AC(c.accent)}`,...dsp("10px",AC(c.accent),400,"0.14em"),
                      cursor:"pointer",borderRadius:"6px"}}>
                    BECOME {/^[AEIOU]/i.test(c.name)?"AN":"A"} {c.name.toUpperCase()}
                  </button>
                )}
                {isActive && (
                  <button onClick={(e)=>{e.stopPropagation();onReturn();}}
                    style={{marginTop:"12px",width:"100%",padding:"11px",background:INK(0.04),
                      border:`0.5px solid ${AC(c.accent)}`,...dsp("10px",AC(c.accent),400,"0.14em"),
                      cursor:"pointer",borderRadius:"6px"}}>
                    RETURN TO YOUR PATH
                  </button>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* Foundation Trial — three enforced 3-min sessions, each stat-tagged.
   Tapping a trial step opens the Anchor at that practice type. Completion of
   all three (tracked via trialProgress) is required before the chain opens. */
/* Shown once, the moment a Foundation Trial completes, before the quest
   chain takes over — a brief threshold so the trial's end isn't silent. */
/* Shown once, the moment Act I's final chapter completes — a dedicated,
   full-screen black transition, distinct from the small completion-card
   modal used for ordinary quests. Reuses the same timed one-line-reveal
   pattern as the first-session guide text: one line fades in, holds, fades
   for the next. Names only the paths actually reachable at this point
   (Mystic stays hidden until Healer + Sage both reach Mastery 1). */
function ActCompleteScreen({ onContinue, act=1 }){
  const [t,setT]=useState(0);
  useEffect(()=>{
    const start=Date.now();
    const id=setInterval(()=>setT((Date.now()-start)/1000),100);
    return ()=>clearInterval(id);
  },[]);
  /* Each line: holds fully visible, then fades out into a beat of black
     silence before the next line fades in — rather than one line cutting
     straight to the next. fadeOut is 1s; each cue's "visible" window ends
     1s before its nominal boundary so the fade-out completes inside a
     silent gap, not overlapping the next line's fade-in. */
  const CUES= act===2 ? [
    {s:0,    fadeOutAt:null, e:3,    text:null},
    {s:3,    fadeOutAt:6.5,  e:7.5,  text:"Act II Complete"},
    {s:7.5,  fadeOutAt:null, e:8.5,  text:null},
    {s:8.5,  fadeOutAt:13.5, e:14.5, text:"You arrived carrying a life written by others. You leave holding a Way written in your own hand."},
    {s:14.5, fadeOutAt:null, e:15.5, text:null},
    {s:15.5, fadeOutAt:null, e:null, text:"The fire is yours now."},
  ] : [
    {s:0,    fadeOutAt:null, e:3,    text:null},                                            // ~3s black, silence
    {s:3,    fadeOutAt:6.5,  e:7.5,  text:"The Crucible Complete"},
    {s:7.5,  fadeOutAt:null, e:8.5,  text:null},                                             // ~1s black between lines
    {s:8.5,  fadeOutAt:12.5, e:13.5, text:"You have taken your first steps."},
    {s:13.5, fadeOutAt:null, e:14.5, text:null},
    {s:14.5, fadeOutAt:null, e:null, text:"The Warrior, the Healer, and the Sage now await you."},
  ];
  const cue = CUES.find(c=>t>=c.s && (c.e==null || t<c.e)) || CUES[CUES.length-1];
  const fadingOut = cue.fadeOutAt!=null && t>=cue.fadeOutAt;
  const showContinue = cue.e==null;
  return (
    <div style={{position:"fixed",inset:0,zIndex:500,background:"#000",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"32px"}}>
      {cue.text && (
        <div key={cue.s} style={{...dsp("17px",SC.cream,400,"0.06em"),textAlign:"center",lineHeight:"1.7",
          animation: fadingOut ? "fadeOut 1s ease both" : "fadeRise 1.4s ease both"}}>
          {cue.text}
        </div>
      )}
      {showContinue && (
        <button onClick={onContinue} style={{marginTop:"34px",padding:"11px 26px",background:INK(0.03),
          border:`0.5px solid ${SC.gold}`,...dsp("9px",SC.goldB,400,"0.16em"),cursor:"pointer",borderRadius:"6px",
          animation:"fadeRise 1.2s ease 0.6s both"}}>
          CONTINUE
        </button>
      )}
    </div>
  );
}

function TrialCompleteScreen({ classId, onContinue, hasDaily=false, onAddDaily=null }){
  const cls = CLASS_BY_ID[classId];
  const welcome = TRIAL_WELCOME[classId];
  if(!cls || !welcome) return null;
  return (
    <div style={{padding:"4px 4px 20px",textAlign:"center"}}>
      <div style={{...dsp("10px",AC(cls.accent),400,"0.2em"),marginBottom:"10px"}}>TRIAL COMPLETE</div>
      <div style={{...dsp("19px",C.cream,500,"0.04em"),marginBottom:"4px"}}>{welcome.title}</div>
      <div style={{...dsp("11px",AC(cls.accent),400,"0.14em"),marginBottom:"22px"}}>WELCOME, {cls.name.toUpperCase()}</div>
      <div style={{textAlign:"left"}}>
        {welcome.body.split("\n\n").map((p,i)=>(
          <div key={i} style={{...body("15px",C.txt),lineHeight:"1.8",marginBottom:"16px"}}>{p}</div>
        ))}
      </div>
      {onAddDaily && (
        <DailyOffer accent={AC(cls.accent)} added={hasDaily} onAdd={onAddDaily}
          text={`Keep the ${cls.name} in your day: about 5 minutes of ${cls.name} practice. No streaks; it simply fills each day you practice.`}/>
      )}
      <button onClick={onContinue}
        style={{marginTop:"8px",padding:"12px 28px",background:INK(0.04),
          border:`0.5px solid ${AC(cls.accent)}`,...dsp("10px",AC(cls.accent),400,"0.16em"),
          cursor:"pointer",borderRadius:"6px"}}>
        BEGIN YOUR FIRST QUEST
      </button>
    </div>
  );
}

function FoundationTrial({ classId, trialProgress={}, onOpenTrial, devMode=false, onDevSkipTrial=()=>{}, onBackToChoice=()=>{} }){
  const cls = CLASS_BY_ID[classId];
  if(!cls) return null;
  const prog = trialProgress[classId]||{};
  const trialQuest = (QUEST_CHAINS[classId]||[]).find(q=>q.isTrial);
  const paras = (trialQuest?.myth||"").split("\n\n");
  return (
    <div style={{padding:"4px 4px 12px"}}>
      <button onClick={onBackToChoice} style={{background:"none",border:"none",cursor:"pointer",...body("12px",C.dim),marginBottom:"12px",padding:0}}>← Choose a different class</button>
      <div style={{...dsp("12px",AC(cls.accent),400,"0.14em"),marginBottom:"10px"}}>{cls.name.toUpperCase()}'S TRIAL</div>
      {paras.map((p,i)=>(
        <div key={i} style={{...body("14px",C.txt),lineHeight:"1.75",marginBottom:"12px",whiteSpace:"pre-line"}}>{p}</div>
      ))}
      {cls.trial.map(step=>{
        const done = !!prog[step.type];
        const statMeta = STATS.find(s=>s.k===step.stat);
        return (
          <button key={step.type} onClick={()=>!done&&onOpenTrial(step.type)}
            style={{display:"flex",alignItems:"center",gap:"12px",width:"100%",textAlign:"left",
              background:"none",border:"none",padding:"9px 0",cursor:done?"default":"pointer"}}>
            <div style={{width:"28px",height:"28px",borderRadius:"50%",flexShrink:0,
              background:done?`rgba(${C.sageRGB},0.12)`:"transparent",
              border:`1px solid ${done?C.sageB:C.dim}`,display:"flex",alignItems:"center",justifyContent:"center"}}>
              {done?<span style={{color:C.sageB,fontSize:"13px"}}>✓</span>:<PresenceMark size={12} color={C.dim} sw={1}/>}
            </div>
            <div style={{flex:1}}>
              <div style={{...body("14px",done?C.cream:C.muted)}}>{step.label} · {step.minutes||3} min</div>
              <div style={{...dsp("9px",done?cls.accent:C.dim,400,"0.1em")}}>{statMeta?.s}</div>
            </div>
            {!done && <span style={{...body("11px",AC(cls.accent))}}>Begin →</span>}
          </button>
        );
      })}
      {devMode && (
        <button onClick={()=>onDevSkipTrial(classId)}
          style={{marginTop:"12px",padding:"7px 12px",background:"none",border:`0.5px dashed rgba(180,100,100,0.5)`,
            color:"rgba(180,100,100,0.85)",fontFamily:"monospace",fontSize:"9px",letterSpacing:"0.1em",
            cursor:"pointer",borderRadius:"5px"}}>DEV · SKIP TRIAL</button>
      )}
    </div>
  );
}

/* The class questline — a vertical chain like the Act I chapters, but separate.
   Quests unlock one at a time; each quest opens a reader showing its myth, a
   library link, and (where relevant) tappable Inquiry questions. */
function questProgressLine(q, activities, jEnt=[]){
  const targetUnlocks = (q.unlocks||[]).filter(u=>u.kind==="activity" && u.target);
  const tendUnlocks = (q.unlocks||[]).filter(u=>u.kind==="tend" && u.target);
  const entryUnlocks = (q.unlocks||[]).filter(u=>u.kind==="journalEntry");
  if(targetUnlocks.length===0 && tendUnlocks.length===0 && entryUnlocks.length===0) return q.criteria;
  const activityLines = targetUnlocks.map(u=>{
    if(u.singleSession) return `${u.name}: one sitting of ${u.target}${u.unit?" "+u.unit:""}`;
    const act = activities.find(a=>a.name===u.name);
    const count = act?.count||0;
    const countDisp = u.unit==="minutes" ? count.toFixed(1) : count.toFixed(0);
    return `${u.name}: ${countDisp}/${u.target}${u.unit?" "+u.unit:""}`;
  });
  const tendLines = tendUnlocks.map(u=>{
    const total = jEnt.filter(e=>e.tag==="tend" && e.tendKind===u.tendKind).reduce((s,e)=>s+(e.tendMinutes||0),0);
    return `${u.tendKind}: ${total.toFixed(0)}/${u.target}${u.unit?" "+u.unit:""}`;
  });
  const entryLines = entryUnlocks.map(u=>{
    const has = jEnt.some(e=>e.tag==="release" && e.releaseKind===u.entryKind);
    return `${u.entryKind}: ${has?"✓":"needed"}`;
  });
  return [...activityLines, ...tendLines, ...entryLines].join(" · ");
}

function ClassQuestSection({ classId, questProgress={}, inquireAnswered={}, epilogueRevealed={}, activities=[],
                             masteryXP=0, isActivePath=true, jEnt=[], ascents={},
                             onOpenQuest, onOpenLib }){
  const cls = CLASS_BY_ID[classId];
  if(!cls) return null;
  const chain = QUEST_CHAINS[classId]||[];
  /* Trial quest is handled separately; numbered quests start after it. */
  const numbered = chain.filter(isChainQuest);
  const epilogue = chain.find(q=>q.isEpilogue);
  const isDone = q => !!questProgress[q.id];
  /* A quest is active if it's the first not-yet-done quest in order. */
  const firstActiveIdx = numbered.findIndex(q=>!isDone(q));
  const fullyComplete = firstActiveIdx===-1;

  const stateOf = (q,i) => isDone(q) ? "complete" : (i===firstActiveIdx ? "active" : "locked");

  /* Mastery — only meaningful once the chain itself is complete (Mastery 1). */
  const masteryLvl = fullyComplete ? masteryLevelFromXP(classId, masteryXP) : 0;
  const curThreshold = masteryTotalXPForLevel(classId, masteryLvl);
  const nextThreshold = masteryTotalXPForLevel(classId, masteryLvl+1);
  const pctToNext = Math.min(100, Math.round(((masteryXP-curThreshold)/Math.max(1,nextThreshold-curThreshold))*100));
  const bonuses = MASTERY_BONUSES[classId]||[];

  const masteryQuestsBlock = masteryQuestsOf(classId).length>0 ? (
        <div style={{marginBottom:"22px"}}>
          <SL title="Mastery quests"/>
          {masteryQuestsOf(classId).map(q=>{
            const done=isDone(q), open=fullyComplete && masteryLvl>=q.minMastery, can=done||open;
            return (
              <div key={q.id} onClick={()=>{ if(can) onOpenQuest(q.id); }}
                style={{background:done?INK(0.02):open?C.surf:"transparent",border:`0.5px solid ${done?`${AC(cls.accent)}44`:open?C.sageB:C.bord}`,borderRadius:"6px",
                  padding:"11px 14px",cursor:can?"pointer":"default",opacity:can?1:0.45,marginBottom:"8px"}}>
                <div style={{...dsp("8px",done?AC(cls.accent):open?C.sageB:C.muted,400,"0.16em"),marginBottom:"3px"}}>
                  MASTERY {q.minMastery} · {done?"COMPLETE":open?"ACTIVE":"LOCKED"}{q.isCapstone?" · CAPSTONE":""}
                  {q.isCapstone&&ascents[q.id]&&<span style={{color:C.gold}}> · ▲ ASCENT</span>}
                </div>
                <div style={{...body("15px",C.cream)}}>{q.title}</div>
                {!can && <div style={{...body("11px",C.dim),fontStyle:"italic",marginTop:"5px"}}>{fullyComplete?`Opens at Mastery ${q.minMastery}.`:"Opens once every quest is complete."}</div>}
                {open && !done && <div style={{...body("11px",C.dim),fontStyle:"italic",marginTop:"6px"}}>{questProgressLine(q,activities,jEnt)}</div>}
              </div>
            );
          })}
        </div>
      
  ) : null;
  return (
    <div style={{padding:"8px 0 4px"}}>
      {fullyComplete && (
        <div style={{marginBottom:"22px",padding:"14px 16px",borderRadius:"8px",border:`0.5px solid ${AC(cls.accent)}55`,background:INK(0.02)}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:"8px"}}>
            <div style={{...dsp("13px",AC(cls.accent),500,"0.08em")}}>{cls.name.toUpperCase()} MASTERY {masteryLvl}</div>
            {!isActivePath && <div style={{...body("10px",C.dim),fontStyle:"italic"}}>accruing · go active to use bonuses</div>}
          </div>
          <div style={{height:"5px",background:C.bord,borderRadius:"3px",overflow:"hidden",marginBottom:"6px"}}>
            <div style={{height:"100%",width:`${pctToNext}%`,background:AC(cls.accent),transition:"width .3s"}}/>
          </div>
          <div style={{...body("11px",C.dim)}}>{Math.round(masteryXP-curThreshold)}/{Math.round(nextThreshold-curThreshold)} XP to Mastery {masteryLvl+1}</div>
          {bonuses.length>0 && (
            <div style={{marginTop:"10px"}}>
              {bonuses.map(b=>{
                const unlocked = masteryLvl>=b.level;
                return (
                  <div key={b.id} style={{display:"flex",alignItems:"center",gap:"8px",marginTop:"6px",opacity:unlocked?1:0.4}}>
                    <span style={{...dsp("8px",unlocked?cls.accent:C.dim,400,"0.1em")}}>MASTERY {b.level}</span>
                    <span style={{...body("12px",unlocked?C.cream:C.muted)}}>{b.name}{unlocked?"":" (locked)"}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {fullyComplete && masteryQuestsBlock}
      <SL title={`${cls.name} · ${cls.verb}`}/>
      {numbered.map((q,i)=>{
        const st = stateOf(q,i);
        const complete=st==="complete", active=st==="active";
        return (
          <div key={q.id} style={{display:"flex",gap:"12px"}}>
            <div style={{display:"flex",flexDirection:"column",alignItems:"center",paddingTop:"14px"}}>
              <div style={{width:"12px",height:"12px",borderRadius:"50%",flexShrink:0,
                border:`1.5px solid ${complete?cls.accent:active?C.sageB:C.dim}`,
                boxShadow:active?`0 0 8px ${AC(cls.accent)}55`:"none",
                display:"flex",alignItems:"center",justifyContent:"center"}}>
                {complete&&<div style={{width:"5px",height:"5px",borderRadius:"50%",background:AC(cls.accent)}}/>}
              </div>
              {i<numbered.length-1 && <div style={{width:"1px",flex:1,minHeight:"22px",background:complete?`${AC(cls.accent)}55`:C.bord,marginTop:"4px"}}/>}
            </div>
            <div onClick={()=>{ if(active||complete) onOpenQuest(q.id); }}
              style={{flex:1,background:complete?INK(0.02):active?C.surf:"transparent",
                border:`0.5px solid ${complete?`${AC(cls.accent)}44`:active?C.sageB:C.bord}`,borderRadius:"6px",
                padding:"11px 14px",cursor:(active||complete)?"pointer":"default",opacity:active||complete?1:0.4,
                marginBottom:"8px",transition:"all .2s"}}>
              <div style={{...dsp("8px",complete?cls.accent:active?C.sageB:C.muted,400,"0.16em"),marginBottom:"3px"}}>
                {complete?"COMPLETE":active?"ACTIVE":"LOCKED"}{q.isCapstone?" · CAPSTONE":""}
                {q.isCapstone&&ascents[q.id]&&<span style={{color:C.gold}}> · ▲ ASCENT</span>}
              </div>
              <div style={{...body("15px",C.cream)}}>{q.title}</div>
              {active && <div style={{...body("11px",C.dim),fontStyle:"italic",marginTop:"6px"}}>{questProgressLine(q,activities,jEnt)}</div>}
            </div>
          </div>
        );
      })}
      {!fullyComplete && masteryQuestsBlock && <div style={{marginTop:"18px"}}>{masteryQuestsBlock}</div>}
      {/* Epilogue, revealed once the chain completes */}
      {epilogue && fullyComplete && (
        <div style={{marginTop:"10px",borderTop:`0.5px solid ${C.bord}`,paddingTop:"14px"}}>
          <div onClick={()=>onOpenQuest(epilogue.id)}
            style={{background:C.surf,border:`0.5px solid ${AC(cls.accent)}66`,borderRadius:"6px",padding:"11px 14px",cursor:"pointer"}}>
            <div style={{...dsp("8px",AC(cls.accent),400,"0.16em"),marginBottom:"3px"}}>EPILOGUE</div>
            <div style={{...body("15px",C.cream)}}>{epilogue.title}</div>
            <div style={{...body("11px",C.dim),fontStyle:"italic",marginTop:"6px"}}>{questProgressLine(epilogue,activities,jEnt)}</div>
          </div>
        </div>
      )}
    </div>
  );
}

/* Quest reader — shows a single class quest's myth, a library link, a complete
   button, and for Inquire, the five tappable questions with checkmarks. */
/* The Wizard's Ledger: intentions with no deadline. Notes can be added any
   time, years later; closing (came to pass / changed shape / released) is
   optional. Lives in classState.ledger. */
const LEDGER_CLOSE = { passed:"Came to pass", changed:"Changed shape", released:"Released" };
function ledgerAge(opened){
  if(!opened) return "";
  const a=new Date(opened+"T00:00:00"), b=new Date(localDateStr()+"T00:00:00");
  const days=Math.max(0,Math.round((b-a)/86400000));
  if(days===0) return "today";
  if(days<31) return `${days} day${days===1?"":"s"}`;
  const months=Math.floor(days/30.44);
  if(months<12) return `${months} month${months===1?"":"s"}`;
  const years=Math.floor(days/365.25);
  return `${years} year${years===1?"":"s"}`;
}
function LedgerPanel({ ledger=[], onLedger=()=>{}, accent=C.sageB }){
  const [text,setText]=useState("");
  const [openId,setOpenId]=useState(null);
  const [note,setNote]=useState("");
  const add=()=>{
    const t=text.trim(); if(!t) return;
    const id="lgr"+Date.now().toString(36);
    onLedger(l=>[{id,text:t,opened:localDateStr(),notes:[],closed:null},...l]);
    setText("");
  };
  const addNote=(id)=>{
    const t=note.trim(); if(!t) return;
    onLedger(l=>l.map(e=>e.id===id?{...e,notes:[...(e.notes||[]),{date:localDateStr(),text:t}]}:e));
    setNote("");
  };
  const close=(id,how)=>onLedger(l=>l.map(e=>e.id===id?{...e,closed:how?{how,date:localDateStr()}:null}:e));
  const fmtDate=d=>{ try{ return new Date(d+"T00:00:00").toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"}); }catch(e){ return d; } };
  const sorted=[...ledger.filter(e=>!e.closed),...ledger.filter(e=>e.closed)];
  const inp={width:"100%",boxSizing:"border-box",background:"transparent",border:`0.5px solid ${C.bord}`,borderRadius:"6px",
    padding:"10px 12px",...body("14px",C.cream),outline:"none"};
  const small=(c=C.dim)=>({...body("11px",c),fontStyle:"italic"});
  return (
    <div style={{margin:"6px 0 22px"}}>
      <div style={{...dsp("9px",accent,400,"0.16em"),marginBottom:"6px"}}>THE LEDGER</div>
      <div style={{...small(),marginBottom:"12px"}}>No deadlines. Come back whenever something moves.</div>
      <div style={{display:"flex",gap:"8px",marginBottom:"14px"}}>
        <input value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")add();}}
          placeholder="An intention, in one line…" aria-label="New intention" style={inp}/>
        <button onClick={add} disabled={!text.trim()}
          style={{padding:"0 14px",background:"none",border:`0.5px solid ${text.trim()?accent:C.bord}`,borderRadius:"6px",
            ...dsp("9px",text.trim()?accent:C.dim,400,"0.14em"),cursor:text.trim()?"pointer":"default",flexShrink:0}}>OPEN</button>
      </div>
      {sorted.length===0 && <div style={small()}>Nothing open yet.</div>}
      {sorted.map(e=>{
        const isOpen=openId===e.id;
        return (
          <div key={e.id} style={{borderTop:`0.5px solid ${C.bord}`,padding:"10px 0"}}>
            <button onClick={()=>{setOpenId(isOpen?null:e.id);setNote("");}} aria-expanded={isOpen}
              style={{display:"block",width:"100%",textAlign:"left",background:"none",border:"none",padding:0,cursor:"pointer"}}>
              <div style={{...body("15px",e.closed?C.muted:C.cream),lineHeight:1.4}}>{e.text}</div>
              <div style={{...small(),marginTop:"3px"}}>
                Opened {fmtDate(e.opened)} · {ledgerAge(e.opened)}
                {(e.notes||[]).length>0 && ` · ${(e.notes||[]).length} note${(e.notes||[]).length===1?"":"s"}`}
                {e.closed && <span style={{color:accent}}> · {LEDGER_CLOSE[e.closed.how]}</span>}
              </div>
            </button>
            {isOpen && (
              <div style={{marginTop:"10px",paddingLeft:"10px",borderLeft:`1px solid ${accent}55`}}>
                {(e.notes||[]).map((n,i)=>(
                  <div key={i} style={{marginBottom:"8px"}}>
                    <div style={small()}>{fmtDate(n.date)}</div>
                    <div style={{...body("13px",C.txt),lineHeight:1.5}}>{n.text}</div>
                  </div>
                ))}
                <textarea value={note} onChange={ev=>setNote(ev.target.value)} rows={2}
                  placeholder="What moved: an action, a sign, a setback, a surprise…" aria-label="Add a note"
                  style={{...inp,resize:"vertical",fontSize:"13px"}}/>
                <div style={{display:"flex",flexWrap:"wrap",gap:"8px",marginTop:"8px",alignItems:"center"}}>
                  <button onClick={()=>addNote(e.id)} disabled={!note.trim()}
                    style={{padding:"7px 12px",background:"none",border:`0.5px solid ${note.trim()?accent:C.bord}`,borderRadius:"6px",
                      ...dsp("8px",note.trim()?accent:C.dim,400,"0.14em"),cursor:note.trim()?"pointer":"default"}}>ADD NOTE</button>
                  {e.closed
                    ? <button onClick={()=>close(e.id,null)} style={{background:"none",border:"none",...small(C.muted),cursor:"pointer",padding:"4px"}}>Reopen</button>
                    : Object.entries(LEDGER_CLOSE).map(([k,l])=>(
                        <button key={k} onClick={()=>close(e.id,k)}
                          style={{background:"none",border:"none",...small(C.muted),cursor:"pointer",padding:"4px"}}>{l}</button>
                      ))}
                </div>
                {!e.closed && <div style={{...small(),marginTop:"4px"}}>Closing is optional. An intention can stay open as long as it is alive.</div>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ClassQuestReader({ classId, questId, inquireAnswered={}, questDone=false, activities=[], jEnt=[], sessions=[], questStartedOn=null,
                            ledger=[], onLedger=()=>{},
                            onBack, onComplete, onOpenLib, onOpenInquire }){
  const cls = CLASS_BY_ID[classId];
  const q = (QUEST_CHAINS[classId]||[]).find(x=>x.id===questId);
  if(!cls || !q) return null;
  const accent = AC(cls.accent);
  const paras = (q.myth||"").split("\n\n");
  const isInquire = !!q.inquireQuestions;
  const allAnswered = isInquire && q.inquireQuestions.every(qq=>inquireAnswered[qq]);
  const targetUnlocks = (q.unlocks||[]).filter(u=>u.kind==="activity" && u.target);
  const tendUnlocks = (q.unlocks||[]).filter(u=>u.kind==="tend" && u.target);
  const entryUnlocks = (q.unlocks||[]).filter(u=>u.kind==="journalEntry");
  const hasTargets = targetUnlocks.length>0;
  const hasTendTargets = tendUnlocks.length>0;
  const hasEntryRequirements = entryUnlocks.length>0;
  const targetsMet = hasTargets && questTargetsMet(q, activities);
  const tendTotal = (kind) => jEnt.filter(e=>e.tag==="tend" && e.tendKind===kind).reduce((s,e)=>s+(e.tendMinutes||0),0);
  const tendsMet = hasTendTargets && tendUnlocks.every(u=>tendTotal(u.tendKind) >= u.target);
  const entriesMet = hasEntryRequirements && questEntriesMet(q, jEnt);
  const reflectUnlock = (q.unlocks||[]).find(u=>u.kind==="reflect" && u.minDuration);
  const isReflectQuest = !!reflectUnlock;
  const groupUnlock = (q.unlocks||[]).find(u=>u.kind==="groups");
  const groupState = groupUnlock ? groupsStatus(groupUnlock, sessions, questStartedOn) : [];
  const ledgerUnlock = (q.unlocks||[]).find(u=>u.kind==="ledger");

  return (
    <Overlay title={q.title} onBack={onBack}>
      <div style={{...dsp("9px",accent,400,"0.16em"),marginBottom:"14px"}}>
        {cls.name.toUpperCase()} · {cls.verb.toUpperCase()}
      </div>
      {paras.map((p,i)=>(
        <div key={i} style={{...body("15px",C.txt),lineHeight:"1.8",marginBottom:"14px"}}>{p}</div>
      ))}

      {/* Inquire questions */}
      {isInquire && (
        <div style={{marginTop:"8px",marginBottom:"18px"}}>
          {q.inquireQuestions.map(qq=>{
            const ans = !!inquireAnswered[qq];
            return (
              <button key={qq} onClick={()=>onOpenInquire(qq)}
                style={{display:"flex",alignItems:"center",gap:"12px",width:"100%",textAlign:"left",
                  background:"none",border:"none",padding:"9px 0",cursor:"pointer"}}>
                <div style={{width:"24px",height:"24px",borderRadius:"50%",flexShrink:0,
                  background:ans?`rgba(${C.sageRGB},0.12)`:"transparent",
                  border:`1px solid ${ans?C.sageB:C.dim}`,display:"flex",alignItems:"center",justifyContent:"center"}}>
                  {ans&&<span style={{color:C.sageB,fontSize:"12px"}}>✓</span>}
                </div>
                <div style={{...body("15px",ans?C.cream:C.muted),fontStyle:"italic"}}>{qq}</div>
              </button>
            );
          })}
        </div>
      )}

      {/* Live progress for count-based quests (e.g. Pushups 62/100).
          singleSession quests don't carry a meaningful "progress so far" outside
          an active sitting, so show the target with a note instead of a stale count. */}
      {hasTargets && !questDone && (
        <div style={{marginBottom:"16px"}}>
          {targetUnlocks.map(u=>{
            const act=activities.find(a=>a.name===u.name);
            if(u.singleSession){
              return (
                <div key={u.name} style={{marginBottom:"10px"}}>
                  <div style={{...body("12px",C.muted)}}>{u.name}: needs one sitting of {u.target} {u.unit||""}</div>
                </div>
              );
            }
            const count=act?.count||0;
            const countDisp = u.unit==="minutes" ? count.toFixed(1) : count.toFixed(0);
            const pct=Math.min(100,Math.round(count/u.target*100));
            return (
              <div key={u.name} style={{marginBottom:"10px"}}>
                <div style={{display:"flex",justifyContent:"space-between",...body("12px",C.muted),marginBottom:"4px"}}>
                  <span>{u.name}</span><span>{countDisp}/{u.target} {u.unit||""}</span>
                </div>
                <div style={{height:"4px",background:C.bord,borderRadius:"2px",overflow:"hidden"}}>
                  <div style={{height:"100%",width:`${pct}%`,background:accent,transition:"width .3s"}}/>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Live progress for Tend-based quests (Deep Listening, Service) — sourced
          from journal entries logged so far, same shape as the activity bars. */}
      {hasTendTargets && !questDone && (
        <div style={{marginBottom:"16px"}}>
          {tendUnlocks.map(u=>{
            const total = tendTotal(u.tendKind);
            const pct = Math.min(100, Math.round(total/u.target*100));
            return (
              <div key={u.tendKind} style={{marginBottom:"10px"}}>
                <div style={{display:"flex",justifyContent:"space-between",...body("12px",C.muted),marginBottom:"4px"}}>
                  <span>{u.tendKind}</span><span>{total.toFixed(0)}/{u.target} {u.unit||""}</span>
                </div>
                <div style={{height:"4px",background:C.bord,borderRadius:"2px",overflow:"hidden"}}>
                  <div style={{height:"100%",width:`${pct}%`,background:accent,transition:"width .3s"}}/>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Required journal entries (e.g. one Release entry each of Forgiveness
          and Gratitude) — shown as a simple checklist, same spirit as the
          Inquire questions list, since this is a presence check, not a bar. */}
      {hasEntryRequirements && !questDone && (
        <div style={{marginBottom:"16px"}}>
          {entryUnlocks.map(u=>{
            const has = jEnt.some(e=>e.tag==="release" && e.releaseKind===u.entryKind);
            return (
              <div key={u.entryKind} style={{display:"flex",alignItems:"center",gap:"10px",marginBottom:"6px"}}>
                <div style={{width:"20px",height:"20px",borderRadius:"50%",flexShrink:0,
                  background:has?`rgba(${C.sageRGB},0.12)`:"transparent",
                  border:`1px solid ${has?C.sageB:C.dim}`,display:"flex",alignItems:"center",justifyContent:"center"}}>
                  {has&&<span style={{color:C.sageB,fontSize:"11px"}}>✓</span>}
                </div>
                <span style={{...body("13px",has?C.cream:C.muted)}}>{u.entryKind} entry in the journal</span>
              </div>
            );
          })}
        </div>
      )}

      {ledgerUnlock && <LedgerPanel ledger={ledger} onLedger={onLedger} accent={accent}/>}

      {/* Library link */}
      <button onClick={()=>onOpenLib(q.libId)}
        style={{display:"block",marginTop:"6px",marginBottom:"16px",background:"none",border:"none",
          ...body("13px",accent),fontStyle:"italic",cursor:"pointer",padding:0}}>
        Full instruction in the Library →
      </button>

      {/* Completion */}
      {questDone ? (
        <div style={{...dsp("10px",C.sageB,400,"0.14em"),padding:"10px 0"}}>✓ COMPLETE</div>
      ) : isInquire ? (
        <div style={{...body("12px",C.dim),fontStyle:"italic"}}>
          {allAnswered ? "All questions answered." : "Answer all five questions to complete this quest."}
        </div>
      ) : hasTargets ? (
        <div style={{...body("12px",C.dim),fontStyle:"italic"}}>
          {targetsMet && (!hasEntryRequirements || entriesMet) ? "Requirements met — completing…"
            : !targetsMet ? "Log your practice after each session to track progress."
            : "Practice minutes are done — write the journal entries above to finish."}
        </div>
      ) : hasEntryRequirements ? (
        <div style={{...body("12px",C.dim),fontStyle:"italic"}}>
          {entriesMet ? "Entries logged — completing…" : "Write the journal entries above to complete this quest."}
        </div>
      ) : hasTendTargets ? (
        <div style={{...body("12px",C.dim),fontStyle:"italic"}}>
          {tendsMet ? "Logged enough — completing…" : "Log each real instance in Restore to track progress."}
        </div>
      ) : groupUnlock ? (
        <div>
          <div style={{display:"flex",gap:"14px",flexWrap:"wrap",margin:"4px 0 8px"}}>
            {groupState.map(g=>(
              <span key={g.label} style={{...body("13px",g.met?C.cream:C.dim)}}>{g.met?"✓":"○"} {g.label}</span>
            ))}
          </div>
          <div style={{...body("12px",C.dim),fontStyle:"italic"}}>
            {groupUnlock.scope==="single" ? "Select all four in one session, and log your counts." : "Log a real test of each, any session, any order."}
          </div>
        </div>
      ) : ledgerUnlock ? (
        <div style={{...body("12px",C.dim),fontStyle:"italic"}}>
          {ledger.length}/{ledgerUnlock.target} intentions open. It completes on its own.
        </div>
      ) : (q.unlocks||[]).some(u=>u.kind==="vowDays") ? (
        <div style={{...body("12px",C.dim),fontStyle:"italic"}}>
          Quest tab, Daily, Warrior: add a Do not, then mark it kept each day. It completes on its own.
        </div>
      ) : isReflectQuest ? (
        <div style={{...body("12px",C.dim),fontStyle:"italic"}}>
          Sit for at least {reflectUnlock.minDuration} minutes, then write a Reflect entry afterward.
        </div>
      ) : (
        <button onClick={onComplete}
          style={{marginTop:"4px",padding:"11px 22px",background:`rgba(${C.sageRGB},0.1)`,
            border:`0.5px solid ${C.sageB}`,...dsp("9px",C.sageB,400,"0.14em"),
            cursor:"pointer",borderRadius:"6px"}}>
          MARK COMPLETE
        </button>
      )}
    </Overlay>
  );
}


/* Forge shared constants (the old Act II Way screens were removed). */
const FORGE_ACCENT = "#d8783c", FORGE_ACCENT_B = "#e8945c";
const WEEKDAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

/* ═══════════════ THE FORGE — the player's own story ═══════════════
   Three questions, asked first and kept short: values, the name they point
   to, the ideal. Reforged any time; the button glows in the week around each
   new moon, brightest on the day itself.                                   */

const forgeGlowCss = (g=0) => `@keyframes forgeGlow { 0%,100%{ opacity:.55; } 50%{ opacity:1; } }
@keyframes forgeBtn { 0%,100%{ box-shadow:0 0 ${4+6*g}px rgba(${C.goldRGB},${0.15+0.25*g}); } 50%{ box-shadow:0 0 ${10+18*g}px rgba(${C.goldRGB},${0.3+0.5*g}); } }`;

/* The moon as it actually is tonight (northern-hemisphere orientation). */
function MoonPhaseIcon({ size=44, date=null, glow=0 }){
  const d=date||new Date();
  const f=moonPhaseFrac(d), r=size/2-3, cx=size/2, cy=size/2;
  const waxing=f<0.5, k=Math.cos(2*Math.PI*f), rx=Math.abs(k)*r;
  const outer=waxing?1:0, term=waxing?(k>0?0:1):(k>0?1:0);
  const lit=`M ${cx} ${cy-r} A ${r} ${r} 0 0 ${outer} ${cx} ${cy+r} A ${rx} ${r} 0 0 ${term} ${cx} ${cy-r} Z`;
  return (
    <div style={{position:"relative",width:size,height:size,flexShrink:0}}>
      {glow>0 && <div aria-hidden="true" style={{position:"absolute",inset:-size*0.35,borderRadius:"50%",
        background:`radial-gradient(circle, rgba(${C.goldRGB},${0.18+0.42*glow}) 0%, rgba(${C.goldRGB},0) 68%)`,
        animation:"forgeGlow 3.2s ease-in-out infinite"}}/>}
      <svg role="img" aria-label={moonPhaseName(d)} width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{position:"relative",display:"block"}}>
        <circle cx={cx} cy={cy} r={r} fill="#1f2622" stroke={glow>0?`rgba(${C.goldRGB},${0.5+0.5*glow})`:"rgba(160,160,150,0.55)"} strokeWidth={glow>0?1.4:1}/>
        {f>0.02 && f<0.98 && <path d={lit} fill="#ece6d2"/>}
      </svg>
    </div>
  );
}

/* Start page — one idea, then the Forge. */
function PotentialStart({ onBegin }){
  return (
    <div style={{flex:1,display:"flex",flexDirection:"column",justifyContent:"center",padding:"40px 32px",textAlign:"center"}}>
      <div style={{...dsp("10px",C.muted,400,"0.32em")}}>ASCEND</div>
      <div style={{...dsp("24px",C.gold,500,"0.16em"),marginTop:"8px"}}>INFINITE POTENTIAL</div>
      <div style={{width:"40px",height:"1px",background:C.bord,margin:"26px auto"}}/>
      <div style={{...body("19px",C.cream),lineHeight:1.6,fontStyle:"italic"}}>
        Infinite Potential is about finding the potential inside you, and unleashing it into the world.
      </div>
      <div style={{...body("14px",C.muted),lineHeight:1.6,marginTop:"18px"}}>It starts here, with presence.</div>
      <button onClick={onBegin} style={{margin:"44px auto 0",padding:"13px 40px",background:`rgba(${C.goldRGB},0.10)`,border:`0.5px solid ${C.gold}`,cursor:"pointer",borderRadius:"6px",...dsp("11px",C.goldB,400,"0.22em")}}>BEGIN</button>
    </div>
  );
}

/* The three questions. Used at the very start and again to Reforge. */
function ForgeStoryFlow({ initial=null, reforge=false, onDone, onCancel=null }){
  const [step,setStep]=useState(0);
  const [values,setValues]=useState(()=>initial?.values||[]);
  const [name,setName]=useState(()=>initial?.name||"");
  const [ideal,setIdeal]=useState(()=>initial?.ideal||"");
  const [custom,setCustom]=useState("");
  const full=values.length>=STORY_MAX_VALUES;
  const toggle=v=>setValues(p=>p.includes(v)?p.filter(x=>x!==v):(p.length>=STORY_MAX_VALUES?p:[...p,v]));
  const addCustom=()=>{ const v=custom.trim().replace(/\s+/g," ").slice(0,24); if(!v) return;
    const cap=v[0].toUpperCase()+v.slice(1); if(!values.some(x=>x.toLowerCase()===cap.toLowerCase()) && !full) setValues(p=>[...p,cap]); setCustom(""); };
  const choices=[...VALUE_CHOICES, ...values.filter(v=>!VALUE_CHOICES.includes(v))];
  const canNext = step===0 ? values.length>0 : step===1 ? !!name.trim() : !!ideal.trim();
  const next=()=>{ if(!canNext) return; if(step<2) setStep(step+1); else onDone({values, name:name.trim(), ideal:ideal.trim()}); };
  const chip=(v,on)=>({padding:"8px 13px",borderRadius:"18px",cursor:"pointer",border:`0.5px solid ${on?C.gold:C.bord}`,
    background:on?`rgba(${C.goldRGB},0.14)`:"transparent",...body("14px",on?C.cream:C.muted),opacity:!on&&full?0.45:1});
  const Q = ["What do you value most?","Pick a name all of these values point to.","What is your ideal self or world?"];
  return (
    <div style={{display:"flex",flexDirection:"column",gap:"16px"}}>
      <div style={{display:"flex",alignItems:"center",gap:"10px"}}>
        <AnvilIcon size={16} color={C.gold} spark/>
        <div style={{...dsp("9px",C.gold,400,"0.24em"),flex:1}}>{reforge?"REFORGE":"THE FORGE"} · {step+1} / 3</div>
        {onCancel && <button onClick={onCancel} style={{background:"none",border:"none",cursor:"pointer",...body("13px",C.dim)}}>Cancel</button>}
      </div>
      <div style={{...dsp("20px",C.cream,400,"0.03em"),lineHeight:1.35}}>{Q[step]}</div>

      {step===0 && <>
        <div style={{...body("13px",C.muted)}}>Pick up to five. {values.length}/{STORY_MAX_VALUES}</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:"8px"}}>
          {choices.map(v=>{ const on=values.includes(v); return <button key={v} aria-pressed={on} onClick={()=>toggle(v)} style={chip(v,on)}>{v}</button>; })}
        </div>
        {!full && (
          <div style={{display:"flex",gap:"8px"}}>
            <input value={custom} onChange={e=>setCustom(e.target.value)} onKeyDown={e=>{ if(e.key==="Enter") addCustom(); }} placeholder="Your own…" maxLength={24}
              style={{flex:1,background:"transparent",border:"none",borderBottom:`0.5px solid ${C.bord}`,color:C.cream,...body("15px",C.cream),padding:"8px 2px",outline:"none"}}/>
            <button onClick={addCustom} disabled={!custom.trim()} style={{padding:"0 14px",background:"transparent",border:`0.5px solid ${C.bord}`,borderRadius:"6px",cursor:"pointer",...body("13px",custom.trim()?C.cream:C.dim)}}>add</button>
          </div>
        )}
      </>}

      {step===1 && <>
        <div style={{display:"flex",flexWrap:"wrap",gap:"6px"}}>
          {values.map(v=><span key={v} style={{...body("13px",C.muted),padding:"4px 10px",border:`0.5px solid ${C.bord}`,borderRadius:"14px"}}>{v}</span>)}
        </div>
        <input autoFocus value={name} onChange={e=>setName(e.target.value.slice(0,32))} onKeyDown={e=>{ if(e.key==="Enter") next(); }} placeholder="One word, or a few"
          style={{background:"transparent",border:"none",borderBottom:`1px solid ${name.trim()?C.gold:C.bord}`,color:C.cream,...body("22px",C.cream),padding:"8px 2px",outline:"none"}}/>
        <div style={{...body("13px",C.muted),lineHeight:1.5}}>It becomes the center of your path.</div>
      </>}

      {step===2 && <>
        <textarea autoFocus value={ideal} onChange={e=>setIdeal(e.target.value.slice(0,600))} rows={5} placeholder="Write it as plainly as you can."
          style={{background:C.surf,border:`0.5px solid ${C.bord}`,borderRadius:"8px",color:C.cream,...body("15px",C.cream),lineHeight:1.6,padding:"12px",outline:"none",resize:"vertical"}}/>
      </>}

      <div style={{display:"flex",gap:"10px",marginTop:"6px"}}>
        {step>0 && <button onClick={()=>setStep(step-1)} style={{padding:"12px 18px",background:"transparent",border:`0.5px solid ${C.bord}`,borderRadius:"6px",cursor:"pointer",...dsp("10px",C.muted,400,"0.16em")}}>BACK</button>}
        <button onClick={next} disabled={!canNext} style={{flex:1,padding:"12px",borderRadius:"6px",cursor:canNext?"pointer":"default",
          background:canNext?`rgba(${C.goldRGB},0.12)`:"transparent",border:`0.5px solid ${canNext?C.gold:C.bord}`,...dsp("10px",canNext?C.goldB:C.dim,400,"0.2em")}}>
          {step<2 ? "NEXT" : reforge ? "REFORGE" : "FORGE"}
        </button>
      </div>
    </div>
  );
}

/* Apply a (re)forged story: practices under a value that was let go move to
   the first value that remains, so nothing practiced is lost. */
const forgeStory = (w, ans, isReforge) => {
  const s=migrateStory(w?.story);
  const now=new Date().toISOString();
  const practices=s.practices.map(p=>ans.values.includes(p.value)?p:{...p, value:ans.values[0]});
  return { ...w, story:{ ...s, ...ans, practices, forgedAt:s.forgedAt||now, reforged:isReforge?[...s.reforged, now]:s.reforged } };
};

/* The Forge view in the Quest tab. */
function ForgeStoryView({ way, onWayChange, onOpenMyPath=()=>{}, hasMineDaily=false, onAddMineDaily=null }){
  const story=migrateStory(way?.story);
  const forged=storyForged(way);
  const [editing,setEditing]=useState(false);
  const [justForged,setJustForged]=useState(false); // offer a My Path daily right after the first forging
  const now=new Date();
  const glow=reforgeGlow(now);
  const toNew=Math.round((nextNewMoon(now).getTime()-now.getTime())/86400000);
  const sinceNew=Math.round(moonAgeDays(now));
  const moonLine = glow>0 ? (sinceNew===0||toNew===0||toNew>=29 ? "New moon today. A time to reforge." : sinceNew<=4 ? `New moon ${sinceNew} day${sinceNew===1?"":"s"} ago. A time to reforge.` : `New moon in ${toNew} day${toNew===1?"":"s"}. A time to reforge.`)
    : `Next new moon in ${toNew} days.`;
  if(editing || !forged){
    return (
      <div style={{paddingTop:"10px"}}>
        <style>{forgeGlowCss(glow)}</style>
        {!forged && !editing ? (
          <div style={{textAlign:"center",padding:"18px 6px"}}>
            <div style={{...body("16px",C.cream),lineHeight:1.6,fontStyle:"italic",marginBottom:"8px"}}>You have stood here a few times now. Name what you are climbing for.</div>
            <div style={{...body("13px",C.muted),lineHeight:1.6,marginBottom:"22px"}}>Three questions: what you value, the name it points to, and who you would be.</div>
            <button onClick={()=>setEditing(true)} style={{padding:"12px 30px",background:`rgba(${C.goldRGB},0.12)`,border:`0.5px solid ${C.gold}`,borderRadius:"6px",cursor:"pointer",...dsp("10px",C.goldB,400,"0.2em")}}>FORGE YOUR STORY</button>
          </div>
        ) : (
          <ForgeStoryFlow initial={forged?story:null} reforge={forged} onCancel={()=>setEditing(false)}
            onDone={ans=>{ onWayChange(w=>forgeStory(w, ans, forged)); setEditing(false); if(!forged) setJustForged(true); }}/>
        )}
      </div>
    );
  }
  const byValue=v=>story.practices.filter(p=>p.value===v).length;
  return (
    <div style={{paddingTop:"10px"}}>
      <style>{forgeGlowCss(glow)}</style>
      <div style={{textAlign:"center",padding:"8px 0 20px"}}>
        <div style={{...dsp("9px",C.muted,400,"0.26em")}}>MY PATH</div>
        <div style={{...dsp("26px",C.gold,500,"0.08em"),marginTop:"6px"}}>{story.name}</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:"6px",justifyContent:"center",marginTop:"14px"}}>
          {story.values.map(v=><span key={v} style={{...body("13px",C.cream),padding:"4px 11px",border:`0.5px solid ${C.bord}`,borderRadius:"14px"}}>{v}{byValue(v)?<span style={{color:C.dim}}> · {byValue(v)}</span>:null}</span>)}
        </div>
        {story.ideal && <div style={{...body("15px",C.muted),fontStyle:"italic",lineHeight:1.7,marginTop:"18px",whiteSpace:"pre-wrap"}}>{story.ideal}</div>}
      </div>
      {justForged && onAddMineDaily && (
        <DailyOffer added={hasMineDaily} onAdd={onAddMineDaily}
          text="Keep My Path in your day: about 5 minutes of any practice. No streaks; it simply fills each day you practice."/>
      )}
      <button onClick={onOpenMyPath} style={{width:"100%",padding:"11px",background:"transparent",border:`0.5px solid ${C.bord}`,borderRadius:"6px",cursor:"pointer",...dsp("9.5px",C.muted,400,"0.18em")}}>
        {story.practices.length ? `OPEN MY PATH · ${story.practices.length} PRACTICE${story.practices.length===1?"":"S"}` : "ADD PRACTICES ON MY PATH ›"}
      </button>
      <div style={{display:"flex",alignItems:"center",gap:"16px",marginTop:"22px",padding:"16px",border:`0.5px solid ${glow>0?`rgba(${C.goldRGB},${0.35+0.5*glow})`:C.bord}`,borderRadius:"10px",background:glow>0?`rgba(${C.goldRGB},${0.04+0.08*glow})`:"transparent"}}>
        <MoonPhaseIcon size={46} date={now} glow={glow}/>
        <div style={{flex:1,minWidth:0}}>
          <div style={{...dsp("9px",glow>0?C.gold:C.muted,400,"0.2em")}}>{moonPhaseName(now).toUpperCase()}</div>
          <div style={{...body("13px",C.muted),lineHeight:1.45,marginTop:"3px"}}>{moonLine}</div>
        </div>
        <button onClick={()=>setEditing(true)} style={{position:"relative",padding:"10px 14px",borderRadius:"6px",cursor:"pointer",flexShrink:0,
          background:glow>0?`rgba(${C.goldRGB},${0.10+0.14*glow})`:"transparent",border:`0.5px solid ${glow>0?C.gold:C.bord}`,
          animation:glow>0?"forgeBtn 3.2s ease-in-out infinite":"none",...dsp("9.5px",glow>0?C.goldB:C.muted,400,"0.18em")}}>REFORGE</button>
      </div>
    </div>
  );
}

/* ── TODAY LIST ─────────────────────────────────────────────────────────────
   One flat list of today's dailies: a thin bar in the colour of what each is
   tied to, its name, its target in plain units, and one round button to finish
   it. Practice dailies can also be timed (▶) or logged in steps; finished rows
   sink to the bottom. Used in the Quest tab's Daily line (all dailies, with a
   header count and suggestions) and on a class's sheet (scope = that class). */
const MYPATH_DAILY_COLOR = "#d8783c";
function dailyTies(classState, values=[], forged=false){
  const t=[];
  if(forged){ t.push({key:"mine", cid:"mine", value:null, name:"My Path", color:MYPATH_DAILY_COLOR});
    values.forEach(v=>t.push({key:"mine:"+v, cid:"mine", value:v, name:v, color:MYPATH_DAILY_COLOR})); }
  t.push({key:"presence", cid:"presence", value:null, name:"Presence", color:C.gold});
  (classState?.chosenClasses||[]).filter(c=>classTrialDone(classState,c)).forEach(c=>t.push({key:c, cid:c, value:null, name:CLASS_BY_ID[c]?.name||c, color:AC(CLASS_BY_ID[c]?.accent)||C.sageB}));
  return t;
}
const keyCV = k => k.startsWith("mine:") ? {cid:"mine", value:k.slice(5)} : {cid:k, value:undefined};
function tieInfo(d, ties){
  const k=tieKeyOf(d);
  return ties.find(t=>t.key===k) || (d.cid==="mine" ? ties.find(t=>t.key==="mine") : null)
    || (CLASS_BY_ID[d.cid] ? {key:d.cid, name:CLASS_BY_ID[d.cid].name, color:AC(CLASS_BY_ID[d.cid].accent)} : null)
    || {key:"none", name:"", color:C.dim};
}
const SUGGEST_TARGET = { minutes:10, reps:20, movements:20, km:3, rounds:5, plants:1, preparations:1, actions:1 };

/* A number input that can be cleared and retyped: commits whole numbers >= min
   as you type, and restores the last good value if left empty. */
function NumField({ value, onCommit, min=1, label, style }){
  const [txt,setTxt]=useState(String(value??""));
  useEffect(()=>{ setTxt(t=>Math.round(+t)===value && t!=="" ? t : String(value??"")); },[value]);
  const ok = t => t!=="" && Number.isFinite(+t) && Math.round(+t)>=min;
  return (
    <input type="number" inputMode="numeric" min={min} value={txt} aria-label={label}
      onChange={e=>{ const t=e.target.value; setTxt(t); if(ok(t) && Math.round(+t)!==value) onCommit(Math.round(+t)); }}
      onBlur={()=>{ if(!ok(txt)) setTxt(String(value??"")); }}
      onKeyDown={e=>{ if(e.key==="Enter") e.currentTarget.blur(); }}
      style={style}/>
  );
}

function RoundBtn({ label, on=false, color, onClick, children, disabled=false }){
  return (
    <button aria-label={label} aria-pressed={on} disabled={disabled} onClick={e=>{ e.stopPropagation(); onClick&&onClick(); }}
      style={{width:"30px",height:"30px",borderRadius:"50%",flexShrink:0,cursor:disabled?"default":"pointer",padding:0,
        background:on?color:"none",border:`1px solid ${on?color:C.bord}`,color:on?C.bg:color,
        display:"flex",alignItems:"center",justifyContent:"center",fontSize:"13px",lineHeight:1}}>{children}</button>
  );
}
/* The daily band around a map node: 0..1 of today's dailies; hidden at 100%
   (the node's own border marks it done instead). r = band radius in px,
   centred on the node it sits in (the node must be positioned). */
function DailyBand({ fill, color, r, sw=4 }){
  if(fill==null || fill>=1) return null;
  const S=2*(r+sw), Cc=2*Math.PI*r;
  return (
    <svg aria-hidden="true" width={S} height={S} viewBox={`0 0 ${S} ${S}`} style={{position:"absolute",left:"50%",top:"50%",marginLeft:-S/2,marginTop:-S/2,pointerEvents:"none",transform:"rotate(-90deg)",overflow:"visible"}}>
      <circle cx={S/2} cy={S/2} r={r} fill="none" stroke={C.bord} strokeWidth={sw} opacity="0.7"/>
      {fill>0 && <circle cx={S/2} cy={S/2} r={r} fill="none" stroke={color} strokeWidth={sw} strokeDasharray={`${Cc*fill} ${Cc}`}/>}
    </svg>
  );
}
const PlayGlyph = ({c}) => (<svg aria-hidden="true" width="11" height="11" viewBox="0 0 12 12"><path d="M3 1.8 L10.2 6 L3 10.2 Z" fill={c}/></svg>);

/* Days and totals for a daily over a period (Week = last 7 days, Month = last
   30, All = everything kept). */
const DAILY_PERIODS = [["day","Day"],["week","Week"],["month","Month"],["all","All time"]];
const shiftDay = (day, n) => { const d=new Date(day+"T00:00:00"); d.setDate(d.getDate()+n); return localDateStr(d); };
function dailyPeriodStats(d, byDay, cs, from, to){
  const days=new Set();
  const inP = x => (!from || x>=from) && x<=to;
  if(d.kind==="class"||d.kind==="practice") Object.keys(byDay).forEach(x=>{ if(inP(x)) days.add(x); });
  Object.keys(cs?.dailyAmounts?.[d.id]||{}).forEach(x=>{ if(inP(x)) days.add(x); });
  (cs?.dailyChecks?.[d.id]||[]).forEach(x=>{ if(inP(x)) days.add(x); });
  const tgt=d.target||1;
  let doneDays=0, total=0, rounds=0;
  days.forEach(x=>{
    const p=dailyProgress(d, byDay[x]||[], cs, x);
    if(!(p>0)) return;
    total+=p;
    rounds += d.kind==="vow" ? (p>=tgt?1:0) : Math.floor(p/tgt+1e-9);
    if(p>=tgt) doneDays++;
  });
  return { doneDays, total, rounds };
}
/* The practices a daily's tied classes own (the same list the suggestions use). */
function classPracticesFor(d, activities){
  const cids=dailyTieKeys(d).filter(k=>CLASS_BY_ID[k]);
  const owned=activities.filter(a=>cids.some(cid=>PATH_SKILL_NAMES[cid]?.has(a.name) || FUND_OWNER[a.category]===cid || (FUNDAMENTALS[cid]||[]).some(f=>(f.sources||[]).includes(a.name))));
  return [...new Map(owned.map(a=>[a.name,a])).values()];
}

function DailyList({ onAddCategoryItem=()=>{}, classState, setClassState=()=>{}, sessions=[], activities=[], values=[], forged=false, scope=null,
  showHeader=true, showSuggestions=true, onQuickLog=()=>null, onUndoLog=()=>{}, onStart=()=>{} }){
  const day=localDateStr();
  const cs=classState||{};
  const todaySessions=useMemo(()=>sessions.filter(x=>sessionDay(x)===day),[sessions,day]);
  const ties=useMemo(()=>dailyTies(cs, values, forged),[cs.chosenClasses, cs.trialProgress, values, forged]); // eslint-disable-line
  const all=(cs.dailies||[]).filter(d=>!scope || tiedTo(d,scope));
  const [openId,setOpenId]=useState(null);   // row showing its stepper / actions
  const [editId,setEditId]=useState(null);   // row showing its settings
  const [pending,setPending]=useState(0);    // stepper amount waiting to be logged
  const [lastLog,setLastLog]=useState(null); // {id, text, undo}
  const [newLabel,setNewLabel]=useState("");
  const [period,setPeriod]=useState("day");  // day | week | month | all (main list only)
  const [drag,setDrag]=useState(null);       // {id, startY, dy, to}
  const rowRefs=useRef({});
  const listRef=useRef(null);
  const press=useRef(null);          // {id, x, y, timer, active}: a held row about to be dragged
  const justDragged=useRef(false);   // swallow the tap that ends a drag
  /* While dragging, stop the page from scrolling under the finger (needs a
     non-passive listener; React's touch handlers are passive). */
  useEffect(()=>{
    if(!drag) return;
    const el=listRef.current; if(!el) return;
    const stop=e=>{ e.preventDefault(); };
    el.addEventListener("touchmove", stop, {passive:false});
    return ()=>el.removeEventListener("touchmove", stop);
  },[!!drag]); // eslint-disable-line
  useEffect(()=>{ if(!lastLog) return; const t=setTimeout(()=>setLastLog(null),7000); return ()=>clearTimeout(t); },[lastLog]);
  const byDay=useMemo(()=>{ const m={}; (sessions||[]).forEach(x=>{ const k=sessionDay(x); (m[k]=m[k]||[]).push(x); }); return m; },[sessions]);
  useEffect(()=>{ setPending(0); },[openId]);

  const upd = fn => setClassState(c=>({...c, dailies:fn(c.dailies||[])}));
  const patch = (id, ch) => upd(ds=>ds.map(x=>x.id===id?{...x,...ch}:x));
  const prog = d => dailyProgress(d, todaySessions, cs, day);
  /* Ties toggle: tap to add or remove; the first one stays the colour. */
  const setTies = (d, keys) => {
    if(!keys.length) return patch(d.id,{cid:null, value:undefined, also:undefined});
    patch(d.id,{...keyCV(keys[0]), also: keys.length>1 ? keys.slice(1) : undefined});
  };
  const toggleTie = (d, k) => { const ks=dailyTieKeys(d); setTies(d, ks.includes(k) ? ks.filter(x=>x!==k) : [...ks, k]); };
  const isDone = d => prog(d) >= (d.target||1);
  /* Your order: rows stay where you put them (drag the grip to move one). */
  const rows=all;
  /* Put the row with this id at visible position `to` (0-based, among the rows
     shown here). Rows from other sheets keep their places in the full list. */
  const placeDaily = (id, to) => {
    const vis=rows.map(r=>r.id), from=vis.indexOf(id);
    if(from<0 || to==null || to===from) return;
    const order=[...vis]; order.splice(from,1); order.splice(to,0,id);
    upd(ds=>{ const slots=ds.map((x,i)=>vis.includes(x.id)?i:-1).filter(i=>i>=0); const out=[...ds];
      slots.forEach((slot,k)=>{ out[slot]=ds.find(x=>x.id===order[k]); }); return out; });
  };
  const moveDaily = (id, toId) => placeDaily(id, rows.findIndex(r=>r.id===toId));
  /* Dragging: the picked-up row follows the finger, and the rows it passes
     slide out of the way to open a space where it will land. */
  const startDrag = (d, y) => {
    const from=rows.findIndex(r=>r.id===d.id);
    const rects=rows.map(r=>{ const el=rowRefs.current[r.id]; const b=el?el.getBoundingClientRect():{top:0,height:0}; return {top:b.top, h:b.height}; });
    setOpenId(null); setEditId(null);
    setDrag({id:d.id, startY:y, dy:0, from, to:from, h:rects[from]?.h||48, mids:rects.map(r=>r.top+r.h/2), center:(rects[from]?.top||y)+(rects[from]?.h||48)/2});
  };
  const gripDown = (e, d) => {
    e.preventDefault(); e.stopPropagation();
    try{ e.currentTarget.setPointerCapture(e.pointerId); }catch(_){}
    startDrag(d, e.clientY);
  };
  const gripMove = e => {
    if(!drag) return;
    const y=e.clientY;
    setDrag(dr=>{
      if(!dr) return dr;
      const c=dr.center+(y-dr.startY);
      let to=0; dr.mids.forEach((m,i)=>{ if(i!==dr.from && c>m) to++; });
      return {...dr, dy:y-dr.startY, to};
    });
  };
  const gripUp = () => { if(!drag) return; const {id,to}=drag; setDrag(null); placeDaily(id,to); };
  /* How far a row slides while another is dragged past it. */
  const dragShift = i => {
    if(!drag || i===drag.from) return 0;
    if(drag.from<drag.to && i>drag.from && i<=drag.to) return -drag.h;
    if(drag.from>drag.to && i>=drag.to && i<drag.from) return drag.h;
    return 0;
  };
  /* Press and hold anywhere on a row (not its buttons) to pick it up. A quick
     tap still opens the row; moving before the hold ends is a scroll. */
  const HOLD_MS=200, SLOP=8;
  const pressDown = (e, d) => {
    if(e.button!=null && e.button!==0) return;
    const pid=e.pointerId, target=e.currentTarget, y=e.clientY;
    const timer=setTimeout(()=>{
      if(!press.current || press.current.id!==d.id) return;
      press.current.active=true;
      try{ target.setPointerCapture(pid); }catch(_){}
      try{ navigator.vibrate && navigator.vibrate(12); }catch(_){}
      setOpenId(null); setEditId(null);
      startDrag(d, press.current.y);
    }, HOLD_MS);
    press.current={id:d.id, x:e.clientX, y, timer, active:false};
  };
  const pressMove = e => {
    const pr=press.current; if(!pr) return;
    if(pr.active) return gripMove(e);
    if(Math.abs(e.clientX-pr.x)>SLOP || Math.abs(e.clientY-pr.y)>SLOP){ clearTimeout(pr.timer); press.current=null; }
  };
  const pressEnd = () => {
    const pr=press.current; press.current=null; if(!pr) return;
    clearTimeout(pr.timer);
    if(pr.active){ justDragged.current=true; setTimeout(()=>{ justDragged.current=false; }, 60); gripUp(); }
  };
  const gripKey = (e, d) => {
    const i=rows.findIndex(r=>r.id===d.id);
    if(e.key==="ArrowUp" && i>0){ e.preventDefault(); moveDaily(d.id, rows[i-1].id); }
    if(e.key==="ArrowDown" && i<rows.length-1){ e.preventDefault(); moveDaily(d.id, rows[i+1].id); }
  };
  const doneN=all.filter(isDone).length;

  /* finishing actions */
  const logPractice = (d, n) => {
    if(!(n>0)) return;
    const s=onQuickLog(d, n);
    if(s){ checkFeedback(); setLastLog({id:d.id, text:`Logged ${fmtDailyAmt(n)} ${practiceUnit(d)}`, undo:()=>onUndoLog(s)}); }
  };
  const addAmount = (d, n) => {
    const before=prog(d);
    if(n>0) checkFeedback();
    setClassState(c=>setDailyAmount(c, d.id, before+n, day));
    /* tied to something: also a real log, with XP (see ownDailyXP) */
    const s = n>0 ? onQuickLog(d, n) : null;
    const xp = s?.xp ? ` · +${s.xp} XP` : "";
    const times = dailyUnit(d)==="times";
    setLastLog({id:d.id, text:(times ? ((d.target||1)===1 ? `Done ×${Math.floor(before+n)}` : (n===1?"Logged once":`Logged ${fmtDailyAmt(n)} times`)) : `Logged ${fmtDailyAmt(n)} ${dailyUnit(d)}`)+xp,
      undo:()=>{ setClassState(c=>setDailyAmount(c, d.id, before, day)); if(s) onUndoLog(s); }});
  };
  /* Take back the last one logged today (its XP too, when it earned some). */
  const takeBack = d => {
    const p=prog(d); if(!(p>0)) return;
    const s=(sessions||[]).find(x=>x.dailyId===d.id && sessionDay(x)===day);
    const n = s?.dailyAmount || (d.kind==="check" ? 1 : Math.min(p, d.target||1));
    setClassState(c=>setDailyAmount(c, d.id, Math.max(0,p-n), day));
    if(s) onUndoLog(s);
  };
  /* ✓ finishes the current round; once done it logs another (20 pushups, five
     times in a day = ×5). A check counts each ✓ (×N); Undo takes one back.
     Do not is kept or not, once a day, so ✓ toggles it. */
  const finish = d => {
    if(d.kind==="vow"){ if(prog(d)<(d.target||1)) checkFeedback(); return setClassState(c=>toggleVowCheck(c, d.id, day)); }
    if(d.kind==="check") return addAmount(d, 1);
    const tgt=d.target||1, amt=tgt-(prog(d)%tgt);
    if(d.kind==="amount") return addAmount(d, amt);
    if(d.kind==="practice") logPractice(d, d.measure==="xp" ? unitsForXP(d.unit, amt) : amt);
  };

  const start = d => { setOpenId(null); setEditId(null); onStart(d); };
  const addNew = () => {
    const label=newLabel.trim(); if(!label) return;
    upd(ds=>[...ds, {id:newDailyId(), kind:"amount", unit:"times", label, target:1, cid:scope||null}]);
    setNewLabel("");
  };

  /* suggestions: practices the tied classes already have, plus an XP goal */
  const suggestions = !showSuggestions ? [] : ties.filter(t=>CLASS_BY_ID[t.cid] && (!scope || t.cid===scope)).flatMap(t=>{
    const have=(cs.dailies||[]).filter(d=>tiedTo(d,t.cid));
    const out=[];
    if(!have.some(d=>d.kind==="class")) out.push({key:t.cid+":xp", text:`${t.name} XP · ${DAILY_DEFAULT_XP}`, color:t.color,
      make:()=>({kind:"class", cid:t.cid, label:`${t.name} XP`, target:DAILY_DEFAULT_XP})});
    const owned=activities.filter(a=>PATH_SKILL_NAMES[t.cid]?.has(a.name) || FUND_OWNER[a.category]===t.cid || (FUNDAMENTALS[t.cid]||[]).some(f=>(f.sources||[]).includes(a.name)));
    [...new Map(owned.map(a=>[a.name,a])).values()].filter(a=>!have.some(d=>d.match===a.name)).slice(0,3).forEach(a=>{
      const unit=a.unit||"reps", target=SUGGEST_TARGET[unit]??10;
      out.push({key:t.cid+":"+a.name, text:`${a.name} · ${target} ${DAILY_UNIT_SHORT[unit]||unit}`, color:t.color,
        make:()=>({kind:"practice", cid:t.cid, match:a.name, label:a.name, unit, target})});
    });
    return out;
  });
  /* Presence: its own XP goal, when scoped to it (the centre's sheet). */
  if(showSuggestions && scope==="presence" && !(cs.dailies||[]).some(d=>tiedTo(d,"presence") && d.kind==="class")){
    const pt=ties.find(t=>t.key==="presence");
    if(pt) suggestions.unshift({key:"presence:xp", text:`Presence XP · ${DAILY_DEFAULT_XP}`, color:pt.color,
      make:()=>({kind:"class", cid:"presence", label:"Presence XP", target:DAILY_DEFAULT_XP})});
  }
  suggestions.splice(4);

  const inp = {background:C.bg,color:C.cream,border:`0.5px solid ${C.bord}`,borderRadius:"5px",padding:"7px 9px",...body("13px",C.cream),boxSizing:"border-box"};
  const chip = (on,col=C.gold) => ({padding:"6px 10px",borderRadius:"6px",cursor:"pointer",background:on?`${col}22`:"none",border:`0.5px solid ${on?col:C.bord}`,...dsp("8.5px",on?C.cream:C.muted,400,"0.1em")});
  const kindKey = d => d.kind==="vow"?"vow" : d.kind==="class"?"xp" : (d.unit==="minutes"?"minutes":"count");
  const setKind = (d, k) => {
    const base={match:undefined, measure:undefined};
    if(k==="check") patch(d.id,{...base,kind:"check",target:1,unit:undefined});
    else if(k==="vow") patch(d.id,{...base,kind:"vow",target:1,unit:undefined});
    else if(k==="xp") patch(d.id,{...base,kind:"class",target:DAILY_DEFAULT_XP,unit:undefined});
    else if(k==="minutes") patch(d.id,{...base,kind:"amount",unit:"minutes",target:10});
    else if(d.kind==="amount" && d.unit!=="minutes") return;
    else patch(d.id,{...base,kind:"amount",unit:"times",target:1});
  };

  return (
    <div>
      {showHeader && (
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"8px",padding:"2px 2px 8px"}}>
          <div role="tablist" aria-label="Period" style={{display:"flex",gap:"2px"}}>
            {DAILY_PERIODS.map(([id,l])=>(
              <button key={id} role="tab" aria-selected={period===id} onClick={()=>{ setPeriod(id); setOpenId(null); setEditId(null); }}
                style={{padding:"4px 8px",borderRadius:"5px",cursor:"pointer",background:period===id?`rgba(${C.sageRGB},0.12)`:"none",
                  border:`0.5px solid ${period===id?C.sageB:"transparent"}`,...dsp("8.5px",period===id?C.cream:C.muted,400,"0.12em")}}>{(id==="day"?"TODAY":l).toUpperCase()}</button>
            ))}
          </div>
          {period==="day" && all.length>0 && <span style={{...body("12px",doneN===all.length?C.gold:C.dim)}}>{doneN} of {all.length}</span>}
        </div>
      )}
      {period!=="day" ? (()=>{
        const from = period==="week" ? shiftDay(day,-6) : period==="month" ? shiftDay(day,-29) : null;
        const plen = period==="week" ? 7 : period==="month" ? 30 : null;
        return (
          <div style={{borderTop:`0.5px solid ${C.bord}`}}>
            {rows.length===0 && <div style={{...body("12px",C.dim),fontStyle:"italic",padding:"12px 2px"}}>No dailies yet.</div>}
            {rows.map(d=>{
              const t=tieInfo(d, ties), col=t.color;
              const st=dailyPeriodStats(d, byDay, cs, from, day);
              const tieNames = dailyTieKeys(d).filter(k=>k!==scope).map(k=>(ties.find(tt=>tt.key===k)||tieInfo(keyCV(k),ties)).name).filter(Boolean);
              const amt = d.kind==="vow" ? (st.doneDays ? `kept ${st.doneDays} ${st.doneDays===1?"day":"days"}` : "")
                : d.kind==="check" ? (st.total ? `${st.total} ${st.total===1?"time":"times"}` : "")
                : st.total ? `${fmtDailyAmt(Math.round(st.total*10)/10)} ${dailyUnit(d)}` : "";
              const extra = d.kind!=="vow" && d.kind!=="check" && st.rounds>st.doneDays ? ` · ×${st.rounds}` : "";
              const frac = plen ? st.doneDays/plen : Math.min(1, st.doneDays/30);
              return (
                <div key={d.id} style={{display:"flex",alignItems:"center",gap:"11px",padding:"10px 2px",borderBottom:`0.5px solid ${C.bord}`}}>
                  <span style={{width:"3px",height:"26px",borderRadius:"2px",flexShrink:0,background:st.doneDays?col:C.dim,opacity:st.doneDays?0.35+0.65*frac:0.4}}/>
                  <span style={{flex:1,minWidth:0}}>
                    <span style={{display:"block",...body("14px",st.doneDays?C.cream:C.muted),overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{d.kind==="vow"?"Do not: ":""}{d.label}</span>
                    <span style={{display:"block",...body("11px",C.dim),marginTop:"1px"}}>{[tieNames.join(" + ")||null, (amt+extra)||"Nothing yet"].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span style={{...body("13px",st.doneDays?col:C.dim),flexShrink:0}}>{st.doneDays}{plen?<span style={{color:C.dim}}>/{plen}</span>:""} <span style={{...body("11px",C.dim)}}>{st.doneDays===1&&!plen?"day":"days"}</span></span>
                </div>
              );
            })}
          </div>
        );
      })() : (<>
      <div ref={listRef} style={{borderTop:`0.5px solid ${C.bord}`}}>
        {rows.map(d=>{
          const t=tieInfo(d, ties), col=t.color, p=prog(d), tgt=d.target||1;
          /* rounds completed today: grey at 0, bright at 1, brighter and glowing with each round after */
          const times = d.kind==="vow" ? (p>=tgt?1:0) : Math.floor(p/tgt+1e-9);
          const done = times>=1, lvl=Math.min(times,5);
          const into = done ? (p-times*tgt)/tgt : p/tgt;   // progress into the next round
          const numeric = d.kind==="class"||d.kind==="practice"||d.kind==="amount";
          const loggable = d.kind==="practice"||d.kind==="amount";
          const open=openId===d.id, editing=editId===d.id;
          const showLog = lastLog?.id===d.id;
          const tieNames = dailyTieKeys(d).filter(k=>k!==scope).map(k=>(ties.find(tt=>tt.key===k)||tieInfo(keyCV(k),ties)).name).filter(Boolean);
          const sub = showLog ? null : [tieNames.join(" + ")||null, dailyTargetText(d)].filter(Boolean).join(" · ");
          const k=kindKey(d);
          return (
            <div key={d.id} ref={el=>{ rowRefs.current[d.id]=el; }}
              style={{borderBottom:`0.5px solid ${C.bord}`,position:"relative",
                background:drag?.id===d.id?C.surf:lvl>=2?`${col}${["","","0b","13","1b","24"][lvl]}`:"transparent",
                transition:drag?.id===d.id?"none":drag?"background .4s, transform .16s ease":"background .4s",
                transform:drag?.id===d.id?`translateY(${drag.dy}px)`:drag?`translateY(${dragShift(rows.indexOf(d))}px)`:"none",
                zIndex:drag?.id===d.id?5:"auto",
                boxShadow:drag?.id===d.id?"0 6px 18px rgba(0,0,0,0.25)":"none"}}>
              <div style={{display:"flex",alignItems:"center",gap:"10px",padding:"10px 2px 10px 0"}}>
                <span role="button" tabIndex={0} aria-label={`Move ${d.label}`} title="Drag to reorder"
                  onPointerDown={e=>gripDown(e,d)} onPointerMove={gripMove} onPointerUp={gripUp} onPointerCancel={()=>setDrag(null)}
                  onKeyDown={e=>gripKey(e,d)}
                  style={{touchAction:"none",cursor:"grab",padding:"6px 0 6px 2px",marginRight:"-6px",color:C.dim,opacity:0.55,fontSize:"12px",lineHeight:1,userSelect:"none",flexShrink:0}}>⋮⋮</span>
                <button onClick={()=>{ if(justDragged.current) return; setOpenId(open?null:d.id); if(open) setEditId(null); }} aria-expanded={open}
                  onPointerDown={e=>pressDown(e,d)} onPointerMove={pressMove} onPointerUp={pressEnd} onPointerCancel={()=>{ pressEnd(); setDrag(null); }}
                  onContextMenu={e=>e.preventDefault()}
                  style={{flex:1,minWidth:0,display:"flex",alignItems:"center",gap:"11px",background:"none",border:"none",padding:0,cursor:drag?.id===d.id?"grabbing":"pointer",textAlign:"left",
                    userSelect:"none",WebkitUserSelect:"none",WebkitTouchCallout:"none"}}>
                  <span style={{width:lvl>=4?"4px":lvl>=2?"3px":"2px",height:"26px",borderRadius:"2px",flexShrink:0,
                    background:done?col:C.dim, opacity:done?[0,0.75,0.88,0.96,1,1][lvl]:0.45,
                    boxShadow:lvl>=2?`0 0 ${3*lvl}px ${col}`:"none",transition:"all .4s"}}/>
                  <span style={{flex:1,minWidth:0}}>
                    <span style={{display:"block",...body("14px",done?C.cream:C.muted),overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{d.kind==="vow"?"Do not: ":""}{d.label}</span>
                    {showLog
                      ? <span style={{display:"block",...body("11px",col),marginTop:"1px"}}>{lastLog.text} · <span role="button" tabIndex={0} onClick={e=>{ e.stopPropagation(); lastLog.undo(); setLastLog(null); }} style={{textDecoration:"underline",cursor:"pointer"}}>Undo</span></span>
                      : sub && <span style={{display:"block",...body("11px",C.dim),marginTop:"1px"}}>{sub}</span>}
                  </span>
                </button>
                {numeric && !done && p>0 && <span style={{...body("12px",C.muted),flexShrink:0}}>{fmtDailyAmt(p)}<span style={{color:C.dim}}> / {d.target}</span></span>}
                {times>=2 && <span aria-label={`${times} times today`} style={{...dsp("11px",col,400,"0.04em"),flexShrink:0}}>×{times}</span>}
                {d.kind==="class" && <RoundBtn label={`Start a session for ${d.label}`} color={col} onClick={()=>start(d)}><PlayGlyph c={col}/></RoundBtn>}
                {d.kind==="practice" && d.unit==="minutes" && <RoundBtn label={`Time ${d.label}`} color={col} onClick={()=>start(d)}><PlayGlyph c={col}/></RoundBtn>}
                {d.kind!=="class"
                  ? <RoundBtn label={d.kind==="vow" ? (done?`${d.label}: kept today`:`Mark ${d.label} kept`) : (done?`Do ${d.label} again`:`Mark ${d.label} done`)} on={done} color={col} onClick={()=>finish(d)}>{done?"✓":""}</RoundBtn>
                  : done && <RoundBtn label={`${d.label}: done today`} on color={col} disabled>✓</RoundBtn>}
              </div>
              {numeric && into>0 && <div style={{position:"absolute",left:"15px",right:0,bottom:"-0.5px",height:"2px",background:"transparent"}}><div style={{height:"100%",width:`${Math.min(1,into)*100}%`,background:col,opacity:done?0.45:0.7}}/></div>}
              {open && (
                <div style={{padding:"0 2px 12px 15px"}}>
                  {loggable && (
                    <div style={{display:"flex",alignItems:"center",gap:"6px",flexWrap:"wrap",marginBottom:"10px"}}>
                      {[1,5,10].map(n=>(
                        <button key={n} onClick={()=>setPending(v=>v+n)} style={{...chip(false,col),minWidth:"40px"}}>+{n}</button>
                      ))}
                      <span style={{...body("15px",pending?C.cream:C.dim),minWidth:"52px",textAlign:"center"}}>{fmtDailyAmt(pending)} <span style={{...body("11px",C.dim)}}>{d.kind==="practice"?practiceUnit(d):dailyUnit(d)}</span></span>
                      {pending>0 && <button onClick={()=>setPending(0)} style={{...chip(false,col)}}>CLEAR</button>}
                      <button disabled={!pending} onClick={()=>{ if(d.kind==="practice") logPractice(d,pending); else addAmount(d,pending); setPending(0); setOpenId(null); }}
                        style={{...chip(!!pending,col),marginLeft:"auto",opacity:pending?1:0.5}}>LOG</button>
                    </div>
                  )}
                  <div style={{display:"flex",gap:"14px",alignItems:"center"}}>
                    {(d.kind==="check"||d.kind==="amount") && p>0 && <button onClick={()=>takeBack(d)}
                      style={{background:"none",border:"none",padding:0,cursor:"pointer",...body("12.5px",C.muted)}}>Take one back</button>}
                    {d.kind==="practice" && d.unit!=="minutes" && <button onClick={()=>start(d)} style={{background:"none",border:"none",padding:0,cursor:"pointer",...body("12.5px",C.sageB)}}>Start a session ›</button>}
                    <button onClick={()=>setEditId(editing?null:d.id)} style={{background:"none",border:"none",padding:0,cursor:"pointer",...body("12.5px",C.muted)}}>{editing?"Done editing":"Edit"}</button>
                  </div>
                  {editing && (
                    <div style={{marginTop:"12px",display:"flex",flexDirection:"column",gap:"10px"}}>
                      <input value={d.label} onChange={e=>patch(d.id,{label:e.target.value})} aria-label="Name" style={{...inp,width:"100%"}}/>
                      <div style={{display:"flex",gap:"6px",flexWrap:"wrap"}}>
                        {[["count","COUNT"],["minutes","MINUTES"],["xp","XP"],["vow","DO NOT"]].map(([kk,l])=>(
                          <button key={kk} onClick={()=>setKind(d,kk)} style={chip(k===kk,col)}>{l}</button>
                        ))}
                      </div>
                      {d.kind==="amount" && (
                        <div style={{display:"flex",alignItems:"center",gap:"6px",flexWrap:"wrap"}}>
                          {d.unit!=="minutes" && (<>
                            <span style={{...body("12px",C.dim),marginRight:"2px"}}>Count</span>
                            {[["times","TIMES"],["reps","REPS"]].map(([u,l])=>(
                              <button key={u} onClick={()=>{ if((d.unit||"reps")!==u) patch(d.id,{unit:u, target:u==="times"?1:20, xpEach:undefined}); }} style={chip((d.unit||"reps")===u,col)}>{l}</button>
                            ))}
                          </>)}
                          {dailyTieKeys(d).length ? (d.unit!=="minutes" && (<>
                              <span style={{...body("12px",C.dim),marginLeft:"8px"}}>Worth</span>
                              <NumField value={d.xpEach ?? (d.anchorKey ? 3 : LOG_XP_PER_UNIT[d.unit||"times"] ?? 1)} min={1} label="XP each" onCommit={n=>patch(d.id,{xpEach:n})} style={{...inp,width:"58px"}}/>
                              <span style={{...body("12px",C.dim)}}>XP each</span>
                            </>))
                            : <span style={{...body("11.5px",C.dim),fontStyle:"italic",flexBasis:"100%"}}>Tie it to a class, Presence or My Path below to earn XP.</span>}
                        </div>
                      )}
                      {d.kind!=="vow" && (()=>{
                        const cp=classPracticesFor(d, activities);
                        const others=[...new Map(activities.filter(a=>!cp.some(c=>c.name===a.name)).map(a=>[a.name,a])).values()];
                        const pick=a=>{ const unit=a.unit||"reps";
                          const keepT = d.kind==="practice" && (d.unit||"reps")===unit;
                          patch(d.id,{kind:"practice", match:a.name, unit, measure:keepT?d.measure:undefined,
                            target: keepT ? d.target : (SUGGEST_TARGET[unit]??10),
                            label: (!d.label || d.label===d.match || d.kind==="class") ? a.name : d.label}); };
                        const none=()=>{ if(d.kind==="practice") patch(d.id,{kind:"amount", match:undefined, measure:undefined}); };
                        /* Make the daily itself a practice inside one of its classes' Fundamentals (Strengthen, Gather…):
                           it then logs real XP, counts in that Fundamental and Mastery, and can be timed in a session. */
                        const cats=dailyTieKeys(d).filter(k=>CLASS_BY_ID[k]).flatMap(cid=>(FUNDAMENTALS[cid]||[]).filter(f=>f.category && fundamentalUnlocked(f,cid,cs)).map(f=>({f,cid})));
                        const curAct = d.kind==="practice" ? activities.find(a=>a.name===d.match) : null;
                        const addTo=f=>{
                          const name=(d.label||"").trim().replace(/\s+/g," ").slice(0,32); if(!name) return;
                          const existing=activities.find(a=>a.name.toLowerCase()===name.toLowerCase());
                          if(existing) return pick(existing);
                          const unit = d.unit && d.unit!=="times" ? d.unit : (f.unit==="minutes" ? "minutes" : (f.unit||"reps"));
                          onAddCategoryItem(f,{name, unit});
                          const keepT = (d.kind==="amount"||d.kind==="practice") && (d.unit||"reps")===unit;
                          patch(d.id,{kind:"practice", match:name, unit, measure:undefined, target: keepT ? d.target : (SUGGEST_TARGET[unit]??10)});
                        };
                        return (
                          <div>
                            {cats.length>0 && d.label?.trim() && (<>
                              <div style={{...dsp("8px",C.dim,400,"0.16em"),marginBottom:"6px"}}>ADD AS AN ACTIVITY IN <span style={{...body("10px",C.dim),letterSpacing:0,fontStyle:"italic",textTransform:"none"}}>· XP, Fundamentals, Mastery</span></div>
                              <div style={{display:"flex",gap:"6px",flexWrap:"wrap",marginBottom:"12px"}}>
                                {cats.map(({f,cid})=>{ const on=!!curAct && curAct.category===f.id && curAct.name===d.match; const fc=AC(CLASS_BY_ID[cid].accent); return (
                                  <button key={f.id} aria-pressed={on} onClick={()=>!on && addTo(f)} style={chip(on,fc)}>{f.name.toUpperCase()}</button>
                                ); })}
                              </div>
                            </>)}
                            <div style={{...dsp("8px",C.dim,400,"0.16em"),marginBottom:"6px"}}>{cats.length&&d.label?.trim()?"OR FOLLOW AN ACTIVITY":"ACTIVITY"} <span style={{...body("10px",C.dim),letterSpacing:0,fontStyle:"italic",textTransform:"none"}}>· counts its sessions and logs</span></div>
                            <div style={{display:"flex",gap:"6px",flexWrap:"wrap",marginBottom:others.length?"8px":0}}>
                              <button onClick={none} style={chip(d.kind!=="practice",col)}>NONE</button>
                              {cp.map(a=>(
                                <button key={a.name} aria-pressed={d.kind==="practice"&&d.match===a.name} onClick={()=>pick(a)} style={chip(d.kind==="practice"&&d.match===a.name,col)}>{a.name.toUpperCase()}</button>
                              ))}
                            </div>
                            {others.length>0 && (
                              <select value={d.kind==="practice" && !cp.some(c=>c.name===d.match) ? d.match : ""} aria-label="Another activity"
                                onChange={e=>{ const a=activities.find(x=>x.name===e.target.value); if(a) pick(a); }}
                                style={{...inp,width:"100%"}}>
                                <option value="">{cp.length?"Another activity…":"Choose an activity…"}</option>
                                {others.map(a=><option key={a.name} value={a.name}>{a.name}</option>)}
                              </select>
                            )}
                          </div>
                        );
                      })()}
                      {d.kind==="practice" && (
                        <div style={{display:"flex",alignItems:"center",gap:"6px"}}>
                          <span style={{...body("12px",C.dim),marginRight:"2px"}}>Count in</span>
                          {[[false,practiceUnit(d).toUpperCase()],[true,"XP"]].map(([xpOn,l])=>{
                            const on=(d.measure==="xp")===xpOn;
                            return <button key={l} onClick={()=>{ if(on) return;
                              const t = xpOn ? logXP(d.unit||"reps", d.target) : unitsForXP(d.unit, d.target);
                              patch(d.id,{measure:xpOn?"xp":undefined, target:Math.max(1,t)}); }} style={chip(on,col)}>{l}</button>;
                          })}
                        </div>
                      )}
                      {numeric && (
                        <div style={{display:"flex",alignItems:"center",gap:"8px"}}>
                          <span style={{...body("12px",C.dim)}}>Target</span>
                          <NumField value={d.target} min={1} label="Target" onCommit={n=>patch(d.id,{target:n})} style={{...inp,width:"74px"}}/>
                          <span style={{...body("12px",C.dim)}}>{dailyUnit(d)}{d.kind==="class"?` · about ${Math.max(1,Math.round(d.target/6))} min`:d.kind==="practice"&&d.measure==="xp"?` · about ${unitsForXP(d.unit,d.target)} ${practiceUnit(d)}`:""}</span>
                        </div>
                      )}
                      <div>
                        <div style={{...dsp("8px",C.dim,400,"0.16em"),marginBottom:"6px"}}>TIED TO <span style={{...body("10px",C.dim),letterSpacing:0,fontStyle:"italic",textTransform:"none"}}>· choose one or more</span></div>
                        <div style={{display:"flex",gap:"6px",flexWrap:"wrap"}}>
                          <button onClick={()=>setTies(d,[])} style={chip(!dailyTieKeys(d).length)}>NONE</button>
                          {ties.filter(tt=>tt.cid!=="mine").map(tt=>(
                            <button key={tt.key} aria-pressed={tiedTo(d,tt.key)} onClick={()=>toggleTie(d,tt.key)} style={chip(tiedTo(d,tt.key),tt.color)}>{tt.name.toUpperCase()}</button>
                          ))}
                        </div>
                        {ties.some(tt=>tt.cid==="mine") && (<>
                          <div style={{...dsp("8px",C.dim,400,"0.16em"),margin:"10px 0 6px"}}>MY PATH</div>
                          <div style={{display:"flex",gap:"6px",flexWrap:"wrap"}}>
                            {ties.filter(tt=>tt.cid==="mine").map(tt=>(
                              <button key={tt.key} aria-pressed={tiedTo(d,tt.key)} onClick={()=>toggleTie(d,tt.key)} style={chip(tiedTo(d,tt.key),tt.color)}>{tt.value?tt.name.toUpperCase():"ALL"}</button>
                            ))}
                          </div>
                        </>)}
                      </div>
                      <button onClick={()=>{ upd(ds=>ds.filter(x=>x.id!==d.id)); setOpenId(null); setEditId(null); }} style={{...chip(false),alignSelf:"flex-start"}}>REMOVE</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {/* add anything */}
        <div style={{display:"flex",alignItems:"center",gap:"8px",padding:"9px 2px"}}>
          <span style={{width:"2px",height:"22px",background:C.bord,flexShrink:0}}/>
          <input value={newLabel} onChange={e=>setNewLabel(e.target.value)} onKeyDown={e=>{ if(e.key==="Enter") addNew(); }}
            placeholder={scope?"Add a daily…":"Add a daily: anything you want to do today…"} aria-label="Add a daily"
            style={{flex:1,minWidth:0,background:"none",border:"none",outline:"none",padding:"6px 0",...body("14px",C.cream)}}/>
          {newLabel.trim() && <button onClick={addNew} style={{...chip(true),flexShrink:0}}>ADD</button>}
        </div>
      </div>
      </>)}
      {period==="day" && suggestions.length>0 && (
        <div style={{marginTop:"12px"}}>
          <div style={{...dsp("8px",C.dim,400,"0.18em"),marginBottom:"7px"}}>SUGGESTED</div>
          <div style={{display:"flex",gap:"6px",flexWrap:"wrap"}}>
            {suggestions.map(sg=>(
              <button key={sg.key} onClick={()=>upd(ds=>[...ds,{id:newDailyId(),...sg.make()}])}
                style={{padding:"6px 10px",borderRadius:"14px",cursor:"pointer",background:"none",border:`0.5px solid ${sg.color}88`,...body("12px",C.muted)}}>
                {sg.text} <span style={{color:sg.color}}>＋</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function QuestTab({ onAddCategoryItem=()=>{}, completedChapters, onCompleteChapter, onToggleChapter=()=>{}, hasAnchored, sessions=[], chaptersRead=[], onMarkRead, libReadAt={}, pins=[], chStats={}, onOpenAnchor=()=>{}, onGoToLib=()=>{},
  classGateOpen=false, classState=null, onChooseClass=()=>{}, trialComplete=()=>false, onOpenClassQuest=()=>{}, devMode=false, onDevSkipTrial=()=>{},
  actCollapsed={}, setActCollapsed=()=>{}, classCollapsed=false, setClassCollapsed=()=>{},
  chantGateOpen=false, chantUnlocked=false, setOpenChantQuest=()=>{}, activities=[], jEnt=[], onAcknowledgeTrial=()=>{},
  showActComplete=false, setShowActComplete=()=>{},
  way=null, onWayChange=()=>{}, onOpenReflection=()=>{}, onAwardWayXP=()=>{}, onOpenMyPath=()=>{}, lineReq=null, setClassState=()=>{},
  onQuickLog=()=>null, onUndoLog=()=>{}, onStartDaily=()=>{} }){
  const [view,setView]               = useState("overview");
  /* Act I reads only real, timed sessions; quick logs from Daily don't count. */
  const realSessions = useMemo(()=>sessions.filter(s=>!s.logged),[sessions]);
  const [questLine,setQuestLine]     = useState(()=>(completedChapters.includes(ACT1_FINAL_CHAPTER) && ((classState?.dailies||[]).length>0 || storyForged(way) || (classState?.chosenClasses||[]).some(c=>trialComplete(c)))) ? "daily" : (storyForged(way) || !completedChapters.includes(FORGE_AFTER_CHAPTER))?"path":"forge"); // "forge" | "chant" | "path" (Presence + the classes)
  const [openClasses,setOpenClasses] = useState(()=>classState?.activeClass ? {[classState.activeClass]:true} : {}); // class accordions in the Class tab; the active class starts open
  /* A newly active class opens, so its next step is in view */
  useEffect(()=>{ const ac=classState?.activeClass; if(ac) setOpenClasses(p=>p[ac]?p:{...p,[ac]:true}); },[classState?.activeClass]);
  useEffect(()=>{
    if(lineReq?.line){
      setQuestLine(lineReq.line); setView("overview");
      if(lineReq.line==="daily"){
        if(lineReq.classId) setTimeout(()=>{ try{ document.getElementById("daily-sec-"+lineReq.classId)?.scrollIntoView({block:"start",behavior:"smooth"}); }catch(e){} },120);
      } else if(lineReq.classId){
        setOpenClasses({[lineReq.classId]:true, ...(lineReq.classId!=="presence"?{presence:false}:{})});
        setTimeout(()=>{ try{ document.getElementById("class-sec-"+lineReq.classId)?.scrollIntoView({block:"start",behavior:"smooth"}); }catch(e){} },120);
      }
    }
  },[lineReq]);
  const [autoSurfaced,setAutoSurfaced] = useState({}); // {chant:true, path:true} once auto-shown
  const [viewingChoice,setViewingChoice] = useState(false); // browsing path choice even with one active
  const lpTimerRef = useRef(null);
  const lpFiredRef = useRef(false);
  const [readingN,setReadingN]       = useState(null);

  const [emberPulse,setEmberPulse] = useState(0); // veiled-anvil tap feedback

  /* Auto-surface a newly-available questline in the switcher (once each).
     An unforged story outranks them: the Forge stays in front until done. */
  useEffect(()=>{
    if(!storyForged(way)) return;
    const pNew = false; // paths are chosen on the Cultivate map
    const cNew = chantGateOpen && !chantUnlocked;
    if(pNew && !autoSurfaced.path){
      setQuestLine("path"); setAutoSurfaced(p=>({...p,path:true}));
    } else if(cNew && !autoSurfaced.chant && !autoSurfaced.path){
      setQuestLine("chant"); setAutoSurfaced(p=>({...p,chant:true}));
    }
  },[classGateOpen, chantGateOpen, chantUnlocked, classState, autoSurfaced, way]);

  /* Voice drops out of the switcher the moment it's unlocked — if the player
     is currently looking at it, return them to Main rather than stranding them. */
  useEffect(()=>{
    if(questLine==="chant" && chantUnlocked) setQuestLine("path");
  },[chantUnlocked, questLine]);
  const [scene,setScene]             = useState(0);
  const [paraPage,setParaPage]       = useState(0);
  const [fade,setFade]               = useState(true);
  const [onQuestScreen,setOnQuestScreen] = useState(false);
  const [skyDrift,setSkyDrift]       = useState(0); // 0..3.5 day-cycle position for ch.1 backdrop

  // One-way night→dawn ramp for the mountain backdrop, then hold at full dawn
  useEffect(()=>{
    if(view!=="read") return;
    setSkyDrift(0); // restart ramp when opening a chapter
    let raf, start=null;
    const RAMP=20000; // ms to reach full dawn
    const tick=(t)=>{
      if(start==null) start=t;
      const phase=Math.min((t-start)/RAMP, 1);     // 0..1, then holds
      const eased=1-Math.pow(1-phase, 2);           // ease-out
      setSkyDrift(eased*3.5);                        // all the way to full dawn
      if(phase<1) raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(raf);
  },[view,readingN]);

  const getState = n => {
    if(completedChapters.includes(n)) return "complete";
    if(n===1||completedChapters.includes(n-1)) return "active";
    return "locked";
  };

  const readDone  = n => chaptersRead.includes(n) || completedChapters.includes(n);
  const reflDone  = (refId) => jEnt.some(e=>e.tag==="reflection" && e.refId===refId);
  const reflsDone = n => {
    const req = CHAPTER_REQUIREMENTS[n];
    if(!req || !req.reflections) return true;
    return req.reflections.every(r=>reflDone(r.refId));
  };
  const pracDone  = n => {
    const req = CHAPTER_REQUIREMENTS[n];
    if(!req || req.autoComplete) return true;
    if(!req.practice) return true;
    if(req.libRequired && !req.libRequired.every(id=>libReadAt[id]!==undefined)) return false;
    return req.practice.check(realSessions, libReadAt, pins, chStats, jEnt, way, classState);
  };
  const questComplete = n => {
    const req = CHAPTER_REQUIREMENTS[n];
    if(!req || req.autoComplete) return true;
    return readDone(n) && pracDone(n) && reflsDone(n);
  };

  const fadeGo = fn => { setFade(false); setTimeout(()=>{ fn(); setFade(true); }, 600); };

  /* Act I's final chapter completing takes over the whole tab, regardless of
     whatever view/phase would otherwise be showing — this check comes after
     all hooks above (React's rules require that) but before any of the
     normal view branching below. */
  if(showActComplete){
    return <ActCompleteScreen act={showActComplete===2?2:1} onContinue={()=>{ setShowActComplete(false); setView("overview"); }}/>;
  }

  const openChapter = n => {
    const alreadyRead = readDone(n);
    setReadingN(n); setScene(0); setParaPage(0); setOnQuestScreen(alreadyRead); setFade(true); setView("read");
  };

  const advance = () => {
    const scenes = CHAPTER_SCENES[readingN]||[];
    const body = scenes[scene]?.body||[];
    const pp = scenes[scene]?.perPage || 2;
    const totalParaPages = Math.ceil(body.length/pp);
    if(paraPage < totalParaPages-1){
      fadeGo(()=>setParaPage(p=>p+1));
    } else if(scene < scenes.length-1){
      fadeGo(()=>{ setScene(s=>s+1); setParaPage(0); });
    } else {
      fadeGo(()=>{ setOnQuestScreen(true); if(onMarkRead) onMarkRead(readingN); });
    }
  };

  /* ── READER ── */
  if(view==="read"){
    const scenes  = CHAPTER_SCENES[readingN]||[];
    const meta    = CHAPTER_META.find(c=>c.n===readingN);
    const quest   = CHAPTER_QUESTS[readingN];
    const qDone   = questComplete(readingN);
    const chState = getState(readingN);
    const isAlreadyComplete = chState==="complete";
    const mood    = CHAPTER_MOODS[readingN]||DEFAULT_MOOD;
    const WISPS   = [{top:"12%",w:140,h:5,d:9,del:0},{top:"31%",w:90,h:4,d:12,del:3},{top:"54%",w:160,h:6,d:8,del:5},{top:"73%",w:110,h:4,d:14,del:1}];

    return (
      <div style={{position:"fixed",top:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:"430px",height:"calc(100dvh - 64px - env(safe-area-inset-bottom))",zIndex:250,display:"flex",flexDirection:"column",background:"#08090f",overflow:"hidden"}}>

        {/* Chapter 1 — mountain backdrop, continuous with the intro */}
        {/* Mountain backdrop — all chapters, tinted to the chapter's mood */}
        <div style={{position:"absolute",inset:0,zIndex:0,overflow:"hidden",pointerEvents:"none"}}>
          <MorningScene progOverride={skyDrift}/>
          {/* mood tint — colors the scene to match each chapter */}
          <div style={{position:"absolute",inset:0,background:mood.accent,mixBlendMode:"color",opacity:0.45}}/>
          {/* darkening gradient so text stays readable */}
          <div style={{position:"absolute",inset:0,background:`linear-gradient(170deg,${mood.bg1}44,${mood.bg2}aa 65%,${mood.bg1}ee)`}}/>
        </div>

        {/* Ambient wisps */}
        {WISPS.map((w,i)=>(
          <div key={i} style={{position:"absolute",top:w.top,left:0,width:`${w.w}px`,height:`${w.h}px`,
            borderRadius:"50%",background:mood.wisp,filter:"blur(5px)",
            animation:`wispDrift ${w.d}s linear ${w.del}s infinite`,pointerEvents:"none",zIndex:0}}/>
        ))}

        {/* Header */}
        <div style={{position:"relative",zIndex:2,padding:"14px 20px 8px",display:"flex",alignItems:"center",gap:"12px"}}>
          <button onClick={()=>{setView("overview");setScene(0);setOnQuestScreen(false);}} style={{background:"none",border:"none",color:`${mood.accent}99`,cursor:"pointer",fontSize:"18px",padding:0}}>←</button>
          <span style={{...dsp("9px",`${mood.accent}88`,400,"0.18em")}}>{meta?.act} · CHAPTER {readingN}</span>
          {isAlreadyComplete && <span style={{...body("11px",SC.sage),marginLeft:"auto",fontStyle:"italic"}}>✓ Complete</span>}
        </div>

        <div style={{position:"relative",zIndex:2,flex:1,padding:"8px 26px 0",overflowY:"auto",opacity:fade?1:0,transition:"opacity 0.5s ease"}}>
          {!onQuestScreen ? (
            <>
              <div style={{position:"relative",zIndex:1}}>
              <div style={{...dsp("10px",mood.accent,400,"0.22em"),marginBottom:"20px"}}>{scenes[scene]?.label?.toUpperCase()}</div>
              {(()=>{ const pp=scenes[scene]?.perPage||2; return (scenes[scene]?.body||[]).slice(paraPage*pp, paraPage*pp+pp).map((p,i)=>(
                <p key={`${scene}-${paraPage}-${i}`}
                   style={{...body("15px",SC.cream),lineHeight:"1.95",marginBottom:"16px",fontStyle:"italic",
                     animation:`fadeRise 0.7s ease ${i*0.18}s both`}}>{p}</p>
              )); })()}
              </div>
            </>
          ) : (
            /* Quest screen */
            <div>
              <div style={{...dsp("9px",SC.gold,400,"0.22em"),marginBottom:"6px"}}>CHAPTER {readingN} QUEST</div>
              <div style={{...dsp("14px",SC.cream,400,"0.08em"),marginBottom:"6px"}}>"{quest?.label}"</div>
              <div style={{...body("13px",SC.muted),fontStyle:"italic",lineHeight:"1.6",marginBottom:"24px"}}>{quest?.desc}</div>

              {(()=>{
                const req=CHAPTER_REQUIREMENTS[readingN];
                if(!req||req.autoComplete) return null;
                const rDone=readDone(readingN);
                const qualSessions=realSessions.filter(s=>s.xp>0).length;

                /* Chapter 2: show anchor sub-quests */
                if(req.subQuests && readingN===2){
                  return (
                    <div style={{marginBottom:"20px"}}>
                      {/* Story gate — clickable to re-read */}
                      <button onClick={()=>{setOnQuestScreen(false);setScene(0);setParaPage(0);}} style={{width:"100%",display:"flex",alignItems:"center",gap:"10px",padding:"10px 14px",background:SC.surf,border:`0.5px solid ${rDone?SC.sageB:SC.bord}`,borderRadius:"6px",marginBottom:"8px",cursor:"pointer",textAlign:"left"}}>
                        <div style={{width:"22px",height:"22px",borderRadius:"50%",flexShrink:0,background:rDone?"rgba(163,192,137,0.12)":"transparent",border:`1px solid ${rDone?SC.sageB:SC.dim}`,display:"flex",alignItems:"center",justifyContent:"center"}}>
                          {rDone?<span style={{color:SC.sageB,fontSize:"11px"}}>✓</span>:<span style={{color:SC.dim,fontSize:"9px"}}>i</span>}
                        </div>
                        <div style={{flex:1,...body("12px",rDone?SC.cream:SC.muted)}}>Read the chapter</div>
                        {rDone&&<span style={{...body("10px",SC.dim)}}>re-read →</span>}
                      </button>
                      {/* Anchor sub-quests */}
                      {ANCHOR_SUBQUESTS.map((sq,i)=>{
                        const sc=AC(STAT_COLORS[sq.sc])||SC.sageB;
                        const isRead=libReadAt[sq.libId]!==undefined;
                        const isPrac=isRead&&qualSessions>libReadAt[sq.libId];
                        const isDone=isRead&&isPrac;
                        const isActive=rDone&&(i===0||ANCHOR_SUBQUESTS.slice(0,i).every(prev=>{const pr=libReadAt[prev.libId]; return pr!==undefined&&qualSessions>pr;}));
                        return (
                          <div key={sq.id} style={{padding:"11px 14px",background:isDone?"rgba(163,192,137,0.04)":isActive?SC.surf:"transparent",border:`0.5px solid ${isDone?SC.sageB:isActive?SC.bord:SC.bord}`,borderRadius:"6px",marginBottom:"6px",opacity:(!rDone&&i>0)||(!isActive&&!isDone)?0.4:1}}>
                            <div style={{display:"flex",alignItems:"center",gap:"8px",marginBottom:isActive&&!isDone?"8px":"0"}}>
                              <div style={{width:"6px",height:"6px",borderRadius:"50%",background:isDone?SC.sageB:isActive?sc:SC.dim,flexShrink:0}}/>
                              <div style={{flex:1}}>
                                <span style={{...dsp("10px",isDone?SC.sageB:isActive?SC.cream:SC.muted,400,"0.1em")}}>{sq.label}</span>
                                <span style={{...body("10px",SC.dim),marginLeft:"6px"}}>{sq.hint}</span>
                              </div>
                              {isDone&&<span style={{color:SC.sageB,fontSize:"11px"}}>✓</span>}
                            </div>
                            {isActive&&!isDone&&(
                              <div style={{display:"flex",gap:"8px",paddingLeft:"14px"}}>
                                <button onClick={()=>onGoToLib(sq.libId)} style={{display:"flex",alignItems:"center",gap:"5px",background:isRead?"rgba(163,192,137,0.08)":"transparent",border:`0.5px solid ${isRead?SC.sageB:SC.bord}`,borderRadius:"4px",padding:"4px 8px",cursor:"pointer"}}>
                                  <span style={{fontSize:"9px",color:isRead?SC.sageB:SC.dim}}>{isRead?"✓":"○"}</span>
                                  <span style={{...body("10px",isRead?SC.sageB:SC.muted)}}>Read in Library</span>
                                </button>
                                <button onClick={()=>onOpenAnchor("sitting")} style={{display:"flex",alignItems:"center",gap:"5px",background:isPrac?"rgba(163,192,137,0.08)":"transparent",border:`0.5px solid ${isPrac?SC.sageB:SC.bord}`,borderRadius:"4px",padding:"4px 8px",cursor:"pointer"}}>
                                  <span style={{fontSize:"9px",color:isPrac?SC.sageB:SC.dim}}>{isPrac?"✓":"○"}</span>
                                  <span style={{...body("10px",isPrac?SC.sageB:SC.muted)}}>Practice once</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {/* Into the Day: the anchors off the cushion, once; this adds the anchor daily */}
                      {(()=>{
                        const threeDone = rDone && ANCHOR_SUBQUESTS.every(sq=>{const pr=libReadAt[sq.libId]; return pr!==undefined&&qualSessions>pr;});
                        const done = anchorStepDone(classState);
                        return (
                          <div style={{padding:"11px 14px",background:done?"rgba(163,192,137,0.04)":threeDone?SC.surf:"transparent",border:`0.5px solid ${done?SC.sageB:SC.bord}`,borderRadius:"6px",marginBottom:"6px"}}>
                            <div style={{display:"flex",alignItems:"center",gap:"8px",marginBottom:threeDone&&!done?"8px":"0"}}>
                              <div style={{width:"6px",height:"6px",borderRadius:"50%",background:done?SC.sageB:threeDone?SC.gold:SC.dim,flexShrink:0}}/>
                              <div style={{flex:1}}>
                                <span style={{...dsp("10px",done?SC.sageB:threeDone?SC.cream:SC.muted,400,"0.1em")}}>Into the Day</span>
                                <span style={{...body("10px",SC.dim),marginLeft:"6px"}}>Off the cushion</span>
                              </div>
                              {done&&<span style={{color:SC.sageB,fontSize:"11px"}}>✓</span>}
                            </div>
                            {threeDone&&!done&&(
                              <div style={{paddingLeft:"14px"}}>
                                <div style={{...body("12px",SC.muted),lineHeight:1.55,marginBottom:"8px"}}>The anchors are not only for practice. In an ordinary moment, walking, waiting, working: align, relax, breathe. Then mark it.</div>
                                <button onClick={()=>{ checkFeedback(); setClassState(cs=>markAnchorReturn(cs)); }} style={{display:"flex",alignItems:"center",gap:"5px",background:"transparent",border:`0.5px solid ${SC.bord}`,borderRadius:"4px",padding:"5px 10px",cursor:"pointer"}}>
                                  <span style={{fontSize:"9px",color:SC.dim}}>○</span>
                                  <span style={{...body("10px",SC.muted)}}>I came back to them</span>
                                </button>
                              </div>
                            )}
                            {done&&<div style={{...body("10px",SC.dim),fontStyle:"italic",paddingLeft:"14px",marginTop:"4px"}}>They're on your Daily now: Align, Relax and Breathe, as often as you like.</div>}
                          </div>
                        );
                      })()}
                      {!rDone&&<div style={{...body("11px",SC.dim),fontStyle:"italic",marginTop:"6px",textAlign:"center"}}>Read the chapter above to begin.</div>}
                    </div>
                  );
                }

                /* Generic gates for other chapters */
                const pDone=pracDone(readingN);
                const libReqs = req.libRequired||[];
                return (
                  <div style={{background:SC.surf,border:`0.5px solid ${SC.bord}`,borderRadius:"8px",padding:"14px 16px",marginBottom:"20px",display:"flex",flexDirection:"column",gap:"10px"}}>
                    {/* Read gate — clickable to re-read */}
                    <button onClick={()=>{setOnQuestScreen(false);setScene(0);setParaPage(0);}} style={{display:"flex",alignItems:"center",gap:"12px",background:"none",border:"none",cursor:"pointer",textAlign:"left",padding:0}}>
                      <div style={{width:"28px",height:"28px",borderRadius:"50%",flexShrink:0,background:rDone?"rgba(163,192,137,0.12)":"transparent",border:`1px solid ${rDone?SC.sageB:SC.dim}`,display:"flex",alignItems:"center",justifyContent:"center"}}>
                        {rDone?<span style={{color:SC.sageB,fontSize:"13px"}}>✓</span>:<span style={{color:SC.dim,fontSize:"11px"}}>i</span>}
                      </div>
                      <div style={{flex:1}}><div style={{...body("13px",rDone?SC.cream:SC.muted)}}>Read the chapter</div></div>
                      {rDone&&<span style={{...body("10px",SC.dim),paddingRight:"4px"}}>re-read →</span>}
                    </button>
                    {libReqs.map(id=>{
                      const e=LIBRARY_ENTRIES.find(x=>x.id===id);
                      const done=libReadAt[id]!==undefined;
                      return (
                        <button key={id} onClick={()=>{if(rDone)onGoToLib(id);}} style={{display:"flex",alignItems:"center",gap:"12px",opacity:rDone?1:0.4,background:"none",border:"none",cursor:rDone?"pointer":"default",textAlign:"left",padding:0}}>
                          <div style={{width:"28px",height:"28px",borderRadius:"50%",flexShrink:0,background:done?"rgba(163,192,137,0.12)":"transparent",border:`1px solid ${done?SC.sageB:SC.dim}`,display:"flex",alignItems:"center",justifyContent:"center"}}>
                            {done?<span style={{color:SC.sageB,fontSize:"13px"}}>✓</span>:<span style={{color:SC.dim,fontSize:"10px"}}>↗</span>}
                          </div>
                          <div>
                            <div style={{...body("13px",done?SC.cream:SC.muted)}}>Read: {e?.title||id}</div>
                            {!done&&rDone&&<div style={{...body("10px",SC.dim),fontStyle:"italic"}}>Tap to open in Library →</div>}
                          </div>
                        </button>
                      );
                    })}
                    {/* ── Act II guided reflections — journal entries with a refId.
                        Sequential: each unlocks when the previous is written. ── */}
                    {(req.reflections||[]).map((r,ri)=>{
                      const done = reflDone(r.refId);
                      const prevDone = ri===0 || reflDone(req.reflections[ri-1].refId);
                      const active = rDone && prevDone && !done;
                      return (
                        <button key={r.refId} onClick={()=>{if(active)onOpenReflection({prompt:r.prompt, refId:r.refId, label:r.label});}}
                          style={{display:"flex",alignItems:"flex-start",gap:"12px",opacity:(rDone&&prevDone)||done?1:0.4,background:"none",border:"none",cursor:active?"pointer":"default",textAlign:"left",padding:0,width:"100%"}}>
                          <div style={{width:"28px",height:"28px",borderRadius:"50%",flexShrink:0,background:done?"rgba(163,192,137,0.12)":"transparent",border:`1px solid ${done?SC.sageB:SC.dim}`,display:"flex",alignItems:"center",justifyContent:"center"}}>
                            {done?<span style={{color:SC.sageB,fontSize:"13px"}}>✓</span>:<span style={{color:SC.dim,fontSize:"11px"}}>✎</span>}
                          </div>
                          <div style={{flex:1}}>
                            <div style={{...body("13px",done?SC.cream:SC.muted)}}>{r.label}</div>
                            {active&&<div style={{...body("10px",SC.dim),fontStyle:"italic"}}>Tap to write in Journal →</div>}
                          </div>
                        </button>
                      );
                    })}
                    {/* ── Ch.12 — the Forge gate: the chapter completes at the anvil ── */}
                    {req.forgeGate && (
                      <button onClick={()=>{if(rDone){setQuestLine("forge");setView("overview");}}}
                        style={{display:"flex",alignItems:"center",gap:"12px",opacity:rDone?1:0.4,background:"none",border:"none",cursor:rDone?"pointer":"default",textAlign:"left",padding:0,width:"100%"}}>
                        <div style={{width:"28px",height:"28px",borderRadius:"50%",flexShrink:0,background:pDone?"rgba(163,192,137,0.12)":"transparent",border:`1px solid ${pDone?"#d8783c":SC.dim}`,display:"flex",alignItems:"center",justifyContent:"center"}}>
                          {pDone?<span style={{color:SC.sageB,fontSize:"13px"}}>✓</span>:<AnvilIcon size={13} color={rDone?"#d8783c":SC.dim}/>}
                        </div>
                        <div style={{flex:1}}>
                          <div style={{...body("13px",pDone?SC.cream:SC.muted)}}>{req.practice?.desc}</div>
                          {!pDone&&rDone&&<div style={{...body("10px","#d8783c"),fontStyle:"italic"}}>Go to the Forge →</div>}
                        </div>
                      </button>
                    )}
                    {req.practice?.subChecks ? (
                      req.practice.subChecks.map(sc=>{
                        const hasLand=(s,ids)=>{ const l=Array.isArray(s.awarenessLanding)?s.awarenessLanding:(s.awarenessLanding?[s.awarenessLanding]:[]); return ids.some(id=>l.includes(id)); };
                        const done = sc.key
                          ? (chStats[sc.key]||0)>=sc.xpTarget
                          : sc.centers
                          ? realSessions.some(s=>hasLand(s,sc.centers)&&(s.elapsed||0)>=300)
                          : sc.center
                          ? realSessions.some(s=>hasLand(s,[sc.center])&&(s.elapsed||0)>=300)
                          : realSessions.some(s=>s.typeId===sc.typeId&&(s.elapsed||0)>=300);
                        const statColor = sc.key ? (STAT_COLORS[sc.key]||SC.sageB) : SC.sageB;
                        const xp = sc.key ? Math.min(chStats[sc.key]||0, sc.xpTarget) : 0;
                        return (
                          <button key={sc.key||sc.center||sc.typeId}
                            onClick={()=>{if(rDone&&!sc.key)onOpenAnchor(sc.anchorType||"sitting");}}
                            style={{display:"flex",alignItems:"center",gap:"12px",opacity:rDone?1:0.4,background:"none",border:"none",cursor:rDone&&!sc.key?"pointer":"default",textAlign:"left",padding:0,width:"100%"}}>
                            <div style={{width:"28px",height:"28px",borderRadius:"50%",flexShrink:0,background:done?"rgba(163,192,137,0.12)":"transparent",border:`1px solid ${done?SC.sageB:SC.dim}`,display:"flex",alignItems:"center",justifyContent:"center"}}>
                              {done?<span style={{color:SC.sageB,fontSize:"13px"}}>✓</span>:<PresenceMark size={12} color={SC.dim} sw={1}/>}
                            </div>
                            <div style={{flex:1}}>
                              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                                <div style={{...body("13px",done?SC.cream:SC.muted)}}>{sc.label}</div>
                                {sc.key&&<div style={{...dsp("10px",done?SC.sageB:SC.muted,400,"0.06em")}}>{Math.min(chStats[sc.key]||0,sc.xpTarget)}/{sc.xpTarget} XP</div>}
                              </div>
                              {sc.key&&!done&&rDone&&(
                                <div style={{marginTop:"4px",height:"3px",background:INK(0.08),borderRadius:"2px",overflow:"hidden"}}>
                                  <div style={{height:"100%",width:`${Math.min(100,((chStats[sc.key]||0)/sc.xpTarget)*100)}%`,background:statColor,borderRadius:"2px",transition:"width 0.4s"}}/>
                                </div>
                              )}
                              {!sc.key&&!done&&rDone&&<div style={{...body("10px",SC.dim),fontStyle:"italic"}}>Tap to open Anchor →</div>}
                            </div>
                          </button>
                        );
                      })
                    ) : (req.practice && !req.forgeGate) ? (
                    <button onClick={()=>{if(rDone)onOpenAnchor(readingN===9?"standing":"sitting");}} style={{display:"flex",alignItems:"center",gap:"12px",opacity:rDone?1:0.4,background:"none",border:"none",cursor:rDone?"pointer":"default",textAlign:"left",padding:0}}>
                      <div style={{width:"28px",height:"28px",borderRadius:"50%",flexShrink:0,background:pDone?"rgba(163,192,137,0.12)":"transparent",border:`1px solid ${pDone?SC.sageB:SC.dim}`,display:"flex",alignItems:"center",justifyContent:"center"}}>
                        {pDone?<span style={{color:SC.sageB,fontSize:"13px"}}>✓</span>:<PresenceMark size={12} color={SC.dim} sw={1}/>}
                      </div>
                      <div>
                        <div style={{...body("13px",pDone?SC.cream:SC.muted)}}>{req.practice?.desc||""}</div>
                        {!pDone&&rDone&&<div style={{...body("10px",SC.dim),fontStyle:"italic"}}>Tap to open Anchor →</div>}
                      </div>
                    </button>
                    ) : null}
                  </div>
                );
              })()}

              {/* ── Invitations — honor-system practices, never gating ── */}
              {(CHAPTER_REQUIREMENTS[readingN]?.invitations||[]).length>0 && (
                <div style={{marginBottom:"20px"}}>
                  <div style={{...dsp("9px",SC.muted,400,"0.2em"),marginBottom:"8px"}}>INVITATIONS</div>
                  {(CHAPTER_REQUIREMENTS[readingN]?.invitations||[]).map((iv,i)=>(
                    <div key={i} style={{padding:"9px 12px",background:INK(0.02),border:`0.5px solid ${SC.bord}`,borderRadius:"6px",marginBottom:"6px"}}>
                      <div style={{...dsp("10px",SC.cream,400,"0.08em"),marginBottom:"3px"}}>{iv.t}</div>
                      <div style={{...body("11px",SC.muted),fontStyle:"italic",lineHeight:"1.6"}}>{iv.d}</div>
                    </div>
                  ))}
                </div>
              )}

              {isAlreadyComplete ? (
                <button onClick={()=>setView("overview")} style={{width:"100%",padding:"13px",background:"transparent",border:`0.5px solid ${SC.bord}`,cursor:"pointer",borderRadius:"6px",...dsp("11px",SC.muted,400,"0.18em")}}>BACK TO QUEST MAP</button>
              ) : qDone ? (
                <button onClick={()=>{ onCompleteChapter(readingN); if(readingN===ACT1_FINAL_CHAPTER) setShowActComplete(1); else if(readingN===ACT2_FINAL_CHAPTER) setShowActComplete(2); else setView("overview"); }} style={{width:"100%",padding:"13px",background:"linear-gradient(rgba(201,168,76,0.18),rgba(201,168,76,0.07))",border:`0.5px solid ${SC.gold}`,cursor:"pointer",borderRadius:"6px",...dsp("11px",SC.goldB,400,"0.18em")}}>
                  COMPLETE CHAPTER {readingN} ↑
                </button>
              ) : (
                <button onClick={()=>setView("overview")} style={{width:"100%",padding:"13px",background:"transparent",border:`0.5px solid ${SC.bord}`,cursor:"pointer",borderRadius:"6px",...dsp("11px",SC.dim,400,"0.18em")}}>RETURN · QUEST AWAITS</button>
              )}
            </div>
          )}
        </div>

        {/* Pinned bottom bar — only in narrative mode */}
        {!onQuestScreen && (
          <div style={{position:"relative",zIndex:2,padding:"12px 26px 40px",background:`linear-gradient(transparent,${mood.bg1}ee 30%)`,flexShrink:0}}>
            <div style={{display:"flex",gap:"6px",justifyContent:"center",marginBottom:"14px"}}>
              {scenes.flatMap((sc,si)=>
                Array.from({length:Math.ceil((sc.body?.length||1)/(sc.perPage||2))},(_,pi)=>{
                  const active = si===scene && pi===paraPage;
                  const past   = si<scene || (si===scene && pi<paraPage);
                  return <div key={`${si}-${pi}`} style={{width:active?"16px":"5px",height:"5px",borderRadius:"3px",background:active?SC.gold:past?SC.sage:SC.bord,transition:"all .3s"}}/>;
                })
              )}
            </div>
            <button onClick={advance} style={{width:"100%",padding:"13px",background:"rgba(163,192,137,0.1)",border:`0.5px solid ${SC.sageB}`,cursor:"pointer",borderRadius:"6px",...dsp("11px",SC.sageB,400,"0.18em")}}>
              {(scene<scenes.length-1||(scene===scenes.length-1&&paraPage<Math.ceil((scenes[scene]?.body?.length||1)/(scenes[scene]?.perPage||2))-1))?"CONTINUE →":"THE QUEST →"}
            </button>
          </div>
        )}
      </div>
    );
  }

  /* ── OVERVIEW ── */
  /* The Crucible is the only story act now; the old Act II is retired. */
  const crucible = CHAPTER_META.filter(c=>c.act==="ACT I");
  const crucibleDone = crucible.every(c=>completedChapters.includes(c.n));
  const activeN = crucible.find(c=>getState(c.n)==="active")?.n || (crucibleDone ? ACT1_FINAL_CHAPTER : 1);
  const activeMeta = CHAPTER_META.find(c=>c.n===activeN);

  // Switcher entries — Main always present; Voice and Path appear as they unlock.
  const pathActive = classState && classState.activeClass && trialComplete(classState.activeClass);
  const pathNew = classGateOpen && (!classState || !classState.activeClass); // gate open, not yet chosen
  const chantNew = chantGateOpen && !chantUnlocked;
  /* The Forge — the player's own story — comes first, before the Crucible. */
  const forgeNew  = !storyForged(way);
  /* The Forge opens once the player has practised a while (after chapter 3);
     Daily once there is something to keep: a daily, a My Path, or a class past its trial. */
  const forgeOpen = storyForged(way) || completedChapters.includes(FORGE_AFTER_CHAPTER);
  const dailyOpen = (classState?.dailies||[]).length>0 || storyForged(way) || (classState?.chosenClasses||[]).some(c=>trialComplete(c));
  const switcherItems = [
    { id:"daily", label:"Daily", show:dailyOpen, state: "" },
    { id:"path", label:crucibleDone?"Class":"Crucible", show:true, state: "" },
    { id:"forge", label:"Forge", icon:true, show:forgeOpen,
      state: forgeNew ? "new" : "" },
    { id:"chant", label:"Voice", show: chantGateOpen && !chantUnlocked,
      state: chantNew ? "new" : "" },
  ].filter(x=>x.show);

  const heroTitle = questLine==="chant" ? "Voice"
    : questLine==="path" ? (crucibleDone ? "Classes" : "The Crucible")
    : questLine==="daily" ? "Daily"
    : questLine==="forge" ? (storyForged(way) ? way.story.name : "The Forge")
    : "The Crucible";
  const heroSub = questLine==="chant" ? "The oldest practice"
    : questLine==="path" ? (crucibleDone ? "Presence · Crucible complete" : `Presence · Crucible, chapter ${activeN}`)
    : questLine==="daily" ? "Today"
    : questLine==="forge" ? (storyForged(way) ? "The Forge · Your story" : "Your story")
    : crucibleDone ? "The Crucible · Complete" : `The Crucible · Chapter ${activeN}`;

  const crucibleBlock = (<>
        {(()=>{
          /* One collapsible header per Act, not one flat toggle for everything.
             Default (no manual override yet): an act auto-collapses once it's
             fully complete AND isn't the act the player is currently in — so
             starting Act II quietly folds up a finished Act I on its own,
             without ever fighting a choice the player made themselves. */
          const actNames = [...new Set(CHAPTER_META.map(c=>c.act))];
          const actTitles = { "ACT I":"THE CRUCIBLE" };
          const isActCollapsed = (actName) => {
            if(actCollapsed[actName]!==undefined) return actCollapsed[actName];
            const chNums = CHAPTER_META.filter(c=>c.act===actName).map(c=>c.n);
            const actDone = chNums.every(n=>completedChapters.includes(n));
            const activeAct = CHAPTER_META.find(c=>c.n===activeN)?.act;
            return actDone && actName!==activeAct;
          };
          return actNames.map(actName=>{
            if(actName!=="ACT I") return null; // Act II (The Authoring) is retired
            const chaptersInAct = CHAPTER_META.filter(c=>c.act===actName && (devMode || getState(c.n)!=="locked"));
            if(chaptersInAct.length===0) return null; // nothing unlocked in this act yet — don't even show its header
            const collapsed = isActCollapsed(actName);
            return (
              <div key={actName} style={{marginBottom:"6px"}}>
                <button onClick={()=>setActCollapsed(prev=>({...prev,[actName]:!collapsed}))} style={{display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%",background:"none",border:"none",cursor:"pointer",padding:"10px 0 10px"}}>
                  <span style={{...dsp("11px",C.gold,400,"0.16em")}}>{actTitles[actName]||actName}{ACT_CAPSTONES.some(a=>a.label.toUpperCase()===actName && classState?.ascents?.[a.key])&&<span style={{color:C.goldB}}> ▲</span>}</span>
                  <span style={{...body("13px",C.muted),transform:collapsed?"rotate(-90deg)":"none",transition:"transform .2s"}}>▾</span>
                </button>
                {!collapsed && chaptersInAct.map((c,ci)=>{
          const st=getState(c.n);
          const complete=st==="complete";
          const active=st==="active";
          const locked=!active&&!complete;
          const qDone=questComplete(c.n);
          const quest=CHAPTER_QUESTS[c.n];

          // Dev-only: tap a locked chapter to unlock it (complete c.n-1);
          // long-press (550ms) any chapter to toggle its own completion.
          // Completing Chapter 7 this way mirrors the real button — it also
          // triggers the Act-complete cinematic, so dev mode can actually
          // test it without playing through all seven chapters for real.
          const devUnlock = () => { if(!completedChapters.includes(c.n-1)) onCompleteChapter(c.n-1); };
          const devToggleComplete = () => {
            const wasComplete = completedChapters.includes(c.n);
            onToggleChapter(c.n);
            if(c.n===ACT1_FINAL_CHAPTER && !wasComplete) setShowActComplete(1);
            if(c.n===ACT2_FINAL_CHAPTER && !wasComplete) setShowActComplete(2);
          };
          const onPressStart = () => {
            if(!devMode) return;
            lpFiredRef.current=false;
            lpTimerRef.current=setTimeout(()=>{ lpFiredRef.current=true; devToggleComplete(); },550);
          };
          const onPressEnd = () => {
            if(!devMode) return;
            clearTimeout(lpTimerRef.current);
            if(!lpFiredRef.current && locked) devUnlock();
          };

          return (
            <React.Fragment key={c.n}>
            <div style={{display:"flex",gap:"12px"}}>
              <div style={{display:"flex",flexDirection:"column",alignItems:"center",paddingTop:"14px"}}>
                {/* node */}
                <div style={{width:"12px",height:"12px",borderRadius:"50%",flexShrink:0,
                  background:complete?C.gold:active?"transparent":"transparent",
                  border:`1.5px solid ${complete?C.gold:active?C.sageB:C.dim}`,
                  boxShadow:active?`0 0 14px rgba(${C.sageRGB},0.7)`:"none",
                  animation:active?"emberPulse 2.6s ease-in-out infinite":"none",
                  display:"flex",alignItems:"center",justifyContent:"center",
                }}>
                  {complete&&<div style={{width:"5px",height:"5px",borderRadius:"50%",background:C.goldB}}/>}
                </div>
                {ci<chaptersInAct.length-1&&<div style={{width:"1px",flex:1,minHeight:"22px",background:complete?`rgba(201,168,76,0.3)`:C.bord,marginTop:"4px"}}/>}
              </div>

              <div
                onClick={()=>{ if(active||complete) openChapter(c.n); }}
                onMouseDown={devMode?onPressStart:undefined} onMouseUp={devMode?onPressEnd:undefined} onMouseLeave={devMode?()=>clearTimeout(lpTimerRef.current):undefined}
                onTouchStart={devMode?onPressStart:undefined} onTouchEnd={devMode?onPressEnd:undefined}
                style={{flex:1,background:complete?`rgba(${C.goldRGB},0.04)`:active?C.surf:"transparent",border:`${active?1.5:0.5}px solid ${complete?C.goldDim:active?C.sageB:devMode?"rgba(180,100,100,0.4)":C.bord}`,borderRadius:"6px",padding:"11px 14px",cursor:(active||complete||devMode)?"pointer":"default",opacity:active||complete?1:devMode?0.7:0.4,marginBottom:"8px",transition:"all .2s",animation:active?"questGlow 2.6s ease-in-out infinite":"none"}}
              >
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                  <div style={{flex:1}}>
                    <div style={{...dsp("8px",complete?C.gold:active?C.sageB:C.muted,400,"0.16em"),marginBottom:"3px"}}>
                      CHAPTER {c.n} · {complete?"COMPLETE":active?"ACTIVE":"LOCKED"}
                    </div>
                    <div style={{...body("15px",C.cream)}}>{c.title}</div>
                    <div style={{...body("12px",C.muted)}}>{c.sub}</div>
                    {/* Quest status under active chapter */}
                    {active && quest && (
                      <div style={{display:"flex",alignItems:"center",gap:"6px",marginTop:"7px"}}>
                        <div style={{width:"10px",height:"10px",borderRadius:"50%",border:`1px solid ${qDone?C.sageB:C.dim}`,background:qDone?`rgba(${C.sageRGB},0.2)`:"transparent",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
                          {qDone&&<span style={{fontSize:"7px",color:C.sageB,lineHeight:1}}>✓</span>}
                        </div>
                        <span style={{...body("11px",qDone?C.sage:C.dim),fontStyle:"italic"}}>{quest.label}</span>
                      </div>
                    )}
                    {devMode && locked && (
                      <div style={{...body("10px","rgba(180,100,100,0.85)"),fontStyle:"italic",marginTop:"6px",fontFamily:"monospace"}}>DEV · tap to unlock · hold to complete</div>
                    )}
                    {devMode && !locked && (
                      <div style={{...body("10px","rgba(180,100,100,0.85)"),fontStyle:"italic",marginTop:"6px",fontFamily:"monospace"}}>DEV · hold to {complete?"un-complete":"complete"}</div>
                    )}
                  </div>
                  {active&&<span style={{...body("12px",C.sageB),marginLeft:"8px",flexShrink:0}}>{c.n===1?"START HERE →":"Read →"}</span>}
                </div>
              </div>
            </div>
            </React.Fragment>
          );
        })}
              </div>
            );
          });
        })()}
  </>);
  const presenceOpen = openClasses.presence ?? !crucibleDone;
  const presenceSection = (
    <div id="class-sec-presence" style={{marginBottom:"10px",border:`0.5px solid ${presenceOpen?C.gold:C.bord}`,borderRadius:"8px",background:C.surf,overflow:"hidden"}}>
      <button onClick={()=>setOpenClasses(o=>({...o,presence:!presenceOpen}))} aria-expanded={presenceOpen}
        style={{width:"100%",display:"flex",alignItems:"center",gap:"12px",padding:"13px 14px",background:"none",border:"none",cursor:"pointer",textAlign:"left"}}>
        <span style={{width:"9px",height:"9px",borderRadius:"50%",background:C.gold,flexShrink:0}}/>
        <span style={{flex:1}}>
          <span style={{...dsp("12px",C.cream,400,"0.1em"),display:"block"}}>PRESENCE</span>
          <span style={{...body("11px",C.dim),display:"block",marginTop:"2px"}}>{crucibleDone ? "The Crucible · complete" : `The Crucible · chapter ${activeN} of ${crucible.length}`}</span>
        </span>
        <span style={{...body("14px",C.muted),transform:presenceOpen?"rotate(90deg)":"none",transition:"transform 0.2s"}}>›</span>
      </button>
      {presenceOpen && <div style={{padding:"4px 14px 16px"}}>{crucibleBlock}</div>}
    </div>
  );

  return (
    <div>
      <div style={{position:"relative"}}>
        <RidgelineScene h={104}/>
        <div style={{position:"absolute",inset:0,background:`linear-gradient(to bottom, ${PANEL(0)} 35%, ${SC.bg} 100%)`}}/>
        <div style={{position:"absolute",top:"14px",left:"20px"}}>
          <span style={{...dsp("13px",SC.cream,400,"0.16em")}}>QUEST</span>
        </div>
        <div style={{position:"absolute",bottom:"14px",left:"20px",right:"20px"}}>
          <div style={{...dsp("11px",SC.gold,400,"0.18em"),marginBottom:"4px"}}>{heroSub}</div>
          <div style={{...dsp("22px",SC.cream,500,"0.04em"),textShadow:"0 2px 12px rgba(0,0,0,0.6)"}}>{heroTitle}</div>
        </div>
      </div>

      {/* ── Questline switcher ── */}
      {switcherItems.length>1 && (
        <div style={{display:"flex",gap:"8px",padding:"14px 20px 4px",flexWrap:"wrap"}}>
          {switcherItems.map(it=>{
            const sel=questLine===it.id;
            const accent = it.id==="path"&&pathActive ? (AC(CLASS_BY_ID[classState.activeClass]?.accent)||C.sageB)
              : it.id==="forge" ? "#d8783c" : C.sageB;
            /* Forge pill — icon-only. Veiled: dim grey anvil; tap = a single
               ember pulse, no navigation, no words. Lit: warm, selectable. */
            if(it.icon){
              return (
                <button key={it.id}
                  onClick={()=>setQuestLine(it.id)}
                  style={{position:"relative",padding:"7px 12px",borderRadius:"7px",cursor:"pointer",gap:"7px",
                    background:sel?`rgba(${C.goldRGB},0.12)`:C.surf,
                    border:`0.5px solid ${sel?C.gold:C.bord}`,display:"flex",alignItems:"center"}}>
                  <AnvilIcon size={14} color={sel?C.gold:C.muted} spark={sel}/>
                  <span style={{...dsp("10px",sel?C.cream:C.muted,400,"0.08em")}}>{it.label}</span>
                  {it.state==="new" && (
                    <span style={{position:"absolute",top:"-6px",right:"-6px",background:C.gold,color:C.bg,
                      fontSize:"7px",fontFamily:"Cinzel,serif",letterSpacing:"0.1em",padding:"2px 5px",borderRadius:"8px"}}>NEW</span>
                  )}
                </button>
              );
            }
            return (
              <button key={it.id} onClick={()=>setQuestLine(it.id)}
                style={{position:"relative",padding:"7px 14px",borderRadius:"7px",cursor:"pointer",
                  background:sel?`rgba(${C.sageRGB},0.12)`:C.surf,
                  border:`0.5px solid ${sel?accent:C.bord}`,
                  ...dsp("10px",sel?C.cream:C.muted,400,"0.08em")}}>
                {it.label}
                {it.state==="new" && (
                  <span style={{position:"absolute",top:"-6px",right:"-6px",background:C.gold,color:C.bg,
                    fontSize:"7px",fontFamily:"Cinzel,serif",letterSpacing:"0.1em",padding:"2px 5px",borderRadius:"8px"}}>NEW</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div style={{padding:"8px 20px 96px"}}>

        {/* ── VOICE (Chant) — its own questline view ── */}
        {questLine==="chant" && chantGateOpen && (
          <div style={{paddingTop:"4px"}}>
            <div style={{...body("14px",C.muted),lineHeight:"1.6",marginBottom:"20px",fontStyle:"italic"}}>The oldest practice — voice carried into stillness, available in any practice.</div>
            {chantUnlocked ? (
              <div style={{background:INK(0.02),border:`0.5px solid ${C.sageB}44`,borderRadius:"6px",padding:"11px 14px"}}>
                <div style={{...dsp("8px",C.sageB,400,"0.16em"),marginBottom:"3px"}}>COMPLETE</div>
                <div style={{...body("15px",C.cream)}}>{CHANT_QUEST.title}</div>
                <div style={{...body("11px",C.dim),fontStyle:"italic",marginTop:"6px"}}>Chant is yours. Find it under Activities in any practice.</div>
              </div>
            ) : (
              <div onClick={()=>setOpenChantQuest(true)}
                style={{background:C.surf,border:`0.5px solid ${C.sageB}`,borderRadius:"6px",padding:"11px 14px",cursor:"pointer"}}>
                <div style={{...dsp("8px",C.sageB,400,"0.16em"),marginBottom:"3px"}}>ACTIVE</div>
                <div style={{...body("15px",C.cream)}}>{CHANT_QUEST.title}</div>
                <div style={{...body("11px",C.dim),fontStyle:"italic",marginTop:"6px"}}>{CHANT_QUEST.criteria}</div>
              </div>
            )}
          </div>
        )}

        {/* ── CLASS — every active class, each minimized until opened ── */}
        {/* ── DAILY — every daily in one place: your own, Presence, each class ── */}
        {questLine==="daily" && (()=>{
          const vals=(storyForged(way) ? (way.story.values||[]) : []).map(v=>typeof v==="string"?v:(v?.name||v?.label||"")).filter(Boolean);
          return (
            <div style={{paddingTop:"4px"}}>
              <DailyList classState={classState} setClassState={setClassState} sessions={sessions} activities={activities} onAddCategoryItem={onAddCategoryItem}
                values={vals} forged={storyForged(way)} onQuickLog={onQuickLog} onUndoLog={onUndoLog} onStart={onStartDaily}/>
            </div>
          );
        })()}

        {questLine==="path" && (
          <div style={{paddingTop:"4px"}}>
            {presenceSection}
            {!(classGateOpen && classState) ? (
              <div style={{...body("12px",C.dim),fontStyle:"italic",padding:"8px 2px"}}>Classes open when the Crucible is complete.</div>
            ) : ((classState.chosenClasses||[]).length===0 || viewingChoice) ? (
              <ClassChoiceScreen
                onChoose={(cid)=>{ onChooseClass(cid); setViewingChoice(false); setOpenClasses({[cid]:true}); }}
                onReturn={()=>setViewingChoice(false)}
                alreadyChosen={classState.chosenClasses||[]}
                activeClass={classState.activeClass}
                questProgress={classState.questProgress||{}}
                trialComplete={trialComplete}
                mastery={classState.mastery||{}}/>
            ) : (
              <>
                {(classState.chosenClasses||[]).map(cid=>{
                  const cls=CLASS_BY_ID[cid]; if(!cls) return null;
                  const acc=AC(cls.accent)||C.sageB;
                  const open=!!openClasses[cid];
                  const isActive=classState.activeClass===cid;
                  const chain=(QUEST_CHAINS[cid]||[]).filter(isChainQuest);
                  const doneN=chain.filter(q=>classState.questProgress?.[q.id]).length;
                  const trialDone=trialComplete(cid);
                  const bs=classBadgeState(cid, classState);
                  const sub = !trialDone ? "Trial" : `${doneN} / ${chain.length} quests${bs.complete&&bs.level?` · Mastery ${bs.level}`:""}`;
                  const celebrated = !!classState.trialCelebrated?.[cid] || (QUEST_CHAINS[cid]||[]).some(q=>classState.questProgress?.[q.id]);
                  return (
                    <div key={cid} id={"class-sec-"+cid} style={{marginBottom:"10px",border:`0.5px solid ${open?acc:C.bord}`,borderRadius:"8px",background:C.surf,overflow:"hidden"}}>
                      <button onClick={()=>setOpenClasses(o=>({...o,[cid]:!o[cid]}))} aria-expanded={open}
                        style={{width:"100%",display:"flex",alignItems:"center",gap:"12px",padding:"13px 14px",background:"none",border:"none",cursor:"pointer",textAlign:"left"}}>
                        <span style={{width:"9px",height:"9px",borderRadius:"50%",background:acc,flexShrink:0}}/>
                        <span style={{flex:1}}>
                          <span style={{...dsp("12px",C.cream,400,"0.1em"),display:"block"}}>{cls.name.toUpperCase()}</span>
                          <span style={{...body("11px",C.dim),display:"block",marginTop:"2px"}}>{sub}{isActive?" · active":""}</span>
                        </span>
                        <span style={{...body("14px",C.muted),transform:open?"rotate(90deg)":"none",transition:"transform 0.2s"}}>›</span>
                      </button>
                      {open && (
                        <div style={{padding:"4px 14px 16px"}}>
                          {!trialDone ? (
                            isActive ? (
                              <FoundationTrial classId={cid} trialProgress={classState.trialProgress}
                                onOpenTrial={(t)=>onOpenAnchor(t)} devMode={devMode} onDevSkipTrial={onDevSkipTrial}
                                onBackToChoice={()=>setViewingChoice(true)}/>
                            ) : (
                              <button onClick={()=>onChooseClass(cid)}
                                style={{width:"100%",padding:"11px",background:"none",border:`0.5px solid ${acc}`,borderRadius:"6px",cursor:"pointer",...dsp("10px",acc,400,"0.14em")}}>
                                MAKE THIS YOUR ACTIVE PATH
                              </button>
                            )
                          ) : !celebrated ? (
                            <TrialCompleteScreen classId={cid} onContinue={()=>onAcknowledgeTrial(cid)}
                              hasDaily={(classState?.dailies||[]).some(d=>tiedTo(d,cid))} onAddDaily={()=>setClassState(cs=>withStarterDaily(cs, cid))}/>
                          ) : (
                            <ClassQuestSection classId={cid} questProgress={classState.questProgress}
                              inquireAnswered={classState.inquireAnswered} epilogueRevealed={classState.epilogueRevealed}
                              masteryXP={classState.mastery?.[cid]?.xp||0} isActivePath={true}
                              activities={activities} jEnt={jEnt} ascents={classState.ascents||{}}
                              onOpenQuest={(qid)=>onOpenClassQuest(qid, cid)} onOpenLib={onGoToLib}/>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                <button onClick={()=>setViewingChoice(true)} style={{background:"none",border:"none",cursor:"pointer",...body("12px",C.dim),marginTop:"6px",padding:0}}>+ Take another class</button>
              </>
            )}
          </div>
        )}

        {/* ── The Forge — the player-authored questline ── */}
        {questLine==="forge" && (
          <ForgeStoryView way={way} onWayChange={onWayChange} onOpenMyPath={onOpenMyPath}
            hasMineDaily={(classState?.dailies||[]).some(tiedToMine)} onAddMineDaily={()=>setClassState(cs=>withStarterDaily(cs,"mine"))}/>
        )}
      </div>
    </div>
  );
}

/* ─── REVEAL ZONES — real water/forest geometry around anchored places ───
   Zones grow with repeated visits (centroid-averaged center, +50m per return
   within radius+100m, capped at 1km). Geometry is fetched once per zone at a
   generous 1.3km radius so later growth never needs a second network call. */
/* ─── Simple forest rendering helpers — scatter tiny tree glyphs inside a polygon ─── */
function pointInPolygonPx(px, py, poly){
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const xi=poly[i].x, yi=poly[i].y, xj=poly[j].x, yj=poly[j].y;
    if(((yi>py)!==(yj>py)) && (px < (xj-xi)*(py-yi)/((yj-yi)||1e-9)+xi)) inside=!inside;
  }
  return inside;
}
function scatterTreePoints(polyPx, spacing=10, maxTrees=120){
  if(polyPx.length<3) return [];
  const xs=polyPx.map(p=>p.x), ys=polyPx.map(p=>p.y);
  const minX=Math.min(...xs), maxX=Math.max(...xs), minY=Math.min(...ys), maxY=Math.max(...ys);
  const pts=[];
  let row=0;
  for(let y=minY; y<=maxY; y+=spacing){
    let col=0;
    for(let x=minX; x<=maxX; x+=spacing){
      // deterministic jitter (no Math.random) so trees don't reshuffle on re-render
      const jx=x+(((row*7+col*13)%5)-2)*0.9, jy=y+(((row*11+col*3)%5)-2)*0.9;
      if(pointInPolygonPx(jx,jy,polyPx)){ pts.push({x:jx,y:jy}); if(pts.length>=maxTrees) return pts; }
      col++;
    }
    row++;
  }
  return pts;
}
function TreeIcon({cx,cy,color}){
  return (
    <g transform={`translate(${cx},${cy})`} stroke={color} strokeWidth="0.4" strokeLinecap="round" fill="none">
      <line x1="0" y1="-7" x2="0" y2="2"/>
      <line x1="0" y1="-4" x2="1.6" y2="-3"/>
      <line x1="0" y1="-4" x2="-1.6" y2="-3"/>
      <line x1="0" y1="-1" x2="2.6" y2="0"/>
      <line x1="0" y1="-1" x2="-2.6" y2="0"/>
    </g>
  );
}

/* Shared pan/zoom gesture handling — extracted from the local map's existing
   touch/wheel/mouse logic so World view can reuse the exact same mechanics
   rather than duplicating them. Returns [zoom, pan, setZoom, setPan, elRef]. */
function usePanZoom(initialZoom, minZoom=0.3, maxZoom=12, controlled=null){
  const [internalZoom,setInternalZoom]=useState(initialZoom);
  const [internalPan,setInternalPan]=useState({x:0,y:0});
  const zoom = controlled ? controlled.zoom : internalZoom;
  const pan = controlled ? controlled.pan : internalPan;
  const setZoom = controlled ? controlled.setZoom : setInternalZoom;
  const setPan = controlled ? controlled.setPan : setInternalPan;
  /* Live mirrors of zoom/pan, written synchronously on every gesture step so
     a burst of events between renders compounds correctly (and so one
     gesture never has to set state from inside another state updater). */
  const zRef=useRef(zoom), pRef=useRef(pan);
  zRef.current=zoom; pRef.current=pan;
  const elRef=useRef(null);
  useEffect(()=>{
    const el=elRef.current; if(!el) return;
    const apply=(z,p)=>{ zRef.current=z; pRef.current=p; setZoom(z); setPan(p); };
    /* Zoom by `factor` keeping the point under (clientX,clientY) fixed:
       content is translate(pan) scale(zoom) about the container center. */
    const zoomAt=(factor,clientX,clientY)=>{
      const rect=el.getBoundingClientRect();
      const offX=clientX-rect.left-rect.width/2, offY=clientY-rect.top-rect.height/2;
      const z=zRef.current, p=pRef.current;
      const nz=Math.max(minZoom,Math.min(maxZoom,z*factor)), k=nz/z;
      apply(nz,{x:offX*(1-k)+k*p.x, y:offY*(1-k)+k*p.y});
    };
    const movePan=(dx,dy)=>{ const p=pRef.current; apply(zRef.current,{x:p.x+dx,y:p.y+dy}); };
    const onMarker=e=>!!(e.target && e.target.closest && e.target.closest("[data-pz-ignore]"));
    let lastTouch=null, lastPinch=null, isDrag=false, lastMouse=null;
    let tapStart=null, moved=false, lastTap=null;
    const onTouchStart=e=>{
      if(e.touches.length===1){
        lastTouch={x:e.touches[0].clientX,y:e.touches[0].clientY}; lastPinch=null;
        tapStart={...lastTouch,t:Date.now()}; moved=false;
      } else if(e.touches.length===2){
        lastPinch=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
        lastTouch=null; moved=true;
      }
    };
    const onTouchMove=e=>{
      e.preventDefault();
      if(e.touches.length===1&&lastTouch){
        const x=e.touches[0].clientX, y=e.touches[0].clientY;
        if(tapStart && Math.hypot(x-tapStart.x,y-tapStart.y)>8) moved=true;
        movePan(x-lastTouch.x, y-lastTouch.y);
        lastTouch={x,y};
      } else if(e.touches.length===2&&lastPinch!==null){
        const t0=e.touches[0], t1=e.touches[1];
        const d=Math.hypot(t0.clientX-t1.clientX,t0.clientY-t1.clientY);
        zoomAt(d/lastPinch,(t0.clientX+t1.clientX)/2,(t0.clientY+t1.clientY)/2);
        lastPinch=d;
      }
    };
    /* Double-tap zooms in 2.5× where you tapped (one-handed on a phone). */
    const onTouchEnd=e=>{
      if(e.touches.length>0) return;
      if(tapStart && !moved && Date.now()-tapStart.t<300 && !onMarker(e)){
        const now=Date.now();
        if(lastTap && now-lastTap.t<320 && Math.hypot(tapStart.x-lastTap.x,tapStart.y-lastTap.y)<40){
          zoomAt(2.5,tapStart.x,tapStart.y); lastTap=null;
        } else lastTap={x:tapStart.x,y:tapStart.y,t:now};
      }
      tapStart=null;
    };
    /* Wheel / trackpad: proportional to the scroll amount, anchored at the cursor. */
    const onWheel=e=>{
      e.preventDefault();
      const dy=e.deltaMode===1?e.deltaY*16:e.deltaY;
      zoomAt(Math.exp(-Math.max(-300,Math.min(300,dy))*0.0022), e.clientX, e.clientY);
    };
    const onDblClick=e=>{ if(!onMarker(e)) zoomAt(e.shiftKey?0.4:2.5, e.clientX, e.clientY); };
    const onMouseDown=e=>{ isDrag=true; lastMouse={x:e.clientX,y:e.clientY}; };
    const onMouseMove=e=>{ if(!isDrag||!lastMouse) return; movePan(e.clientX-lastMouse.x,e.clientY-lastMouse.y); lastMouse={x:e.clientX,y:e.clientY}; };
    const onMouseUp=()=>{ isDrag=false; lastMouse=null; };
    el.addEventListener('touchstart',onTouchStart,{passive:true});
    el.addEventListener('touchmove',onTouchMove,{passive:false});
    el.addEventListener('touchend',onTouchEnd);
    el.addEventListener('wheel',onWheel,{passive:false});
    el.addEventListener('dblclick',onDblClick);
    el.addEventListener('mousedown',onMouseDown);
    el.addEventListener('mousemove',onMouseMove);
    el.addEventListener('mouseup',onMouseUp);
    el.addEventListener('mouseleave',onMouseUp);
    return ()=>{
      el.removeEventListener('touchstart',onTouchStart);
      el.removeEventListener('touchmove',onTouchMove);
      el.removeEventListener('touchend',onTouchEnd);
      el.removeEventListener('wheel',onWheel);
      el.removeEventListener('dblclick',onDblClick);
      el.removeEventListener('mousedown',onMouseDown);
      el.removeEventListener('mousemove',onMouseMove);
      el.removeEventListener('mouseup',onMouseUp);
      el.removeEventListener('mouseleave',onMouseUp);
    };
  },[]);
  return [zoom,pan,setZoom,setPan,elRef];
}

function haversineM(lat1,lng1,lat2,lng2){
  const R=6371000, toRad=d=>d*Math.PI/180;
  const dLat=toRad(lat2-lat1), dLng=toRad(lng2-lng1);
  const a=Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLng/2)**2;
  return R*2*Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

/* Groups reveal zones into "places" for the world view — anything within
   ~50km of an existing cluster's center joins it, so a normal local area
   (where many small zones naturally form near each other) reads as ONE dot
   on the world map, not a scatter of nearly-overlapping points. Distant trips
   (hundreds/thousands of km away) naturally form their own separate cluster. */
function clusterZones(zones, radiusM=50000){
  const clusters=[];
  zones.forEach(z=>{
    let found=null;
    for(const c of clusters){
      if(haversineM(c.lat,c.lng,z.lat,z.lng) <= radiusM){ found=c; break; }
    }
    if(found){
      found.zones.push(z);
      found.lat=found.zones.reduce((s,zz)=>s+zz.lat,0)/found.zones.length;
      found.lng=found.zones.reduce((s,zz)=>s+zz.lng,0)/found.zones.length;
    } else {
      clusters.push({id:`cluster_${clusters.length}`, lat:z.lat, lng:z.lng, zones:[z]});
    }
  });
  return clusters;
}

/* ─── SUMMITS & REVEAL REACH ───
   Anchoring within SUMMIT_RADIUS_M of a peak makes that zone a summit zone:
   from the top you see further, so it reveals SUMMIT_REVEAL_X × its normal
   radius (900m on a first visit, up to 3km as the zone grows). The base
   z.radius is untouched — it still governs merging and growth — only the
   reveal reach changes. Summit status is permanent. */
const SUMMIT_RADIUS_M = 100;

/* ─── ASCENTS ─────────────────────────────────────────────────────────────
   A bonus on any capstone, class or Act: complete its practice on a real,
   mapped summit. A pinned session within SUMMIT_RADIUS_M of a peak is a
   summit session; it earns the Ascent for every capstone that is active or
   already complete and not yet ascended —
     class capstone: the session used one of that path's skills/Fundamentals
     Act capstone:   any practice, once the Act's final chapter is reached
   Ascents are stored on classState.ascents (questId | "act1" | "act2"), so
   they persist with no new top-level state. Detection is retroactive: peaks
   often load after the session is saved, so pins are matched to peaks
   whenever either changes. */
const ACT_CAPSTONES = [
  { key:"act1", label:"Act I",  chapter:ACT1_FINAL_CHAPTER },
  { key:"act2", label:"Act II", chapter:ACT2_FINAL_CHAPTER },
];
function matchPinsToPeaks(pins, zones){
  const peaks=[], seen=new Set();
  (zones||[]).forEach(z=>(z.peaks||[]).forEach(pk=>{ if(!seen.has(pk.id)){ seen.add(pk.id); peaks.push(pk); } }));
  if(!peaks.length) return null;
  let changed=false;
  const next=(pins||[]).map(pin=>{
    if(pin.peakId || pin.lat==null || pin.lng==null) return pin;
    let best=null, bestD=Infinity;
    peaks.forEach(pk=>{
      if(Math.abs(pk.lat-pin.lat)>0.002) return;
      const d=haversineM(pin.lat,pin.lng,pk.lat,pk.lng);
      if(d<=SUMMIT_RADIUS_M && d<bestD){ bestD=d; best=pk; }
    });
    if(!best) return pin;
    changed=true;
    return {...pin, peakId:best.id, peakName:best.name||"Unnamed summit"};
  });
  return changed ? next : null;
}
/* Distinct days each peak has been ascended (summit sessions), by peak id. */
function peakAscentDays(pins){
  const m={};
  (pins||[]).forEach(p=>{ if(p.peakId){ (m[p.peakId]=m[p.peakId]||new Set()).add(p.date||p.id); } });
  return Object.fromEntries(Object.entries(m).map(([k,v])=>[k,v.size]));
}
const SUMMIT_REVEAL_X = 3;
const zoneRevealR = z => z.radius * (z.summit ? SUMMIT_REVEAL_X : 1);
const zoneFetchR  = z => Math.max(1300, zoneRevealR(z) + 300);
/* Geometry is needed if never fetched, or if the reveal circle (which can
   drift with the centroid, or jump on a summit) now reaches past the area
   that was fetched. Legacy zones have no geoCenter: compare radii only. */
const zoneNeedsGeo = z => !z.fetchedRadius || (z.geoCenter
  ? haversineM(z.geoCenter.lat,z.geoCenter.lng,z.lat,z.lng)+zoneRevealR(z) > z.fetchedRadius
  : zoneRevealR(z) > z.fetchedRadius);

/* How far of a zone the player has already watched being revealed (meters).
   Legacy zones (fetched before ripples existed) count as seen at base radius. */
const zoneSeenR = z => z.seenR ?? ((z.fetchedRadius>0 && !z.geoCenter) ? z.radius : 0);
/* SMIL <animate begin="indefinite"> must be started by hand once mounted.
   A stable module-level ref callback (not an inline arrow) so re-renders —
   e.g. panning mid-ripple — never restart the animation. */
const _smilBegun = new WeakSet();
function beginSmilOnce(el){ if(el && !_smilBegun.has(el)){ _smilBegun.add(el); try{ el.beginElement?.(); }catch(e){} } }
const RIPPLE_MS = (fromM,toM) => Math.round(1800 + Math.min(1600, (toM-fromM)*1.2));

/* One pass of zone upkeep, pure: returns a new array, or null if nothing changed.
   - Legacy zones (fetched before reveal ripples existed) are marked as already
     seen at their base radius, so only genuinely new reach ever ripples.
   - Summits: any geo pin within SUMMIT_RADIUS_M of any known peak marks the
     zone that pin belongs to. Runs whenever peaks or pins change, so a summit
     anchored before its peaks had loaded is still recognised afterwards. */
function maintainZones(zones, pins){
  let changed=false;
  const next=zones.map(z=>{
    if(z.seenR==null && z.fetchedRadius>0 && !z.geoCenter){ changed=true; return {...z, seenR:z.radius}; }
    return z;
  });
  const peaks=[], seen=new Set();
  next.forEach(z=>(z.peaks||[]).forEach(pk=>{ if(!seen.has(pk.id)){ seen.add(pk.id); peaks.push(pk); } }));
  if(peaks.length){
    const add={}; // zoneId -> [peakId]
    pins.forEach(pin=>{
      if(pin.lat==null||pin.lng==null) return;
      peaks.forEach(pk=>{
        if(Math.abs(pk.lat-pin.lat)>0.002) return; // ~220m cheap prefilter
        if(haversineM(pin.lat,pin.lng,pk.lat,pk.lng)>SUMMIT_RADIUS_M) return;
        let home=null, best=Infinity;
        next.forEach(z=>{ const d=haversineM(z.lat,z.lng,pin.lat,pin.lng); if(d<best){best=d;home=z;} });
        if(!home || (home.summitPeaks||[]).includes(pk.id)) return;
        (add[home.id]=add[home.id]||new Set()).add(pk.id);
      });
    });
    if(Object.keys(add).length){
      changed=true;
      for(let i=0;i<next.length;i++){
        const a=add[next[i].id]; if(!a) continue;
        next[i]={...next[i], summit:true, summitPeaks:[...(next[i].summitPeaks||[]), ...a]};
      }
    }
  }
  return changed?next:null;
}

function updateRevealZones(zones, lat, lng){
  let matchedId=null;
  for(const z of zones){
    if(haversineM(z.lat,z.lng,lat,lng) <= z.radius+100){ matchedId=z.id; break; }
  }
  if(matchedId){
    return zones.map(z=>{
      if(z.id!==matchedId) return z;
      const sumLat=z.sumLat+lat, sumLng=z.sumLng+lng, count=z.count+1;
      return {...z, lat:sumLat/count, lng:sumLng/count, sumLat, sumLng, count,
        radius:Math.min(z.radius+50, 1000)};
    });
  }
  const id=`zone_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
  return [...zones, {id, lat, lng, sumLat:lat, sumLng:lng, count:1, radius:300,
    water:[], rivers:[], forest:[], fetchedRadius:0, fetchPending:false}];
}

async function fetchZoneGeometry(lat, lng, radiusM=1300){
  const latD=radiusM/111320, lngD=radiusM/(111320*Math.cos(lat*Math.PI/180));
  const bbox=`${lat-latD},${lng-lngD},${lat+latD},${lng+lngD}`;
  const q=`[out:json][timeout:${radiusM>2000?30:20}];(way["natural"="water"](${bbox});way["natural"="coastline"](${bbox});way["waterway"="river"](${bbox});way["waterway"="stream"](${bbox});way["landuse"="forest"](${bbox});way["natural"="wood"](${bbox}););out geom;`;
  try{
    const res=await fetch("https://overpass-api.de/api/interpreter",{method:"POST",body:"data="+encodeURIComponent(q)});
    if(!res.ok) return null;
    const data=await res.json();
    if(data.remark && /error|timed out|runtime/i.test(data.remark)) return null; // overloaded: answer is incomplete, don't store it
    const water=[], rivers=[], forest=[];
    (data.elements||[]).forEach(el=>{
      if(!el.geometry || el.geometry.some(g=>g.lat==null)) return;
      const coords=el.geometry.map(g=>({lat:g.lat,lng:g.lon}));
      const t=el.tags||{};
      if(t.waterway) rivers.push(coords);
      else if(t.natural==="water"||t.natural==="coastline") water.push(coords);
      else if(t.landuse==="forest"||t.natural==="wood") forest.push(coords);
    });
    return {water, rivers, forest};
  }catch(e){ return null; }
}

/* ─── PEAKS — summits on the horizon ───
   Unlike water/forest (revealed only inside anchored zones), peaks are
   landmarks: you can see a mountain long before you've stood on it. So they
   are fetched at a much wider radius around each zone and drawn anywhere on
   the map. OSM tags: natural=peak / volcano / hill, usually with name + ele.
   Returns [] on "no peaks here" and null on network failure (so the caller
   knows to retry later). */
const PEAK_RADIUS_M = 12000;
const PEAKS_PER_ZONE = 50;
async function fetchZonePeaks(lat, lng, radiusM=PEAK_RADIUS_M){
  const latD=radiusM/111320, lngD=radiusM/(111320*Math.cos(lat*Math.PI/180));
  const bbox=`${lat-latD},${lng-lngD},${lat+latD},${lng+lngD}`;
  const q=`[out:json][timeout:20];(node["natural"="peak"](${bbox});node["natural"="volcano"](${bbox});node["natural"="hill"](${bbox}););out body;`;
  try{
    const res=await fetch("https://overpass-api.de/api/interpreter",{method:"POST",body:"data="+encodeURIComponent(q)});
    if(!res.ok) return null;
    const data=await res.json();
    if(data.remark && /error|timed out|runtime/i.test(data.remark)) return null;
    const peaks=(data.elements||[])
      .filter(el=>el.type==="node" && el.lat!=null && el.lon!=null)
      .map(el=>{
        const t=el.tags||{};
        /* ele should be plain meters, but tagging varies: "2,704" (thousands),
           "1520,5" (decimal comma), "1520 m", occasionally "5000 ft". */
        const raw=String(t.ele||"").trim();
        const num=/^\d{1,3}(,\d{3})+(\.\d+)?/.test(raw) ? raw.replace(/,/g,"") : raw.replace(",",".");
        let ele=parseFloat(num);
        if(Number.isFinite(ele) && /ft|feet|'/i.test(raw)) ele*=0.3048;
        return { id:`osm_${el.id}`, lat:el.lat, lng:el.lon,
          name:(t.name||"").trim(), ele:Number.isFinite(ele)?Math.round(ele):null,
          kind:t.natural };
      });
    /* Keep the payload small (zones persist): named peaks first, then highest. */
    peaks.sort((a,b)=>(!!b.name-!!a.name) || ((b.ele??-1e4)-(a.ele??-1e4)));
    return peaks.slice(0, PEAKS_PER_ZONE);
  }catch(e){ return null; }
}

/* Ground elevation from a terrain model (Copernicus DEM, ~90m) via Open-Meteo.
   Free, keyless, CORS-enabled. Deliberately NOT pos.coords.altitude, which is
   usually null in Chrome/TWA and ±10–30m when present. Returns meters or null. */
async function fetchElevation(lat, lng){
  if(lat==null || lng==null) return null;
  try{
    const res=await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${lat.toFixed(5)}&longitude=${lng.toFixed(5)}`);
    if(!res.ok) return null;
    const data=await res.json();
    const v=Array.isArray(data.elevation)?data.elevation[0]:null;
    return Number.isFinite(v)?Math.round(v):null;
  }catch(e){ return null; }
}
const fmtEle = m => m==null ? "" : `${m.toLocaleString("en-US")} m`;
const fmtDist = m => m>=1000 ? `${(m/1000).toFixed(m>=10000?0:1)} km` : `${Math.round(m)} m`;

/* World view — a simplified, non-literal atlas of every place the player has
   ever anchored, using the bundled continent silhouette. Each cluster of
   nearby zones (within ~50km of each other) renders as one marker; tapping a
   marker jumps into a read-only local view of that place (no live "you are
   here" pin, since the player isn't actually there); tapping "my location"
   always returns to a true, live local view. */
/* ─── WORLD VIEW ───
   Equirectangular world (WORLD_LAND_D, viewBox 0 0 100 50; 8px per unit at
   zoom 1). Instead of CSS-scaling a fixed SVG (which blurs and makes markers
   balloon as you zoom), the land is redrawn through a viewBox that follows
   zoom/pan, so it stays crisp from the whole planet down to city scale, and
   markers are plain HTML at a constant on-screen size.
   Places are grouped in SCREEN space: anchors closer than ~30px merge into one
   counted marker, so the grouping loosens as you zoom in and anchors in the
   same country separate naturally. Tapping a group flies in to fit it;
   tapping a single place (or a group small enough for the local map) opens it. */
const WORLD_MAX_ZOOM = 700;     // ~50 m/px at mid-latitudes, about local-map scale
const WORLD_CLUSTER_PX = 30;
const LOCAL_OPEN_SPREAD_M = 8000; // a group this tight opens straight into the local map
function WorldView({ zones=[], userPos, onSelectCluster, onReturnToLocal, onClose, zoom, pan, setZoom, setPan, locating, placesCount }){
  const W=100, H=50, U=8;
  const toWorld = (lat,lng) => ({ x:(lng+180)/360*W, y:(90-lat)/180*H });
  const containerRef=useRef(null);
  const [size,setSize]=useState({w:400,h:420});
  useEffect(()=>{
    const el=containerRef.current; if(!el) return;
    const measure=()=>{ if(el.clientWidth&&el.clientHeight) setSize({w:el.clientWidth,h:el.clientHeight}); };
    measure();
    if(typeof ResizeObserver==="undefined") return;
    const ro=new ResizeObserver(measure); ro.observe(el);
    return ()=>ro.disconnect();
  },[]);
  const {w:cw,h:ch}=size;
  /* Starting zoom the very first time world view opens: the whole world fits
     the height. After that the player's own zoom/pan is remembered. */
  const fillZoom = ch / (H * U);
  const [,,,,panZoomRef] = usePanZoom(zoom, 0.4, WORLD_MAX_ZOOM, {zoom,pan,setZoom,setPan});
  useEffect(()=>{ if(fillZoom && zoom===1 && pan.x===0 && pan.y===0) setZoom(fillZoom); },[fillZoom]);

  /* world units → screen px (same math the old CSS transform used) */
  const toScreen = (x,y) => ({ sx: cw/2+pan.x+zoom*(U*x-W*U/2), sy: ch/2+pan.y+zoom*(U*y-H*U/2) });
  const vb = { x:((-cw/2-pan.x)/zoom+W*U/2)/U, y:((-ch/2-pan.y)/zoom+H*U/2)/U, w:cw/(U*zoom), h:ch/(U*zoom) };
  const pxPerDeg = W*U*zoom/360;
  const centerLat = Math.max(-85,Math.min(85, 90-(vb.y+vb.h/2)*180/H));

  /* Smooth fly-to (cancelled the moment the player touches the map). */
  const animRef=useRef(null);
  const stopAnim=()=>{ if(animRef.current){ cancelAnimationFrame(animRef.current); animRef.current=null; } };
  useEffect(()=>stopAnim,[]);
  const flyTo=(targetZoom, cx=W/2, cy=H/2)=>{
    stopAnim();
    const z0=zoom, z1=Math.max(0.4,Math.min(WORLD_MAX_ZOOM,targetZoom));
    const c0={x:vb.x+vb.w/2, y:vb.y+vb.h/2};
    const t0=performance.now(), dur=750;
    const step=now=>{
      const t=Math.min(1,(now-t0)/dur), e=1-Math.pow(1-t,3);
      const z=z0*Math.pow(z1/z0,e);                       // geometric: steady feel across 100× jumps
      const x=c0.x+(cx-c0.x)*e, y=c0.y+(cy-c0.y)*e;       // view center glides in world units
      setZoom(z); setPan({x:-z*(U*x-W*U/2), y:-z*(U*y-H*U/2)});
      animRef.current = t<1 ? requestAnimationFrame(step) : null;
    };
    animRef.current=requestAnimationFrame(step);
  };

  /* Screen-space grouping */
  const groups=[];
  zones.forEach(z=>{
    const w=toWorld(z.lat,z.lng), sp=toScreen(w.x,w.y);
    let g=groups.find(g=>Math.hypot(g.sx-sp.sx,g.sy-sp.sy)<WORLD_CLUSTER_PX);
    if(!g){ g={zones:[],sx:0,sy:0,lat:0,lng:0}; groups.push(g); }
    g.zones.push(z);
    const n=g.zones.length;
    g.lat=g.zones.reduce((a,v)=>a+v.lat,0)/n; g.lng=g.zones.reduce((a,v)=>a+v.lng,0)/n;
    const c=toWorld(g.lat,g.lng), cs=toScreen(c.x,c.y); g.sx=cs.sx; g.sy=cs.sy;
  });
  groups.forEach(g=>{ g.id=`wg_${g.zones.map(z=>z.id).sort()[0]}`; g.summit=g.zones.some(z=>z.summit); });

  const openGroup=g=>{
    const spread=Math.max(0,...g.zones.map(z=>haversineM(g.lat,g.lng,z.lat,z.lng)));
    if(g.zones.length===1 || spread<LOCAL_OPEN_SPREAD_M){ stopAnim(); onSelectCluster({id:g.id,lat:g.lat,lng:g.lng,zones:g.zones}); return; }
    const pts=g.zones.map(z=>toWorld(z.lat,z.lng));
    const xs=pts.map(p=>p.x), ys=pts.map(p=>p.y);
    const minX=Math.min(...xs), maxX=Math.max(...xs), minY=Math.min(...ys), maxY=Math.max(...ys);
    const bw=Math.max(maxX-minX,1e-4), bh=Math.max(maxY-minY,1e-4);
    const fit=Math.min((cw*0.55)/(U*bw),(ch*0.5)/(U*bh));
    flyTo(Math.max(zoom*1.8,fit),(minX+maxX)/2,(minY+maxY)/2);
  };

  /* Graticule: a faint lat/lng grid at a spacing that suits the zoom, so
     there's still a sense of place and motion where the coastline is far away. */
  const gStep=[30,10,5,2,1,0.5,0.2,0.1,0.05,0.02,0.01].find(st=>st*pxPerDeg<=150) ?? 0.01;
  const lng0=vb.x*360/W-180, lng1=(vb.x+vb.w)*360/W-180, lat1=90-vb.y*180/H, lat0=90-(vb.y+vb.h)*180/H;
  const gLines=[];
  for(let L=Math.ceil(lng0/gStep)*gStep; L<=lng1 && gLines.length<60; L+=gStep){ if(L>=-180&&L<=180){ const x=(L+180)/360*W; gLines.push(<line vectorEffect="non-scaling-stroke" key={`v${L.toFixed(3)}`} x1={x} x2={x} y1={Math.max(0,vb.y)} y2={Math.min(H,vb.y+vb.h)}/>); } }
  for(let L=Math.ceil(lat0/gStep)*gStep; L<=lat1 && gLines.length<120; L+=gStep){ if(L>=-90&&L<=90){ const y=(90-L)/180*H; gLines.push(<line vectorEffect="non-scaling-stroke" key={`h${L.toFixed(3)}`} y1={y} y2={y} x1={Math.max(0,vb.x)} x2={Math.min(W,vb.x+vb.w)}/>); } }

  /* Scale bar (horizontal meters per px at the view's center latitude) */
  const mPerPx = 111320*Math.cos(centerLat*Math.PI/180)/pxPerDeg;
  const rawM = 70*mPerPx, pow=Math.pow(10,Math.floor(Math.log10(rawM)));
  const niceM = [1,2,5,10].map(k=>k*pow).filter(v=>v<=rawM).pop() || pow;
  const scalePx = niceM/mPerPx;

  const me = userPos ? (()=>{ const w=toWorld(userPos.lat,userPos.lng); return toScreen(w.x,w.y); })() : null;
  const onScreen = (sx,sy,m=40) => sx>-m && sx<cw+m && sy>-m && sy<ch+m;
  const ctrlBtn={width:"36px",height:"36px",borderRadius:"50%",background:PANEL(0.75),border:`0.5px solid ${C.bord}`,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(4px)"};

  return (
    <div style={{position:"absolute",inset:0,background:C.bg,display:"flex",flexDirection:"column"}}>
      <div style={{display:"flex",alignItems:"center",padding:"14px 16px 8px",flexShrink:0}}>
        <button onClick={onClose} style={{background:"none",border:"none",cursor:"pointer",color:C.muted,padding:"0 12px 0 0",...dsp("10px",C.muted,400,"0.14em")}}>← BACK</button>
        <div style={{flex:1}}/>
        <div style={{width:"60px"}}/>
      </div>
      <div ref={(el)=>{containerRef.current=el; panZoomRef.current=el;}}
        onTouchStart={stopAnim} onMouseDown={stopAnim} onWheel={stopAnim}
        style={{flex:1,position:"relative",overflow:"hidden",touchAction:"none",cursor:"grab"}}>
        <svg width={cw} height={ch} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="none" style={{position:"absolute",inset:0,display:"block"}}>
          <g stroke={C.bord} strokeWidth="0.6" opacity="0.35">{gLines}</g>
          <path d={WORLD_LAND_D} fill={C.surf2} stroke={C.bord} strokeWidth="0.8" vectorEffect="non-scaling-stroke" fillRule="evenodd"/>
        </svg>
        {me && onScreen(me.sx,me.sy) && (
          <div style={{position:"absolute",left:me.sx,top:me.sy,width:"9px",height:"9px",borderRadius:"50%",background:C.gold,border:`2px solid ${C.bg}`,transform:"translate(-50%,-50%)",pointerEvents:"none",zIndex:2}}/>
        )}
        {groups.filter(g=>onScreen(g.sx,g.sy)).map(g=>{
          const n=g.zones.length, d=n>1?Math.min(30,18+Math.log2(n)*3):10;
          return (
            <div key={g.id} data-pz-ignore="1" onClick={e=>{e.stopPropagation();openGroup(g);}}
              style={{position:"absolute",left:g.sx,top:g.sy,width:"40px",height:"40px",transform:"translate(-50%,-50%)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",zIndex:3}}>
              {g.summit&&<svg width="9" height="7" viewBox="0 0 14 12" style={{position:"absolute",top:`${20-d/2-9}px`}}><polygon points="7,1 13,11 1,11" fill={C.gold} stroke={C.goldB} strokeWidth="1"/></svg>}
              {n>1 ? (
                <div style={{width:`${d}px`,height:`${d}px`,borderRadius:"50%",background:"rgba(125,154,106,0.28)",border:`1px solid ${C.sageB}`,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:`0 0 8px rgba(${C.sageRGB},0.25)`,...body("10px",C.cream)}}>{n}</div>
              ) : (
                <div style={{width:"8px",height:"8px",borderRadius:"50%",background:C.sageB,boxShadow:`0 0 0 4px rgba(${C.sageRGB},0.18), 0 0 6px rgba(163,192,137,0.5)`}}/>
              )}
            </div>
          );
        })}
        {/* Scale bar */}
        <div style={{position:"absolute",left:"14px",bottom:"16px",zIndex:4,pointerEvents:"none"}}>
          <div style={{...body("8px",C.dim),letterSpacing:"0.06em",marginBottom:"3px"}}>{fmtDist(niceM)}</div>
          <div style={{width:`${scalePx}px`,height:"4px",borderLeft:`1px solid ${C.muted}`,borderRight:`1px solid ${C.muted}`,borderBottom:`1px solid ${C.muted}`}}/>
        </div>
        {/* Fixed controls — same instrument as the local map's */}
        <div style={{position:"absolute",bottom:"14px",right:"14px",display:"flex",flexDirection:"column",gap:"6px",zIndex:4}}>
          <button onClick={()=>{stopAnim();onReturnToLocal();}} style={ctrlBtn}>
            {locating?<div style={{width:"12px",height:"12px",borderRadius:"50%",border:`1.5px solid ${C.sageB}`,borderTopColor:"transparent",animation:"spin 0.8s linear infinite"}}/>
            :<svg width="16" height="16" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="3" fill={C.sageB}/><circle cx="10" cy="10" r="7" stroke={C.sageB} strokeWidth="1" fill="none"/><line x1="10" y1="1" x2="10" y2="4" stroke={C.sageB} strokeWidth="1.2"/><line x1="10" y1="16" x2="10" y2="19" stroke={C.sageB} strokeWidth="1.2"/><line x1="1" y1="10" x2="4" y2="10" stroke={C.sageB} strokeWidth="1.2"/><line x1="16" y1="10" x2="19" y2="10" stroke={C.sageB} strokeWidth="1.2"/></svg>}
          </button>
          <button onClick={()=>{ const z=zoom*2.5; const cx=vb.x+vb.w/2, cy=vb.y+vb.h/2; flyTo(z,cx,cy); }} title="Zoom in" style={{...ctrlBtn,...body("16px",C.muted)}}>+</button>
          <button onClick={()=>{ const z=zoom/2.5; const cx=vb.x+vb.w/2, cy=vb.y+vb.h/2; flyTo(z,cx,cy); }} title="Zoom out" style={{...ctrlBtn,...body("16px",C.muted)}}>−</button>
          <button onClick={()=>flyTo(fillZoom||1)} title="Whole world" style={{...ctrlBtn,...body("11px",C.muted)}}>⌂</button>
        </div>
      </div>
      {/* Bottom bar — identical markup to the local map's own bar */}
      <div style={{position:"relative",background:`linear-gradient(${C.surf2}ee,${C.bg2}f8)`,borderTop:`0.5px solid ${C.bord}`,padding:"12px 18px 16px",backdropFilter:"blur(6px)",flexShrink:0}}>
        <div style={{...body("11px",C.dim),fontStyle:"italic",marginBottom:"6px"}}>The world is waiting.</div>
        <div style={{display:"flex",alignItems:"center",gap:"7px"}}>
          <div style={{width:"5px",height:"5px",borderRadius:"50%",background:C.sageB,boxShadow:`0 0 5px rgba(${C.sageRGB},0.6)`}}/>
          <span style={{...dsp("9px",C.muted,400,"0.14em")}}>PLACES ANCHORED: {placesCount}</span>
        </div>
      </div>
    </div>
  );
}

function MapTab({ pins, revealZones=[], savedPos=null, onLocationConfirmed=()=>{}, active=true, onZoneSeen=()=>{} }){
  /* Reveal ripples — the first time new nature reach (a new zone, growth from
     return visits, or a summit's 3× expansion) is on screen, it unfolds as a
     slow ripple instead of just appearing. Animated with SVG SMIL so the
     heavy geometry layer never re-renders per frame. id → {from,to,ms} (m). */
  const [ripples,setRipples]=useState({});
  const rippleDoneRef=useRef({}); // id → meters already rippled (bridges the gap until seenR arrives via props)
  const [hoveredPin,setHoveredPin]=useState(null);
  const [locating,setLocating]=useState(false);
  const [locatePulse,setLocatePulse]=useState(false);
  const [userPos,setUserPos]=useState(()=>{
    /* Prefer a real, previously-confirmed location — persisted across
       sessions, so the map opens where you actually last confirmed you
       were, not recomputed from pin data on every single load. Only if
       that's never happened (a real fix has never been obtained) do we
       fall back to the last anchored pin as a reasonable starting guess. */
    if(savedPos) return savedPos;
    const withCoords = pins.filter(p=>p.lat!=null&&p.lng!=null);
    if(withCoords.length===0) return null;
    const mostRecent = withCoords[withCoords.length-1];
    return {lat:mostRecent.lat, lng:mostRecent.lng};
  });
  const [zoom,setZoom]=useState(1);
  const [pan,setPan]=useState({x:0,y:0});
  const [mode,setMode]=useState("local"); // "local" | "world"
  const [viewingCluster,setViewingCluster]=useState(null); // a cluster id, when inspecting a distant place from world view
  const [worldZoom,setWorldZoom]=useState(1);
  const [worldPan,setWorldPan]=useState({x:0,y:0});
  const containerRef=useRef(null);
  const [openPeak,setOpenPeak]=useState(null);   // id of the peak whose card is open
  /* Real width of the map container. Everything that projects geography —
     pins, peaks, rings, AND the water/forest SVG — must share this one width.
     (Previously the SVG was a fixed 350px box anchored at the left edge while
     pins used % of the real width, so on phones wider than 350px the nature
     layer drifted left of its pins and was cut off beyond the 350×530 box.) */
  const [cw,setCw]=useState(350);
  const [userEle,setUserEle]=useState(null);     // ground elevation at the real userPos
  const eleCacheRef=useRef({});                  // "lat,lng" (~100m grid) → meters
  const panZoomCleanupRef=useRef(null);
  const sizeObsRef=useRef(null); // holds the teardown fn for whichever DOM node is currently bound

  const geoPins = pins.filter(p=>p.lat!=null&&p.lng!=null);
  const mapW=350, mapH=530;
  let renderPins, ringMeters=100, ringPx=52, mPerPx=10, projectPoint=()=>({rx:50,ry:50});
  let renderPeaks=[]; // only populated in the true-scale (viewCenter) projection

  /* viewCenter is what the local map is actually centered on — usually the
     real userPos, but when inspecting a distant cluster from world view it's
     that cluster's own coordinates instead. The live gold "you are here" dot
     only ever shows for the real userPos, never for a viewed cluster. */
  const viewCenter = viewingCluster ? {lat:viewingCluster.lat, lng:viewingCluster.lng} : userPos;

  if(viewCenter){
    const mPerDegLat=111320, mPerDegLng=111320*Math.cos(viewCenter.lat*Math.PI/180);
    /* Only fit the local view to "your region" — anything genuinely distant
       (a one-off trip, a future move) shouldn't distort the close-up view at
       all. That's what World view is for. A real local cluster is virtually
       never more than ~10km across in practice. */
    const LOCAL_REGION_M = 10000;
    const withDist=geoPins.map(p=>({...p,dx:(p.lng-viewCenter.lng)*mPerDegLng,dy:(p.lat-viewCenter.lat)*mPerDegLat}))
      .filter(p=>Math.hypot(p.dx,p.dy)<=LOCAL_REGION_M);
    const zoneDists=revealZones.map(z=>Math.hypot((z.lng-viewCenter.lng)*mPerDegLng,(z.lat-viewCenter.lat)*mPerDegLat)+z.radius)
      .filter(d=>d<=LOCAL_REGION_M);
    const maxDist=Math.max(120,...withDist.map(p=>Math.hypot(p.dx,p.dy)),...zoneDists);
    const halfPx=Math.min(cw,mapH)/2; mPerPx=maxDist/(halfPx*0.8);
    const niceM=[10,20,50,100,200,500,1000,2000,5000,10000].filter(v=>v<=halfPx/2.6*mPerPx*1.2).pop()||100;
    ringMeters=niceM; ringPx=niceM/mPerPx;
    projectPoint=(lat,lng)=>{
      const dx=(lng-viewCenter.lng)*mPerDegLng, dy=(lat-viewCenter.lat)*mPerDegLat;
      return {rx:50+(dx/mPerPx/cw)*100, ry:50-(dy/mPerPx/mapH)*100}; // true scale: 1px = mPerPx meters on both axes
    };
    renderPins=pins.map(p=>{
      if(p.lat!=null&&p.lng!=null){const pr=projectPoint(p.lat,p.lng); return{...p,rx:pr.rx,ry:pr.ry};}
      return{...p,rx:p.x??50,ry:p.y??50};
    });
    /* Peaks from every zone, de-duplicated (neighbouring zones overlap), kept
       within the peak radius of where the map is centered, nearest first. */
    const seenPeak=new Set();
    revealZones.forEach(z=>(z.peaks||[]).forEach(pk=>{
      if(seenPeak.has(pk.id)) return; seenPeak.add(pk.id);
      const dist=haversineM(viewCenter.lat,viewCenter.lng,pk.lat,pk.lng);
      if(dist>PEAK_RADIUS_M) return;
      const pr=projectPoint(pk.lat,pk.lng);
      renderPeaks.push({...pk,dist,rx:pr.rx,ry:pr.ry});
    }));
    renderPeaks.sort((a,b)=>a.dist-b.dist);
  } else {
    const allLats=[...geoPins.map(p=>p.lat),...revealZones.map(z=>z.lat)];
    const allLngs=[...geoPins.map(p=>p.lng),...revealZones.map(z=>z.lng)];
    const minLat=allLats.length?Math.min(...allLats):0, maxLat=allLats.length?Math.max(...allLats):1;
    const minLng=allLngs.length?Math.min(...allLngs):0, maxLng=allLngs.length?Math.max(...allLngs):1;
    const latSpan=maxLat-minLat||0.0001, lngSpan=maxLng-minLng||0.0001;
    const hasMulti=allLats.length>=2;
    projectPoint=(lat,lng)=>({
      rx: hasMulti ? 15+((lng-minLng)/lngSpan)*70 : 50,
      ry: hasMulti ? 85-((lat-minLat)/latSpan)*70 : 50,
    });
    renderPins=pins.map(p=>{
      if(p.lat!=null&&p.lng!=null){const pr=projectPoint(p.lat,p.lng); return{...p,rx:pr.rx,ry:pr.ry};}
      return{...p,rx:p.x??50,ry:p.y??50};
    });
    if(hasMulti){
      const R=6371,lat=(minLat+maxLat)/2*Math.PI/180,dlng=(maxLng-minLng)*Math.PI/180;
      const extKm=R*Math.abs(dlng)*Math.cos(lat)/0.70; mPerPx=(extKm*1000)/(mapW*0.70);
      const niceM=[10,20,50,100,200,500,1000,2000,5000].filter(v=>v<=(mapH/2)/2/mPerPx*0.8).pop()||100;
      ringMeters=niceM; ringPx=niceM/mPerPx;
    }
  }

  // Scale-aware ring labels: divide by zoom so labels reflect what's actually visible
  const fmtM = m => m>=1000?`${Number((m/1000).toFixed(1)).toString()} km`:`${Math.round(m)} m`;
  const rings=[1,2,3].map(n=>({r:ringPx*n, label:fmtM((ringMeters*n)/zoom)}));
  const placesCount=pins.filter(p=>p.id&&!p.id.startsWith("seed")).length;

  // Group geo-pins by nearest reveal zone (same matching rule zones use for growth).
  // Each zone shows one full marker (its most recent pin) plus small dots for the rest,
  // so a heavily-visited spot doesn't turn into a cluttered pile of overlapping markers.
  const pinZoneId = renderPins.map(p=>{
    if(p.lat==null||p.lng==null) return null;
    for(const z of revealZones){ if(haversineM(z.lat,z.lng,p.lat,p.lng) <= z.radius+100) return z.id; }
    return null;
  });
  const zonePrimaryIdx = {};
  renderPins.forEach((p,i)=>{ const zid=pinZoneId[i]; if(zid!=null) zonePrimaryIdx[zid]=i; }); // last write wins = most recent pin

  useEffect(()=>{
    const onResize=()=>{ const w=containerRef.current?.clientWidth; if(w) setCw(w); };
    window.addEventListener("resize",onResize);
    return ()=>window.removeEventListener("resize",onResize);
  },[]);

  /* Start a ripple for any zone whose reveal reach exceeds what's been seen,
     once its geometry covers that reach, while the map is actually visible
     and the zone is on screen. Completion persists seenR via onZoneSeen. */
  useEffect(()=>{
    if(!active || mode!=="local" || !viewCenter) return;
    const add={};
    revealZones.forEach(z=>{
      const to=zoneRevealR(z), from=Math.max(zoneSeenR(z), rippleDoneRef.current[z.id]||0);
      if(to<=from+1 || ripples[z.id] || zoneNeedsGeo(z)) return;
      const c=projectPoint(z.lat,z.lng);
      const sx=cw/2+((c.rx/100)*cw-cw/2)*zoom+pan.x, sy=mapH/2+((c.ry/100)*mapH-mapH/2)*zoom+pan.y;
      const rPx=(to/mPerPx)*zoom;
      if(sx+rPx<0 || sx-rPx>cw || sy+rPx<0 || sy-rPx>mapH) return; // not in view yet — wait until it is
      add[z.id]={from,to,ms:RIPPLE_MS(from,to)};
    });
    const ids=Object.keys(add);
    if(!ids.length) return;
    setRipples(r=>({...r,...add}));
    ids.forEach(id=>{
      setTimeout(()=>{
        rippleDoneRef.current[id]=add[id].to;
        onZoneSeen(id, add[id].to);
        setRipples(r=>{ const n={...r}; delete n[id]; return n; });
      }, add[id].ms+120);
    });
  });  // every render: cheap checks; guards above prevent duplicates

  /* Elevation of where you actually stand — looked up whenever the real
     position changes (never for a viewed distant cluster). Cached on a ~100m
     grid so re-locating in the same spot doesn't refetch. */
  useEffect(()=>{
    if(!userPos){ setUserEle(null); return; }
    const key=`${userPos.lat.toFixed(3)},${userPos.lng.toFixed(3)}`;
    if(eleCacheRef.current[key]!=null){ setUserEle(eleCacheRef.current[key]); return; }
    let live=true;
    fetchElevation(userPos.lat,userPos.lng).then(ele=>{
      if(ele!=null) eleCacheRef.current[key]=ele;
      if(live) setUserEle(ele);
    });
    return ()=>{ live=false; };
  },[userPos?.lat, userPos?.lng]);

  const handleLocate=()=>{
    setViewingCluster(null);
    if(!navigator.geolocation){setLocatePulse(true);setTimeout(()=>setLocatePulse(false),1200);return;}
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      pos=>{const p={lat:pos.coords.latitude,lng:pos.coords.longitude};setUserPos(p);onLocationConfirmed(p);setLocating(false);setLocatePulse(true);setTimeout(()=>setLocatePulse(false),1400);},
      ()=>{setLocating(false);setLocatePulse(true);setTimeout(()=>setLocatePulse(false),1200);},
      {enableHighAccuracy:true,timeout:8000}
    );
  };

  const resetView=()=>{ setZoom(1); setPan({x:0,y:0}); };

  /* Callback ref, not useRef+useEffect([]) — MapTab itself never unmounts
     when toggling to World mode (only its returned JSX subtree does, via
     the early `if(mode==="world") return` below), so a one-time effect
     would bind listeners to the local map's DOM node once and never again.
     Switch to World and back, and React hands the local map a brand-new
     DOM node — a plain useEffect([]) misses that entirely, leaving the
     listeners orphaned on the old, detached node and the visible map with
     none at all. A callback ref fires on every node swap, so gestures
     always attach to whatever's actually on screen. */
  const setContainerEl = useCallback((el) => {
    if(panZoomCleanupRef.current){ panZoomCleanupRef.current(); panZoomCleanupRef.current=null; }
    containerRef.current = el;
    if(sizeObsRef.current){ sizeObsRef.current.disconnect(); sizeObsRef.current=null; }
    if(!el) return;
    if(el.clientWidth) setCw(el.clientWidth);
    /* The Map tab mounts hidden (display:none → width 0) and only gets a real
       width when shown, which fires no window resize — so observe the node. */
    if(typeof ResizeObserver!=="undefined"){
      sizeObsRef.current=new ResizeObserver(()=>{ if(el.clientWidth) setCw(el.clientWidth); });
      sizeObsRef.current.observe(el);
    }
    let lastTouch=null, lastPinch=null, isDrag=false, lastMouse=null;

    const onTouchStart=e=>{
      if(e.touches.length===1){ lastTouch={x:e.touches[0].clientX,y:e.touches[0].clientY}; lastPinch=null; }
      else if(e.touches.length===2){ lastPinch=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY); lastTouch=null; }
    };
    const onTouchMove=e=>{
      e.preventDefault();
      if(e.touches.length===1&&lastTouch){
        const dx=e.touches[0].clientX-lastTouch.x, dy=e.touches[0].clientY-lastTouch.y;
        setPan(p=>({x:p.x+dx,y:p.y+dy}));
        lastTouch={x:e.touches[0].clientX,y:e.touches[0].clientY};
      } else if(e.touches.length===2&&lastPinch!==null){
        const t0=e.touches[0], t1=e.touches[1];
        const d=Math.hypot(t0.clientX-t1.clientX,t0.clientY-t1.clientY);
        const rawRatio=d/lastPinch;
        /* Anchor the zoom on the pinch midpoint, not the container's fixed
           center. transformOrigin stays at 50%/50%, so we compensate by
           shifting pan: the content point under the fingers should stay
           under the fingers as zoom changes, not drift toward center. */
        const rect=el.getBoundingClientRect();
        const midX=(t0.clientX+t1.clientX)/2 - rect.left;
        const midY=(t0.clientY+t1.clientY)/2 - rect.top;
        const offX=midX - rect.width/2, offY=midY - rect.height/2;
        setZoom(z=>{
          const newZ=Math.max(0.3,Math.min(10,z*rawRatio));
          const applied=newZ/z; // the ratio actually used, after clamping
          setPan(p=>({ x: offX*(1-applied) + applied*p.x, y: offY*(1-applied) + applied*p.y }));
          return newZ;
        });
        lastPinch=d;
      }
    };
    const onWheel=e=>{ e.preventDefault(); setZoom(z=>Math.max(0.3,Math.min(10,z*(e.deltaY<0?1.12:0.88)))); };
    const onMouseDown=e=>{ isDrag=true; lastMouse={x:e.clientX,y:e.clientY}; };
    const onMouseMove=e=>{ if(!isDrag||!lastMouse) return; setPan(p=>({x:p.x+e.clientX-lastMouse.x,y:p.y+e.clientY-lastMouse.y})); lastMouse={x:e.clientX,y:e.clientY}; };
    const onMouseUp=()=>{ isDrag=false; lastMouse=null; };

    el.addEventListener('touchstart',onTouchStart,{passive:true});
    el.addEventListener('touchmove',onTouchMove,{passive:false});
    el.addEventListener('wheel',onWheel,{passive:false});
    el.addEventListener('mousedown',onMouseDown);
    el.addEventListener('mousemove',onMouseMove);
    el.addEventListener('mouseup',onMouseUp);
    el.addEventListener('mouseleave',onMouseUp);
    panZoomCleanupRef.current = () => {
      el.removeEventListener('touchstart',onTouchStart);
      el.removeEventListener('touchmove',onTouchMove);
      el.removeEventListener('wheel',onWheel);
      el.removeEventListener('mousedown',onMouseDown);
      el.removeEventListener('mousemove',onMouseMove);
      el.removeEventListener('mouseup',onMouseUp);
      el.removeEventListener('mouseleave',onMouseUp);
    };
  }, []); // setPan/setZoom are stable useState setters; every handler uses functional updates, so no stale-closure risk

  /* World mode takes over the whole tab — distinct from local pan/zoom/reveal
     rendering entirely, since it's showing fundamentally different content
     (every anchored place, not the detailed geometry around just one). */
  if(mode==="world"){
    return (
      <div style={{position:"relative",height:`${mapH}px`}}>
        <WorldView
          zones={revealZones}
          userPos={userPos}
          zoom={worldZoom} pan={worldPan} setZoom={setWorldZoom} setPan={setWorldPan}
          locating={locating} placesCount={placesCount}
          onSelectCluster={(c)=>{
            /* A place near where you actually are is home, not "a distant place". */
            const home = userPos && haversineM(userPos.lat,userPos.lng,c.lat,c.lng) < 10000;
            setViewingCluster(home?null:c); setMode("local"); setZoom(1); setPan({x:0,y:0});
          }}
          onReturnToLocal={()=>{ setViewingCluster(null); setMode("local"); handleLocate(); }}
          onClose={()=>setMode("local")}
        />
      </div>
    );
  }

  /* Horizon markers — named peaks currently outside the visible frame are
     pinned to the frame edge, in their true direction, so you can always see
     which mountains surround you. Screen math mirrors the canvas transform:
     translate(pan) scale(zoom) about the container center. */
  const toScreen = pk => {
    const lx=(pk.rx/100)*cw, ly=(pk.ry/100)*mapH;
    return { lx, ly, sx: cw/2+(lx-cw/2)*zoom+pan.x, sy: mapH/2+(ly-mapH/2)*zoom+pan.y };
  };
  const PILL_HALF=62, TOP_PAD=24, BOTTOM_PAD=100;
  const horizonPeaks = renderPeaks.filter(pk=>pk.name).map(pk=>({...pk,...toScreen(pk)}))
    .filter(pk=>pk.sx<8||pk.sx>cw-8||pk.sy<8||pk.sy>mapH-BOTTOM_PAD+20)
    .slice(0,3)
    .map(pk=>{
      const cx=cw/2, cy=mapH/2, dx=pk.sx-cx, dy=pk.sy-cy;
      const hx=cw/2-PILL_HALF, hyUp=cy-TOP_PAD, hyDown=(mapH-BOTTOM_PAD)-cy;
      const t=Math.min(dx?hx/Math.abs(dx):Infinity, dy<0?hyUp/Math.abs(dy):dy>0?hyDown/dy:Infinity);
      let px=cx+dx*t, py=cy+dy*t;
      /* keep clear of the right-hand control column */
      if(px>cw-PILL_HALF-60) py=Math.min(py, mapH-280);
      return {...pk, px, py, angle:Math.atan2(dy,dx)*180/Math.PI};
    });
  const centerOnPeak = pk => {
    const {lx,ly}=toScreen(pk);
    setPan({x:-(lx-cw/2)*zoom, y:-(ly-mapH/2)*zoom});
    setOpenPeak(pk.id);
  };
  const summitedPeakIds = new Set(revealZones.flatMap(z=>z.summitPeaks||[]));
  const ascentDays = peakAscentDays(pins);
  const labeledPeakIds = new Set(renderPeaks.filter(pk=>pk.name).slice(0,6).map(pk=>pk.id));
  const namedPeakCount = renderPeaks.filter(pk=>pk.name).length;

  return (
    <div style={{position:"relative",height:"100%"}}>
      <div ref={setContainerEl} style={{background:`linear-gradient(160deg,${C.bg2},${C.surf2} 60%,${C.bg2})`,height:`${mapH}px`,position:"relative",overflow:"hidden",cursor:"grab",touchAction:"none"}}>
        {/* Pannable / zoomable canvas */}
        <div style={{position:"absolute",inset:0,transform:`translate(${pan.x}px,${pan.y}px) scale(${zoom})`,transformOrigin:"50% 50%"}}>
          {/* Revealed geography — water & forest, only within anchored reveal zones */}
          <svg width={cw} height={mapH} viewBox={`0 0 ${cw} ${mapH}`} style={{position:"absolute",top:0,left:0,width:`${cw}px`,height:`${mapH}px`,pointerEvents:"none",overflow:"visible"}}>
            <defs>
              {revealZones.map(z=>{
                const c=projectPoint(z.lat,z.lng);
                const rp=ripples[z.id];
                const seenM=Math.min(Math.max(zoneSeenR(z), rippleDoneRef.current[z.id]||0), zoneRevealR(z));
                const r=(rp?rp.to:seenM)/mPerPx;
                return (
                  <clipPath id={`zclip-${z.id}`} key={z.id}>
                    <circle cx={(c.rx/100)*cw} cy={(c.ry/100)*mapH} r={r}>
                      {rp&&<animate key={`a-${rp.to}`} ref={beginSmilOnce} attributeName="r" from={rp.from/mPerPx} to={r}
                        dur={`${rp.ms}ms`} begin="indefinite" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.22 1 0.36 1"/>}
                    </circle>
                  </clipPath>
                );
              })}
            </defs>
            {revealZones.filter(z=>ripples[z.id]).map(z=>{
              const rp=ripples[z.id], c=projectPoint(z.lat,z.lng);
              const cx=(c.rx/100)*cw, cy=(c.ry/100)*mapH, from=rp.from/mPerPx, to=rp.to/mPerPx;
              /* two soft rings: the leading edge of the reveal, and a fainter echo */
              return (
                <g key={`rip-${z.id}-${rp.to}`}>
                  {[0,1].map(k=>(
                    <circle key={k} cx={cx} cy={cy} r={from} fill="none" stroke={k?C.sage:C.cream} strokeWidth={k?0.8:1.2} opacity="0">
                      <animate ref={beginSmilOnce} attributeName="r" from={from} to={to} dur={`${rp.ms}ms`} begin="indefinite" fill="freeze"
                        calcMode="spline" keyTimes="0;1" keySplines={k?"0.3 0.9 0.4 1":"0.22 1 0.36 1"}/>
                      <animate ref={beginSmilOnce} attributeName="opacity" values={k?"0;0.35;0":"0;0.7;0"} keyTimes="0;0.15;1" dur={`${rp.ms}ms`} begin="indefinite" fill="freeze"/>
                    </circle>
                  ))}
                </g>
              );
            })}
            {revealZones.map(z=>{
              const c=projectPoint(z.lat,z.lng);
              const cx=(c.rx/100)*cw, cy=(c.ry/100)*mapH, r=zoneRevealR(z)/mPerPx;
              const toPx=pt=>{ const p=projectPoint(pt.lat,pt.lng); return `${(p.rx/100)*cw},${(p.ry/100)*mapH}`; };
              const toPxNum=pt=>{ const p=projectPoint(pt.lat,pt.lng); return {x:(p.rx/100)*cw, y:(p.ry/100)*mapH}; };
              return (
                <g key={z.id}>
                  <g clipPath={`url(#zclip-${z.id})`}>
                    {(z.forest||[]).flatMap((ring,i)=>
                      scatterTreePoints(ring.map(toPxNum)).map((t,ti)=>(
                        <TreeIcon key={`f${i}-t${ti}`} cx={t.x} cy={t.y} color="rgba(125,175,100,0.4)"/>
                      ))
                    )}
                    {(z.water||[]).map((ring,i)=>(
                      <polygon key={`w${i}`} points={ring.map(toPx).join(" ")} fill="rgba(70,115,165,0.42)" stroke="rgba(110,160,215,0.5)" strokeWidth="0.7"/>
                    ))}
                    {(z.rivers||[]).map((line,i)=>(
                      <polyline key={`r${i}`} points={line.map(toPx).join(" ")} fill="none" stroke="rgba(110,160,215,0.55)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    ))}
                  </g>
                </g>
              );
            })}
          </svg>
          {/* Concentric rings */}
          {rings.map(({r,label})=>(
            <div key={r} style={{position:"absolute",left:"50%",top:"50%",transform:"translate(-50%,-50%)",width:`${r*2}px`,height:`${r*2}px`,borderRadius:"50%",border:`0.5px solid rgba(125,154,106,0.18)`,pointerEvents:"none"}}>
              <div style={{position:"absolute",top:"-12px",left:"50%",transform:`translateX(-50%) scale(${1/zoom})`,transformOrigin:"center bottom",...body("8px",C.dim),whiteSpace:"nowrap"}}>{label}</div>
            </div>
          ))}
          {/* Center dot */}
          <div style={{position:"absolute",left:"50%",top:"50%",transform:"translate(-50%,-50%)",zIndex:2,pointerEvents:"none"}}>
            {locatePulse&&<div style={{position:"absolute",left:"50%",top:"50%",transform:"translate(-50%,-50%)",width:"40px",height:"40px",borderRadius:"50%",border:`1px solid ${C.sageB}`,opacity:0.4}}/>}
            <div style={{width:"7px",height:"7px",borderRadius:"50%",background:C.sageB,boxShadow:`0 0 ${locatePulse?"16px":"8px"} rgba(${C.sageRGB},${locatePulse?"0.9":"0.7"})`,transition:"box-shadow .3s"}}/>
          </div>
          {/* Peaks — landmarks, drawn everywhere (not clipped to reveal zones) */}
          {renderPeaks.map(pk=>{
            const isOpen=openPeak===pk.id, climbed=summitedPeakIds.has(pk.id);
            const stroke=climbed?C.goldB:isOpen?C.cream:pk.kind==="hill"?"rgba(217,209,187,0.45)":"rgba(217,209,187,0.75)";
            const fill=climbed?C.gold:"rgba(217,209,187,0.10)";
            return (
              <div key={pk.id} onClick={e=>{e.stopPropagation();setOpenPeak(v=>v===pk.id?null:pk.id);}}
                style={{position:"absolute",left:`${pk.rx}%`,top:`${pk.ry}%`,transform:`translate(-50%,-70%) scale(${1/Math.max(zoom,0.6)})`,display:"flex",flexDirection:"column",alignItems:"center",gap:"2px",cursor:"pointer",zIndex:isOpen?6:1}}>
                <svg width={pk.kind==="hill"?10:14} height={pk.kind==="hill"?8:12} viewBox="0 0 14 12">
                  {pk.kind==="volcano"
                    ? <polygon points="5,1.5 9,1.5 13,11 1,11" fill={fill} stroke={stroke} strokeWidth="0.9" strokeLinejoin="round"/>
                    : <polygon points="7,1 13,11 1,11" fill={fill} stroke={stroke} strokeWidth="0.9" strokeLinejoin="round"/>}
                </svg>
                {pk.name&&labeledPeakIds.has(pk.id)&&!isOpen&&<div style={{...body("8px",C.muted),whiteSpace:"nowrap",textShadow:`0 0 4px ${PANEL(0.9)}`}}>{pk.name}</div>}
                {isOpen&&(
                  <div style={{position:"absolute",bottom:"calc(100% + 6px)",left:"50%",transform:"translateX(-50%)",background:PANEL(0.95),border:`0.5px solid ${C.cream}`,borderRadius:"6px",padding:"8px 11px",whiteSpace:"nowrap",pointerEvents:"none",zIndex:10}}>
                    <div style={{...body("11px",climbed?C.goldB:C.cream),marginBottom:"2px"}}>{pk.name||"Unnamed summit"}</div>
                    {(climbed||ascentDays[pk.id])&&<div style={{...dsp("8px",C.gold,400,"0.16em"),marginBottom:"3px"}}>SUMMITED{ascentDays[pk.id]?` · ${ascentDays[pk.id]}×`:""}</div>}
                    <div style={{...body("10px",C.muted)}}>{[pk.ele!=null?fmtEle(pk.ele):null, `${fmtDist(pk.dist)} away`].filter(Boolean).join(" · ")}</div>
                  </div>
                )}
              </div>
            );
          })}
          {/* Pins — one full marker per zone (most recent visit), others as small dots */}
          {renderPins.map((p,i)=>{
            const zid=pinZoneId[i];
            const isSecondary = zid!=null && zonePrimaryIdx[zid]!==i;
            const key=p.id??i;
            const isOpen = hoveredPin===key;
            if(isSecondary){
              return (
                <div key={i} onClick={e=>{e.stopPropagation();setHoveredPin(v=>v===key?null:key);}}
                  style={{position:"absolute",left:`${p.rx}%`,top:`${p.ry}%`,transform:"translate(-50%,-50%)",cursor:"pointer",zIndex:isOpen?5:1}}>
                  <svg width="9" height="9" viewBox="0 0 9 9">
                    <line x1="4.5" y1="1" x2="4.5" y2="8" stroke={isOpen?C.sageB:`rgba(${C.sageRGB},0.55)`} strokeWidth="1" strokeLinecap="round"/>
                    <line x1="1" y1="4.5" x2="8" y2="4.5" stroke={isOpen?C.sageB:`rgba(${C.sageRGB},0.55)`} strokeWidth="1" strokeLinecap="round"/>
                  </svg>
                  {isOpen&&(
                    <div style={{position:"absolute",bottom:"calc(100% + 7px)",left:"50%",transform:`translateX(-50%) scale(${1/zoom})`,transformOrigin:"center bottom",background:PANEL(0.95),border:`0.5px solid ${C.sageB}`,borderRadius:"6px",padding:"8px 11px",whiteSpace:"nowrap",pointerEvents:"none",zIndex:10}}>
                      <div style={{...body("11px",C.cream),marginBottom:"2px"}}>{p.tag||"Anchored"}</div>
                      <div style={{...body("10px",C.muted)}}>{p.date?p.date.match(/^\d{4}-\d{2}-\d{2}$/)?new Date(p.date+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"}):p.date:""}{p.duration?` · ${p.duration} min`:""}{p.ele!=null?` · ${fmtEle(p.ele)}`:""}</div>
                    </div>
                  )}
                </div>
              );
            }
            return (
              <div key={i} onMouseEnter={()=>setHoveredPin(key)} onMouseLeave={()=>setHoveredPin(null)} onClick={e=>{e.stopPropagation();setHoveredPin(v=>v===key?null:key);}}
                style={{position:"absolute",left:`${p.rx}%`,top:`${p.ry}%`,transform:"translate(-50%,-50%)",display:"flex",flexDirection:"column",alignItems:"center",gap:"3px",cursor:"pointer",zIndex:isOpen?5:1}}>
                <svg width="13" height="13" viewBox="0 0 14 14"><circle cx="7" cy="7" r="5" fill={isOpen?`rgba(${C.sageRGB},0.22)`:`rgba(${C.sageRGB},0.12)`} stroke={C.sageB} strokeWidth="0.6"/><line x1="7" y1="5" x2="7" y2="9" stroke={C.sageB} strokeWidth="0.7"/><line x1="5" y1="7" x2="9" y2="7" stroke={C.sageB} strokeWidth="0.7"/></svg>
                {isOpen&&(
                  <div style={{position:"absolute",bottom:"calc(100% + 7px)",left:"50%",transform:`translateX(-50%) scale(${1/zoom})`,transformOrigin:"center bottom",background:PANEL(0.95),border:`0.5px solid ${C.sageB}`,borderRadius:"6px",padding:"8px 11px",whiteSpace:"nowrap",pointerEvents:"none",zIndex:10}}>
                    <div style={{...body("11px",C.cream),marginBottom:"2px"}}>{p.tag||"Anchored"}</div>
                    <div style={{...body("10px",C.muted)}}>{p.date?p.date.match(/^\d{4}-\d{2}-\d{2}$/)?new Date(p.date+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"}):p.date:""}{p.duration?` · ${p.duration} min`:""}{p.ele!=null?` · ${fmtEle(p.ele)}`:""}</div>
                  </div>
                )}
                {p.tag&&!isOpen&&<div style={{background:PANEL(0.85),border:`0.5px solid ${C.bord}`,borderRadius:"3px",padding:"1px 5px",...body("8px",C.sage),whiteSpace:"nowrap"}}>{p.tag}</div>}
              </div>
            );
          })}
        </div>

        {/* Horizon — off-frame named peaks pinned to the edge, pointing their way */}
        {horizonPeaks.map(pk=>(
          <div key={`hz-${pk.id}`} onClick={e=>{e.stopPropagation();centerOnPeak(pk);}}
            style={{position:"absolute",left:`${pk.px}px`,top:`${pk.py}px`,transform:"translate(-50%,-50%)",zIndex:4,display:"flex",alignItems:"center",gap:"5px",maxWidth:`${PILL_HALF*2-4}px`,padding:"3px 8px 3px 6px",borderRadius:"10px",background:PANEL(0.78),border:`0.5px solid ${C.bord}`,backdropFilter:"blur(4px)",cursor:"pointer"}}>
            <svg width="9" height="9" viewBox="0 0 10 10" style={{flexShrink:0,transform:`rotate(${pk.angle}deg)`}}><path d="M2 2 L8 5 L2 8" fill="none" stroke={C.cream} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round"/></svg>
            <span style={{...body("9px",C.cream),overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{pk.name}</span>
            <span style={{...body("8px",C.dim),flexShrink:0}}>{fmtDist(pk.dist)}</span>
          </div>
        ))}

        {/* Fixed controls (not part of pannable canvas) */}
        <div style={{position:"absolute",bottom:"80px",right:"14px",display:"flex",flexDirection:"column",gap:"6px",zIndex:4}}>
          <button onClick={()=>setMode("world")} title="World view" style={{width:"36px",height:"36px",borderRadius:"50%",background:PANEL(0.75),border:`0.5px solid ${C.bord}`,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(4px)"}}>
            <svg width="17" height="17" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="8" stroke={C.sageB} strokeWidth="1"/><ellipse cx="10" cy="10" rx="3.4" ry="8" stroke={C.sageB} strokeWidth="0.8"/><line x1="2" y1="10" x2="18" y2="10" stroke={C.sageB} strokeWidth="0.8"/><path d="M3.3 6 H16.7 M3.3 14 H16.7" stroke={C.sageB} strokeWidth="0.6"/></svg>
          </button>
          <button onClick={handleLocate} style={{width:"36px",height:"36px",borderRadius:"50%",background:PANEL(0.75),border:`0.5px solid ${C.bord}`,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(4px)"}}>
            {locating?<div style={{width:"12px",height:"12px",borderRadius:"50%",border:`1.5px solid ${C.sageB}`,borderTopColor:"transparent",animation:"spin 0.8s linear infinite"}}/>
            :<svg width="16" height="16" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="3" fill={C.sageB}/><circle cx="10" cy="10" r="7" stroke={C.sageB} strokeWidth="1" fill="none"/><line x1="10" y1="1" x2="10" y2="4" stroke={C.sageB} strokeWidth="1.2"/><line x1="10" y1="16" x2="10" y2="19" stroke={C.sageB} strokeWidth="1.2"/><line x1="1" y1="10" x2="4" y2="10" stroke={C.sageB} strokeWidth="1.2"/><line x1="16" y1="10" x2="19" y2="10" stroke={C.sageB} strokeWidth="1.2"/></svg>}
          </button>
          {(zoom!==1||pan.x!==0||pan.y!==0)&&(
            <button onClick={resetView} title="Reset view" style={{width:"36px",height:"36px",borderRadius:"50%",background:PANEL(0.75),border:`0.5px solid ${C.bord}`,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(4px)",...body("11px",C.muted)}}>
              ⌂
            </button>
          )}
          <div style={{width:"36px",padding:"4px 0",borderRadius:"8px",background:PANEL(0.75),border:`0.5px solid ${C.bord}`,display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(4px)",...body("8px",C.dim),whiteSpace:"nowrap",letterSpacing:"0"}}>
            {Math.round(zoom*100)}%
          </div>
        </div>
        {viewingCluster && (
          <div style={{position:"absolute",top:"14px",left:"50%",transform:"translateX(-50%)",zIndex:5,background:PANEL(0.85),border:`0.5px solid ${C.sageB}`,borderRadius:"6px",padding:"6px 14px",...body("11px",C.sageB),fontStyle:"italic",backdropFilter:"blur(4px)"}}>
            Viewing a distant place — not where you are now
          </div>
        )}

        <div style={{position:"absolute",bottom:0,left:0,right:0,background:`linear-gradient(${C.surf2}ee,${C.bg2}f8)`,borderTop:`0.5px solid ${C.bord}`,padding:"12px 18px 16px",zIndex:3,backdropFilter:"blur(6px)"}}>
          <div style={{...body("11px",C.dim),fontStyle:"italic",marginBottom:"6px"}}>The world is waiting.</div>
          <div style={{display:"flex",alignItems:"center",gap:"7px"}}>
            <div style={{width:"5px",height:"5px",borderRadius:"50%",background:C.sageB,boxShadow:`0 0 5px rgba(${C.sageRGB},0.6)`}}/>
            <span style={{...dsp("9px",C.muted,400,"0.14em")}}>PLACES ANCHORED: {placesCount}</span>
            {userEle!=null&&!viewingCluster&&<span style={{...dsp("9px",C.muted,400,"0.14em"),marginLeft:"8px"}}>ELEVATION: {fmtEle(userEle).toUpperCase()}</span>}
            {namedPeakCount>0&&<span style={{...dsp("9px",C.muted,400,"0.14em"),marginLeft:"8px"}}>PEAKS: {namedPeakCount}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}


function LibCard({ title, sub, prog, swatch }){
  return (
    <div style={{display:"flex",gap:"12px",alignItems:"center",padding:"10px 0",borderBottom:`0.5px solid ${C.bord}`,cursor:"pointer"}}>
      <div style={{width:"52px",height:"52px",borderRadius:"7px",background:swatch,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden"}}>
        <PresenceMark size={31} color={W(0.5)} sw={1.1}/>
      </div>
      <div style={{flex:1}}>
        <div style={{...body("14px",C.cream)}}>{title}</div>
        <div style={{...body("12px",C.muted)}}>{sub}</div>
        {prog!=null&&<div style={{height:"2px",background:C.bord,borderRadius:"2px",marginTop:"6px"}}><div style={{width:`${prog}%`,height:"100%",background:C.gold,borderRadius:"2px"}}/></div>}
      </div>
      <span style={{color:C.dim,fontSize:"14px"}}>›</span>
    </div>
  );
}
/* Small line-drawn lock, matching the app's icon style. */
function LockGlyph({ c, size=11 }){
  return (<svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>);
}

/* The Library reads as one codex, in the order the journey meets it:
   Anchors → Practices → Capacities → Centers → one section per path walked.
   Entries open in place (one at a time; tap the title again to close).
   Unread entries carry a small gold dot; locked entries collapse to one quiet
   line per section. */
function LibraryTab({ libReadAt={}, qualSessions=0, onLibRead, completedChapters=[], onOpenAnchor=()=>{}, openEntryId=null, onClearOpenEntry=()=>{}, collapsed={}, setCollapsed=()=>{}, classState=null, chantUnlocked=false }){
  const chapterActive = n => completedChapters.includes(n-1) || completedChapters.includes(n);
  const qp = classState?.questProgress||{};
  const chosen = classState?.chosenClasses||[];
  /* A path entry opens when its quest becomes active: the trial entry as soon as
     the path is chosen (it explains the trial), the first quest once the trial
     is done, each later quest once the one before it is done, mastery quests
     once their mastery level is reached. */
  const pathSkillUnlocked = (e) => {
    if(!classState) return false;
    if(e.unlockMastery) return chosen.includes(e.pathId) && Object.entries(e.unlockMastery).every(([c,l])=>classMasteryLevel(c, qp, classState.mastery)>=l);
    const chain = QUEST_CHAINS[e.pathId]||[];
    const q = chain.find(x=>x.id===e.skillUnlockQuest);
    if(!q) return false;
    if(qp[q.id]) return true;
    if(q.isTrial) return chosen.includes(e.pathId);
    if(q.minMastery) return chainComplete(e.pathId, qp) && masteryLevelFromXP(e.pathId, classState.mastery?.[e.pathId]?.xp||0) >= q.minMastery;
    const numbered = chain.filter(isChainQuest);
    const idx = numbered.findIndex(x=>x.id===q.id);
    if(idx===0){
      const cls=CLASS_BY_ID[e.pathId];
      const prog=classState.trialProgress?.[e.pathId]||{};
      return !!cls && cls.trial.every(st=>prog[st.type]);
    }
    if(idx>0) return !!qp[numbered[idx-1].id];
    return false;
  };
  const entryUnlocked = e => {
    if(e.skillUnlockQuest==="chant_unlock") return chantUnlocked;
    if(e.pathId) return pathSkillUnlocked(e);
    return !e.unlock || chapterActive(e.unlock);
  };
  const isRead = e => libReadAt[e.id]!==undefined;
  const entryColor = e => (e.pathId && AC(CLASS_BY_ID[e.pathId]?.accent)) || AC(STAT_COLORS[e.sc]) || C.sageB;

  /* ── sections, in journey order ── */
  const chainIdx = e => { const i=(QUEST_CHAINS[e.pathId]||[]).findIndex(q=>q.id===e.skillUnlockQuest); return i<0?99:i; };
  const groups = [];
  ["Anchors","Practices","Capacities","Centers"].forEach(s=>{
    const ord = e => e.skillUnlockQuest==="chant_unlock" ? 99 : (e.unlock||0);
    groups.push({ key:s, label:s, accent:null, path:false, all:LIBRARY_ENTRIES.filter(e=>e.section===s && !e.pathId).sort((a,b)=>ord(a)-ord(b)) });
  });
  CLASSES.forEach(c=>{
    const all = LIBRARY_ENTRIES.filter(e=>e.pathId===c.id).sort((a,b)=>chainIdx(a)-chainIdx(b));
    if(!all.length) return;
    if(!chosen.includes(c.id) && !all.some(entryUnlocked)) return;
    groups.push({ key:"path_"+c.id, label:c.name, accent:AC(c.accent), path:true, all });
  });
  groups.forEach(g=>{
    g.open = g.all.filter(entryUnlocked);
    /* Chant is a quiet discovery: it never shows as a locked entry */
    g.locked = g.all.filter(e=>!entryUnlocked(e) && e.skillUnlockQuest!=="chant_unlock");
  });

  const [openId,setOpenId]=useState(null);
  const rowRefs = useRef({});
  /* One section open at a time, like the entries. Starts on the first section
     with something unread, else the first section. */
  const [openGroup,setOpenGroup]=useState(()=>{
    const live=groups.filter(g=>g.open.length);
    return (live.find(g=>g.open.some(e=>!isRead(e)))||live[0])?.key||null;
  });
  const groupRefs = useRef({});
  const toggleGroup = (g) => {
    if(openGroup===g.key){ setOpenGroup(null); return; }
    setOpenGroup(g.key);
    if(openId && !g.open.some(e=>e.id===openId)) setOpenId(null);
    const el=groupRefs.current[g.key];
    if(el?.scrollIntoView) requestAnimationFrame(()=>el.scrollIntoView({block:"start",behavior:"smooth"}));
  };
  /* Bring a newly opened entry's title to the top (closing the previous one
     above it would otherwise shift it out of view). */
  useEffect(()=>{
    if(!openId) return;
    const el=rowRefs.current[openId];
    if(el?.scrollIntoView) requestAnimationFrame(()=>el.scrollIntoView({block:"start",behavior:"smooth"}));
  },[openId]);

  // Anchor type map for entries that open a session directly
  const ANCHOR_TYPE = {
    // Anchors apply to any practice, so they open generically ("ANCHOR NOW ↗")
    alignment:null, release:null, breath:null,
    // Practices
    sit_prac:"sitting", stand_prac:"standing", walk_prac:"walking", placed:"walking",
    // Capacities and Centers open with the remembered type
    str_cap:null, vit_cap:null, wil_cap:null, hrt_cap:null, voi_cap:null, wis_cap:null, ali_cap:null,
    presence_ctr:null, heart_ctr:null, wisdom_ctr:null,
  };

  const openEntry = (e) => {
    setOpenId(e.id);
    if(onLibRead) onLibRead(e.id);
  };
  const toggleEntry = (e) => { if(openId===e.id) setOpenId(null); else openEntry(e); };

  // External: when the Quest tab navigates here with a specific entry to open
  useEffect(()=>{
    if(!openEntryId) return;
    const entry = LIBRARY_ENTRIES.find(e=>e.id===openEntryId);
    if(entry && entryUnlocked(entry)){
      const g = groups.find(x=>x.open.some(e=>e.id===entry.id));
      if(g) setOpenGroup(g.key);
      openEntry(entry);
    }
    onClearOpenEntry();
  },[openEntryId]); // eslint-disable-line

  /* ── the open entry, in place ── */
  const renderBody = (e) => {
    const sq = ANCHOR_SUBQUESTS.find(a=>a.libId===e.id);
    const sqRead = sq ? libReadAt[e.id]!==undefined : false;
    const isPrac = sqRead && sq && qualSessions > libReadAt[e.id];
    return (
      <div style={{padding:"2px 2px 18px 16px"}}>
        {e.body.map((p,i)=>{
          /* "Jab: …", "Back breakfall: …" — a short leading label reads as a sub-heading */
          const m = p.match(/^([A-Z][A-Za-z' -]{1,24}):\s+/);
          return (
            <p key={i} style={{...body("14px",C.txt),lineHeight:"1.85",marginTop:i===0?"4px":"13px",marginBottom:0}}>
              {m ? (<><span style={{color:C.cream,fontWeight:600}}>{m[1]}:</span> {p.slice(m[0].length)}</>) : p}
            </p>
          );
        })}
        {e.practice && (
          <div style={{marginTop:"18px",padding:"13px 15px",background:`rgba(${C.sageRGB},0.06)`,border:`0.5px solid rgba(${C.sageRGB},0.2)`,borderRadius:"8px"}}>
            <div style={{...dsp("8px",C.sage,400,"0.14em"),marginBottom:"7px"}}>PRACTICE</div>
            <p style={{...body("13px",C.muted),lineHeight:"1.75",margin:0,fontStyle:"italic"}}>{e.practice}</p>
          </div>
        )}
        {e.id in ANCHOR_TYPE && (
          <button onClick={()=>onOpenAnchor(ANCHOR_TYPE[e.id])} style={{marginTop:"14px",width:"100%",padding:"12px",background:`rgba(${C.sageRGB},0.1)`,border:`0.5px solid ${C.sageB}`,borderRadius:"6px",cursor:"pointer",...dsp("10px",C.sageB,400,"0.18em")}}>
            {ANCHOR_TYPE[e.id] ? `ANCHOR NOW · ${ANCHOR_TYPE[e.id].toUpperCase()}` : "ANCHOR NOW ↗"}
          </button>
        )}
        {sq && (
          <div style={{marginTop:"12px",padding:"10px 12px",background:isPrac?`rgba(${C.sageRGB},0.06)`:`rgba(${C.goldRGB},0.07)`,border:`0.5px solid ${isPrac?C.sageB:C.goldDim}`,borderRadius:"6px"}}>
            <div style={{...body("11px",isPrac?C.sageB:C.gold),fontStyle:"italic"}}>
              {isPrac?"✓ Sub-quest complete":"Read ✓ — anchor once to complete this sub-quest"}
            </div>
          </div>
        )}
        <div style={{display:"flex",justifyContent:"center",marginTop:"14px"}}>
          <button onClick={()=>{
              /* close from the bottom: return to the entry's title, where a title tap would have left you */
              const el=rowRefs.current[e.id];
              setOpenId(null);
              if(el?.scrollIntoView) requestAnimationFrame(()=>el.scrollIntoView({block:"start"}));
            }} style={{background:"none",border:"none",cursor:"pointer",padding:"6px 14px",...dsp("8px",C.dim,400,"0.18em")}}>CLOSE ▴</button>
        </div>
      </div>
    );
  };

  const lockedText = g => {
    if(g.path) return g.open.length ? `${g.locked.length} more as you complete its quests` : "Opens as you complete its quests";
    const chap = Math.min(...g.locked.map(e=>e.unlock||0));
    const chapName = CHAPTER_META.find(c=>c.n===chap)?.title || `Chapter ${chap}`;
    return g.open.length ? `${g.locked.length} more with ${chapName}` : `Opens with ${chapName}`;
  };
  const anyPath = groups.some(g=>g.path);

  return (
    <div style={{padding:"4px 20px 110px"}}>
      <div style={{marginBottom:"10px"}}>
        <span style={{...dsp("9px",C.muted,400,"0.18em")}}>LIBRARY</span>
      </div>
      {/* Daily contemplation */}
      <div style={{padding:"2px 6px 22px",textAlign:"center"}}>
        <div style={{...body("13px",C.dim),fontStyle:"italic",lineHeight:"1.75"}}>&ldquo;{todayContemplation()}&rdquo;</div>
      </div>

      {groups.map(g=>{
        const hasOpen = g.open.length>0;
        if(!hasOpen && !g.locked.length) return null;
        const isCollapsed = hasOpen && openGroup!==g.key;
        const unread = g.open.filter(e=>!isRead(e)).length;
        return (
          <div key={g.key} ref={el=>{ groupRefs.current[g.key]=el; }} style={{marginBottom:isCollapsed?"14px":"24px",opacity:hasOpen?1:0.55,scrollMarginTop:"8px"}}>
            <button onClick={()=>hasOpen && toggleGroup(g)} aria-expanded={hasOpen?!isCollapsed:undefined}
              style={{display:"flex",alignItems:"center",gap:"7px",width:"100%",background:"none",border:"none",cursor:hasOpen?"pointer":"default",padding:"0 0 8px"}}>
              <span style={{...dsp("9px",g.accent||C.muted,400,"0.18em")}}>{g.label.toUpperCase()}</span>
              {hasOpen && <span style={{color:C.dim,fontSize:"9px",transform:isCollapsed?"rotate(-90deg)":"none",transition:"transform .2s"}}>▾</span>}
              <span style={{flex:1}}/>
              {unread>0 && <span style={{...body("10px",C.gold)}}>{unread} new</span>}
            </button>
            {!isCollapsed && (
              <div style={{borderTop:`0.5px solid ${C.bord}`}}>
                {g.open.map(e=>{
                  const isOpen = openId===e.id;
                  const col = entryColor(e);
                  return (
                    <div key={e.id} ref={el=>{ rowRefs.current[e.id]=el; }} style={{borderBottom:`0.5px solid ${C.bord}`,scrollMarginTop:"8px"}}>
                      <button onClick={()=>toggleEntry(e)} aria-expanded={isOpen}
                        style={{display:"flex",alignItems:"center",gap:"12px",width:"100%",background:"none",border:"none",padding:isOpen?"14px 2px 10px":"11px 2px",cursor:"pointer",textAlign:"left"}}>
                        <span style={{width:isOpen?"3px":"2px",height:isOpen?"32px":"26px",background:col,borderRadius:"1px",flexShrink:0}}/>
                        <span style={{flex:1,minWidth:0}}>
                          <span style={{display:"block",...body(isOpen?"18px":"14px",C.cream)}}>{e.title}</span>
                          {e.sub && <span style={{display:"block",...body("11px",C.muted),marginTop:"1px",fontStyle:isOpen?"italic":"normal"}}>{e.sub}</span>}
                        </span>
                        {!isRead(e) && !isOpen && <span aria-label="Unread" style={{width:"6px",height:"6px",borderRadius:"50%",background:C.gold,flexShrink:0}}/>}
                        <span style={{color:C.dim,fontSize:"12px",transform:isOpen?"rotate(90deg)":"none",transition:"transform .2s"}}>›</span>
                      </button>
                      {isOpen && renderBody(e)}
                    </div>
                  );
                })}
                {g.locked.length>0 && (
                  <div style={{display:"flex",alignItems:"center",gap:"9px",padding:"10px 4px",borderBottom:hasOpen?"none":`0.5px solid ${C.bord}`}}>
                    <LockGlyph c={C.dim}/>
                    <span style={{...body("12px",C.dim),fontStyle:"italic"}}>{lockedText(g)}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Before any path is chosen: one quiet line for what's ahead */}
      {!anyPath && (
        <div style={{marginBottom:"24px",opacity:0.55}}>
          <div style={{...dsp("9px",C.muted,400,"0.18em"),padding:"0 0 8px"}}>CLASSES</div>
          <div style={{display:"flex",alignItems:"center",gap:"9px",padding:"10px 4px",borderTop:`0.5px solid ${C.bord}`,borderBottom:`0.5px solid ${C.bord}`}}>
            <LockGlyph c={C.dim}/>
            <span style={{...body("12px",C.dim),fontStyle:"italic"}}>Each class you take adds its own entries</span>
          </div>
        </div>
      )}
      <AskGuide quiet/>
    </div>
  );
}

function JournalScreen({ onBack, onSave, onEntryChange, pendingInquiry=null, pendingReflection=null, restoreKinds=[], inquireUnlocked=false }){
  const [mood,setMood]=useState(null),[bdy,setBdy]=useState(null),[entry,setEntry]=useState(""),[saved,setSaved]=useState(false);
  /* mode: "normal" | "inquire" | "restore" | "reflect". Restore holds the
     Healer's journaled practices: Forgiveness, Gratitude (release entries),
     Deep Listening and Service (timed "tend" entries). Each kind appears once
     its quest is active. "reflect" is a
     guided reflection — an Act quest step: the chapter asks, you answer once.
     (Distinct from Inquire, which is the Sage's returnable living practice.) */
  const [mode,setMode]=useState(pendingReflection?"reflect":pendingInquiry?"inquire":"normal");
  const [question,setQuestion]=useState(pendingInquiry||"");
  const [restoreKind,setRestoreKind]=useState(null); // "Forgiveness" | "Gratitude" | "Deep Listening" | "Service"
  const [tendMins,setTendMins]=useState("");
  const kind = mode==="restore" ? (restoreKinds.includes(restoreKind)?restoreKind:restoreKinds[0]||null) : null;
  const isRelease = kind==="Forgiveness" || kind==="Gratitude";
  const isTimed = kind==="Deep Listening" || kind==="Service";
  useEffect(()=>{ if(pendingInquiry){ setMode("inquire"); setQuestion(pendingInquiry); } },[pendingInquiry]);
  useEffect(()=>{ if(pendingReflection){ setMode("reflect"); } },[pendingReflection]);

  const canSave = entry.trim() && (mode!=="inquire" || question.trim());
  const save=()=>{
    if(!canSave) return;
    const date=new Date().toISOString().slice(0,10);
    const e={text:entry.trim(),mood,body:bdy,date};
    if(mode==="inquire"){ e.tag="inquire"; e.question=question.trim(); }
    else if(mode==="reflect" && pendingReflection){ e.tag="reflection"; e.refId=pendingReflection.refId; e.prompt=pendingReflection.prompt; }
    else if(mode==="restore" && isTimed){ e.tag="tend"; e.tendKind=kind; const m=parseFloat(tendMins); if(!isNaN(m)&&m>0) e.tendMinutes=m; }
    else if(mode==="restore" && isRelease){ e.tag="release"; e.releaseKind=kind; }
    onSave(e);
    setSaved(true);
    setTimeout(()=>{setEntry("");setMood(null);setBdy(null);setSaved(false);setTendMins("");},1100);
  };

  const modeTabs=[["normal","Entry"]];
  if(inquireUnlocked) modeTabs.push(["inquire","Inquire"]);
  if(restoreKinds.length) modeTabs.push(["restore","Restore"]);

  return (
    <Overlay title={mode==="reflect"?"Reflection":"Journal"} onBack={onBack}>
      {mode==="reflect" && pendingReflection && (
        <div style={{background:INK(0.03),border:`0.5px solid ${C.bord}`,borderLeft:`2px solid ${C.gold}66`,borderRadius:"6px",padding:"12px 14px",marginBottom:"16px"}}>
          <div style={{...dsp("8px",C.gold,400,"0.2em"),marginBottom:"6px"}}>{(pendingReflection.label||"GUIDED REFLECTION").toUpperCase()}</div>
          <div style={{...body("13px",C.cream),fontStyle:"italic",lineHeight:"1.75"}}>{pendingReflection.prompt}</div>
        </div>
      )}
      {mode!=="reflect" && modeTabs.length>1 && (
        <div style={{display:"flex",background:C.surf,borderRadius:"6px",border:`0.5px solid ${C.bord}`,marginBottom:"16px",overflow:"hidden"}}>
          {modeTabs.map(([id,l])=>(
            <button key={id} onClick={()=>setMode(id)} style={{flex:1,padding:"9px",border:"none",cursor:"pointer",background:mode===id?`rgba(${C.sageRGB},0.1)`:"transparent",borderBottom:mode===id?`1.5px solid ${C.sageB}`:"1.5px solid transparent",...dsp("9px",mode===id?C.sageB:C.muted,400,"0.12em")}}>{l.toUpperCase()}</button>
          ))}
        </div>
      )}

      {mode==="inquire" && (
        <div style={{marginBottom:"16px"}}>
          <div style={{...body("12px",C.muted),marginBottom:"7px"}}>The question you're sitting with</div>
          <input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="What am I resisting?"
            style={{width:"100%",background:C.surf,border:`0.5px solid ${C.bord}`,borderRadius:"6px",color:C.cream,...body("15px"),padding:"11px 12px",boxSizing:"border-box",outline:"none",fontStyle:"italic",caretColor:C.sageB}}/>
        </div>
      )}

      {mode==="restore" && (
        <div style={{marginBottom:"16px"}}>
          <div style={{...body("12px",C.muted),marginBottom:"7px"}}>What are you recording?</div>
          <Chips opts={restoreKinds} sel={kind} onSel={setRestoreKind}/>
          {isTimed && <>
            <div style={{...body("12px",C.muted),marginTop:"14px",marginBottom:"7px"}}>About how long did it last?</div>
            <input type="number" min="0" inputMode="decimal" value={tendMins} onChange={e=>setTendMins(e.target.value)} placeholder="minutes"
              style={{width:"120px",background:C.surf,border:`0.5px solid ${C.bord}`,borderRadius:"6px",color:C.cream,...body("15px"),padding:"9px 12px",boxSizing:"border-box",outline:"none",caretColor:C.sageB}}/>
          </>}
        </div>
      )}

      {mode==="normal" && <>
        <SL title="How are you right now?"/>
        <div style={{marginBottom:"14px"}}><div style={{...body("12px",C.muted),marginBottom:"7px"}}>Mood</div><Chips opts={MOODS} sel={mood} onSel={setMood}/></div>
        <div style={{marginBottom:"22px"}}><div style={{...body("12px",C.muted),marginBottom:"7px"}}>Body</div><Chips opts={BODY} sel={bdy} onSel={setBdy}/></div>
      </>}

      <SL title={mode==="inquire"?"Sit with it. Then answer.":mode==="restore"?(kind==="Gratitude"?"What's still good?":kind==="Forgiveness"?"What are you setting down?":"Reflect"):"Entry"}/>
      <textarea value={entry} onChange={e=>{setEntry(e.target.value);setSaved(false);onEntryChange&&onEntryChange(e.target.value);}} placeholder={mode==="inquire"?"Let the question work on you before you work on it…":mode==="reflect"?"Begin wherever it starts.":mode==="restore"?(kind==="Gratitude"?"What's still true, still good, never taken?":kind==="Forgiveness"?"Name it. You don't have to excuse it, just set it down.":"What happened? What did you notice?"):"What do you notice right now?"} rows={7} style={{width:"100%",background:C.surf,border:`0.5px solid ${C.bord}`,borderRadius:"6px",color:C.txt,...body("15px"),padding:"12px",resize:"none",boxSizing:"border-box",outline:"none",lineHeight:"1.7",caretColor:C.sageB}}/>
      <button onClick={save} style={{marginTop:"10px",padding:"10px 20px",background:canSave&&!saved?`rgba(${C.sageRGB},0.12)`:"transparent",border:`0.5px solid ${canSave&&!saved?C.sageB:C.bord}`,...dsp("9px",canSave&&!saved?C.sageB:C.muted,400,"0.14em"),cursor:"pointer",borderRadius:"6px"}}>{saved?"✓ SAVED":"SAVE ENTRY"}</button>
    </Overlay>
  );
}

/* ── Log chart attribution ──
   Each session goes to the classes of its class activities (split evenly);
   with none, to Sit / Stand / Walk by its form (a plain Train counts for
   Warrior, Restore for Healer). Dailies of your own go to their tied classes.
   Within a group, the amount is split across the activities done in it. */
const LOG_BASE = { sitting:"Sit", standing:"Stand", walking:"Walk" };
const LOG_BASE_CLASS = { train:"warrior", restore:"healer" };
function activityClassOf(a){
  if(!a) return null;
  if(a.category && FUND_OWNER[a.category]) return FUND_OWNER[a.category];
  /* the most specific class that teaches it (advanced classes are listed last) */
  const cids=Object.keys(PATH_SKILL_NAMES).filter(c=>PATH_SKILL_NAMES[c]?.has(a.name));
  return cids.length ? cids[cids.length-1] : null;
}
function logShares(s){
  const acts=(s.activities||[]).filter(Boolean);
  const byGroup={};
  acts.forEach(a=>{ const c=activityClassOf(a); if(c){ (byGroup[c]=byGroup[c]||[]).push(a.name); } });
  let groups=Object.keys(byGroup);
  if(!groups.length && s.classIds?.length) groups=s.classIds.filter(c=>CLASS_BY_ID[c]);
  if(!groups.length){
    const g = LOG_BASE[s.typeId] || LOG_BASE_CLASS[s.typeId] || (s.logged ? null : "Sit");
    if(!g) return [];
    groups=[g];
    if(LOG_BASE[s.typeId]) byGroup[g]=acts.map(a=>a.name);
  }
  const out=[];
  groups.forEach(g=>{
    const names=[...new Set(byGroup[g]||[])];
    const label = names.length ? null : (CLASS_BY_ID[g] ? (s.logged && !acts.length ? s.type : "General") : "No activity");
    if(names.length) names.forEach(n=>out.push({group:g, item:n, w:1/groups.length/names.length}));
    else out.push({group:g, item:label||"General", w:1/groups.length});
  });
  return out;
}
/* A colour between two hex colours, t from 0 to 1. */
function mixHex(a,b,t){
  const p=h=>{ h=h.replace("#",""); if(h.length===3) h=h.split("").map(x=>x+x).join(""); return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)); };
  try{ const A=p(a), B=p(b); return "#"+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,"0")).join(""); }catch(e){ return a; }
}
/* n shades of one colour, from deep to light, the base colour in the middle. */
function shadesOf(hex,n){
  if(n<=1) return [hex];
  return Array.from({length:n},(_,i)=>{ const t=i/(n-1)*2-1; return t<0 ? mixHex(hex,"#1b1b1b",-t*0.45) : mixHex(hex,"#ffffff",t*0.5); });
}

function LogsScreen({ onBack, sessions, jEntries }){
  const [tab,setTab]=useState("charts"),[exp,setExp]=useState(null);
  const [range,setRange]=useState("week"); // "week" | "month" | "3months" — charts tab only
  const [metric,setMetric]=useState("min");  // "min" | "xp"
  const [focus,setFocus]=useState(null);     // null = overview; else a group (Sit/Stand/Walk or a class id)
  const TC={"Sit":C.gold,"Stand":C.sage,"Walk":C.slate,"Move":"#b06a52","Train":"#9b8550","Create":"#6b9e8e","Serve":"#b8834a","Anchor":`rgba(${C.sageRGB},0.55)`};
  const todayISO=new Date().toISOString().slice(0,10);
  const formatDate=d=>{
    if(!d)return "";
    if(d===todayISO)return "Today";
    if(d.match(/^\d{4}-\d{2}-\d{2}$/))return new Date(d+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"});
    return d; // legacy strings pass through
  };
  const dm={};
  sessions.forEach(s=>{ const k=s.date==="Today"?todayISO:(s.date||todayISO); if(!dm[k])dm[k]={ss:[],ee:[]}; dm[k].ss.push(s); });
  jEntries.forEach(e=>{
    /* normalise: entries saved today group with today's sessions */
    const key=e.date&&e.date.match(/^\d{4}-\d{2}-\d{2}$/)?e.date:todayISO;
    if(!dm[key])dm[key]={ss:[],ee:[]};
    dm[key].ee.push(e);
  });
  const dates=Object.keys(dm).sort((a,b)=>b.localeCompare(a));
  return (
    <Overlay title="Logs" onBack={onBack}>
      <div style={{display:"flex",background:C.surf,borderRadius:"6px",border:`0.5px solid ${C.bord}`,marginBottom:"18px",overflow:"hidden"}}>
        {[["timeline","Timeline"],["charts","Charts"]].map(([id,l])=>(
          <button key={id} onClick={()=>setTab(id)} style={{flex:1,padding:"9px",border:"none",cursor:"pointer",background:tab===id?`rgba(${C.sageRGB},0.1)`:"transparent",borderBottom:tab===id?`1.5px solid ${C.sageB}`:"1.5px solid transparent",...dsp("9px",tab===id?C.sageB:C.muted,400,"0.12em")}}>{l.toUpperCase()}</button>
        ))}
      </div>
      {tab==="timeline" && (dates.length===0
        ? <div style={{...body("13px",C.muted),fontStyle:"italic"}}>Nothing recorded yet.</div>
        : dates.map(date=>{
            const{ss,ee}=dm[date], ps=ss.filter(s=>s.type!=="Anchor");
            const mins=ps.reduce((a,s)=>a+s.duration,0), xp=ss.reduce((a,s)=>a+(s.xp||0),0), anch=ss.filter(s=>s.type==="Anchor").length;
            const isOpen=exp===date, sum=[];
            if(ps.length)sum.push(`${ps.length} practice${ps.length>1?"s":""} · ${mins} min`);
            if(anch)sum.push(`${anch} anchor${anch>1?"s":""}`);
            if(xp)sum.push(`+${xp} XP`); if(ee.length)sum.push(`${ee.length} entr${ee.length>1?"ies":"y"}`);
            return (
              <div key={date} style={{marginBottom:"7px"}}>
                <button onClick={()=>setExp(isOpen?null:date)} style={{width:"100%",background:isOpen?`rgba(${C.sageRGB},0.08)`:C.surf,border:`0.5px solid ${isOpen?C.sageB:C.bord}`,borderRadius:"6px",padding:"13px 15px",display:"flex",justifyContent:"space-between",alignItems:"center",cursor:"pointer"}}>
                  <div style={{textAlign:"left"}}><div style={{...dsp("11px",isOpen?C.sageB:C.cream)}}>{formatDate(date)}</div><div style={{...body("11px",C.muted),marginTop:"2px"}}>{sum.join(" · ")||"—"}</div></div>
                  <span style={{color:C.muted,fontSize:"11px",display:"inline-block",transform:isOpen?"rotate(180deg)":"none"}}>▾</span>
                </button>
                {isOpen&&(
                  <div style={{background:C.surf2,border:`0.5px solid ${C.bord}`,borderTop:"none",borderRadius:"0 0 6px 6px",padding:"13px 15px"}}>
                    {ps.map((s,i)=>(
                      <div key={i} style={{marginBottom:"12px"}}>
                        <div style={{display:"flex",justifyContent:"space-between",marginBottom:"5px"}}>
                          <div style={{display:"flex",alignItems:"center",gap:"7px"}}><div style={{width:"2.5px",height:"13px",background:TC[s.type]||C.muted,borderRadius:"2px"}}/><span style={{...body("14px",C.cream)}}>{s.type}</span></div>
                          <span style={{...body("12px",C.gold)}}>{s.duration} min</span>
                        </div>
                        {s.tags?.length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:"4px",paddingLeft:"10px",marginBottom:"4px"}}>{s.tags.map((tg,j)=><span key={j} style={{...body("10px",C.muted),border:`0.5px solid ${C.bord}`,padding:"1px 6px",borderRadius:"10px"}}>{tg}</span>)}</div>}
                        {s.activities?.some(a=>s.loggedCounts?.[a.id]!=null) && (
                          <div style={{display:"flex",flexWrap:"wrap",gap:"4px",paddingLeft:"10px",marginBottom:"4px"}}>
                            {s.activities.filter(a=>s.loggedCounts?.[a.id]!=null).map((a,j)=>{
                              const v=s.loggedCounts[a.id];
                              const display = a.unit==="minutes" ? `${v.toFixed(1)} min` : `${v}${a.unit?" "+a.unit:""}`;
                              return <span key={j} style={{fontSize:"10px",color:C.cream,background:INK(0.04),border:`0.5px solid ${C.bord}`,padding:"1px 7px",borderRadius:"10px"}}>{a.name}: {display}</span>;
                            })}
                          </div>
                        )}
                        {s.reflection&&<div style={{...body("12px",C.muted),fontStyle:"italic",paddingLeft:"10px",lineHeight:"1.5"}}>"{s.reflection}"</div>}
                        <div style={{display:"flex",flexWrap:"wrap",gap:"4px",paddingLeft:"10px",marginTop:"5px"}}>
                          {(s.xp||0)>0&&<span style={{fontSize:"10px",color:C.gold,background:C.goldFt,border:`0.5px solid ${C.goldDim}`,padding:"1px 7px",borderRadius:"10px"}}>+{s.xp} XP</span>}
                          {Object.entries(s.sg||{}).filter(([,v])=>v>0).map(([k,v])=><span key={k} style={{fontSize:"10px",color:C.sageB,background:`rgba(${C.sageRGB},0.08)`,border:`0.5px solid ${C.bord}`,padding:"1px 7px",borderRadius:"10px",textTransform:"capitalize"}}>{k} +{v}</span>)}
                        </div>
                      </div>
                    ))}
                    {anch>0&&<div style={{...body("11px",`rgba(${C.sageRGB},0.6)`),paddingTop:"8px",borderTop:ps.length?`0.5px solid ${C.bord}`:"none"}}>{anch} anchor{anch>1?"s":""}</div>}
                    {ee.length>0&&(
                      <div style={{borderTop:(ps.length||anch>0)?`0.5px solid ${C.bord}`:"none",paddingTop:(ps.length||anch>0)?"12px":"0",marginTop:(ps.length||anch>0)?"8px":"0"}}>
                        <div style={{...dsp("7.5px",C.sage,400,"0.18em"),marginBottom:"10px"}}>JOURNAL</div>
                        {ee.map((e,i)=>(
                          <div key={i} style={{marginBottom:i<ee.length-1?"14px":"0"}}>
                            <div style={{display:"flex",gap:"5px",marginBottom:"6px"}}>
                              {e.mood&&<span style={{fontSize:"10px",color:C.gold,border:`0.5px solid ${C.goldDim}`,padding:"1px 7px",borderRadius:"10px"}}>{e.mood}</span>}
                              {e.body&&<span style={{fontSize:"10px",color:C.muted,border:`0.5px solid ${C.bord}`,padding:"1px 7px",borderRadius:"10px"}}>{e.body}</span>}
                              {e.tag==="reflection"&&<span style={{fontSize:"10px",color:C.gold,border:`0.5px solid ${C.goldDim}`,padding:"1px 7px",borderRadius:"10px"}}>Reflection</span>}
                            </div>
                            {(e.question||e.prompt)&&<div style={{...body("11px",C.muted),fontStyle:"italic",lineHeight:"1.5",marginBottom:"5px"}}>{e.question||e.prompt}</div>}
                            <div style={{...body("13px",C.txt),lineHeight:"1.65",fontStyle:"italic"}}>"{e.text}"</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          }))}
      {tab==="charts" && (()=>{
        const todayISO=new Date().toISOString().slice(0,10);
        const RANGE_DAYS={week:7,month:30,"3months":90};
        const daysBack=RANGE_DAYS[range];
        const order=Array.from({length:daysBack},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(daysBack-1-i));return d.toISOString().slice(0,10);});
        // Build per-day, per-type minutes
        const dayData={};
        order.forEach(d=>{ dayData[d]={}; });
        const BASE_COL={Sit:C.gold, Stand:C.sage, Walk:C.slate};
        const groupName = g => BASE_COL[g] ? g : (CLASS_BY_ID[g]?.name || g);
        const groupCol = g => BASE_COL[g] || AC(CLASS_BY_ID[g]?.accent || "#888888");
        const groupRank = g => BASE_COL[g] ? ["Sit","Stand","Walk"].indexOf(g) : 3+CLASSES.findIndex(c=>c.id===g);
        const groupTotals={};
        sessions.filter(s=>s.type!=="Anchor").forEach(s=>{
          const d=s.date==="Today"?todayISO:(s.date||todayISO);
          if(!dayData[d]) return; // outside the selected range — not counted in this chart
          const amt = metric==="xp" ? (s.xp||0) : (s.duration||0);
          if(!(amt>0)) return;
          logShares(s).forEach(sh=>{
            if(focus && sh.group!==focus) return;
            const key = focus ? sh.item : sh.group;
            dayData[d][key]=(dayData[d][key]||0)+amt*sh.w;
            if(!focus) groupTotals[sh.group]=(groupTotals[sh.group]||0)+amt*sh.w;
          });
        });
        /* Series in the legend: only what was logged in this range. */
        const seriesTotals={};
        Object.values(dayData).forEach(m=>Object.entries(m).forEach(([k,v])=>{ seriesTotals[k]=(seriesTotals[k]||0)+v; }));
        const series = focus
          ? Object.keys(seriesTotals).sort((a,b)=>(a==="General"||a==="No activity")-(b==="General"||b==="No activity") || seriesTotals[b]-seriesTotals[a])
          : Object.keys(seriesTotals).sort((a,b)=>groupRank(a)-groupRank(b));
        const shades = focus ? shadesOf(groupCol(focus), series.length) : [];
        const TC = Object.fromEntries(series.map((k,i)=>[k, focus ? shades[i] : groupCol(k)]));
        const seriesName = k => focus ? k : groupName(k);
        const unit = metric==="xp" ? "XP" : "minutes";
        /* Every calendar day in range gets its own bar, empty or not — the
           axis represents the actual range you asked for, not just the
           days that happened to have data. Only the LABEL density thins out
           for longer ranges (a label under all 90 daily bars would just be
           unreadable clutter); the bars themselves are always one-per-day. */
        const labelEvery = range==="week" ? 1 : range==="month" ? 5 : 15;
        const activeDays = order.map((d,i)=>{
          const showLabel = i%labelEvery===0 || d===todayISO;
          let label = "";
          if(showLabel){
            if(range==="week") label = d===todayISO?"Today":d.slice(8);
            else label = new Date(d+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"});
          }
          return { key:d, label, data: dayData[d]||{} };
        });
        const maxMins=Math.max(metric==="xp"?60:30,...activeDays.map(b=>Object.values(b.data||{}).reduce((a,v)=>a+v,0)));
        const chartH=120, chartW=290;
        const perSlot=(chartW-20)/Math.max(activeDays.length,1);
        const barW=Math.max(1, Math.min(32, perSlot*0.72));
        const barX=(i)=> 10 + i*perSlot + (perSlot-barW)/2;
        const typesUsed=series;
        return (
          <div>
            <div style={{display:"flex",gap:"6px",marginBottom:"14px"}}>
              {[["week","Week"],["month","Month"],["3months","3 Months"]].map(([id,label])=>(
                <button key={id} onClick={()=>setRange(id)}
                  style={{flex:1,padding:"7px 6px",borderRadius:"6px",cursor:"pointer",textAlign:"center",
                    background:range===id?`rgba(${C.sageRGB},0.12)`:"transparent",
                    border:`0.5px solid ${range===id?C.sageB:C.bord}`,
                    ...body("11px",range===id?C.sageB:C.muted)}}>
                  {label}
                </button>
              ))}
            </div>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"8px"}}>
              <SL title={focus ? `${groupName(focus)} · ${unit} by day` : `${metric==="xp"?"XP":"Minutes"} · by day`}/>
              <div role="group" aria-label="Measure" style={{display:"flex",gap:"2px",marginBottom:"10px",flexShrink:0}}>
                {[["min","MIN"],["xp","XP"]].map(([id,l])=>(
                  <button key={id} aria-pressed={metric===id} onClick={()=>setMetric(id)}
                    style={{padding:"4px 9px",borderRadius:"5px",cursor:"pointer",background:metric===id?`rgba(${C.sageRGB},0.12)`:"none",
                      border:`0.5px solid ${metric===id?C.sageB:C.bord}`,...dsp("8.5px",metric===id?C.cream:C.muted,400,"0.12em")}}>{l}</button>
                ))}
              </div>
            </div>
            <div style={{background:C.surf,border:`0.5px solid ${C.bord}`,borderRadius:"10px",padding:"16px 12px 10px",marginBottom:"16px"}}>
              {activeDays.length===0
                ? <div style={{...body("12px",C.muted),fontStyle:"italic",textAlign:"center",padding:"20px 0"}}>No sessions yet.</div>
                : <svg width="100%" viewBox={`0 0 ${chartW} ${chartH+32}`} style={{display:"block",overflow:"visible"}}>
                    {/* grid lines */}
                    {[0.25,0.5,0.75,1].map((r,i)=>(
                      <line key={i} x1="10" y1={chartH*(1-r)} x2={chartW-10} y2={chartH*(1-r)} stroke={C.bord} strokeWidth="0.5" strokeDasharray="3,3"/>
                    ))}
                    {[0.25,0.5,0.75,1].map((r,i)=>(
                      <text key={i} x="6" y={chartH*(1-r)+3} textAnchor="end" fontSize="7" fill={C.dim} fontFamily="Cinzel,serif">{Math.round(maxMins*r)}</text>
                    ))}
                    {/* bars */}
                    {activeDays.map((bucket,i)=>{
                      const data=bucket.data||{};
                      const types=Object.entries(data);
                      let yOff=0;
                      return (
                        <g key={bucket.key}>
                          {types.sort((a,b)=>series.indexOf(a[0])-series.indexOf(b[0])).map(([type,mins])=>{
                            const h=(mins/maxMins)*chartH;
                            const y=chartH-yOff-h;
                            yOff+=h;
                            return <rect key={type} x={barX(i)} y={y} width={barW} height={h} fill={TC[type]||C.muted} rx="2" opacity="0.85"
                              onClick={focus?undefined:()=>setFocus(type)} style={{cursor:focus?"default":"pointer"}}/>;
                          })}
                          <text x={barX(i)+barW/2} y={chartH+14} textAnchor="middle" fontSize="7.5" fill={C.muted} fontFamily="Cinzel,serif">{bucket.label}</text>
                        </g>
                      );
                    })}
                    {/* baseline */}
                    <line x1="10" y1={chartH} x2={chartW-10} y2={chartH} stroke={C.bord} strokeWidth="0.75"/>
                  </svg>
              }
              {/* legend */}
              <div style={{display:"flex",flexWrap:"wrap",gap:"10px",marginTop:"6px",paddingTop:"8px",borderTop:`0.5px solid ${C.bord}`}}>
                {focus && (
                  <button onClick={()=>setFocus(null)} aria-label="Back to all"
                    style={{display:"flex",alignItems:"center",gap:"4px",background:"none",border:`0.5px solid ${C.bord}`,borderRadius:"10px",padding:"1px 8px",cursor:"pointer",...body("11px",C.sageB)}}>← All</button>
                )}
                {typesUsed.length===0 && <span style={{...body("11px",C.dim),fontStyle:"italic"}}>Nothing logged in this range{metric==="min"?" with minutes":""}.</span>}
                {typesUsed.map(type=>{
                  const Tag = focus ? "div" : "button";
                  return (
                    <Tag key={type} {...(focus?{}:{onClick:()=>setFocus(type), "aria-label":`Show ${seriesName(type)} by activity`})}
                      style={{display:"flex",alignItems:"center",gap:"5px",background:"none",border:"none",padding:0,cursor:focus?"default":"pointer"}}>
                      <div style={{width:"8px",height:"8px",borderRadius:"2px",background:TC[type]||C.muted,flexShrink:0}}/>
                      <span style={{...body("11px",C.muted),textDecoration:focus?"none":"underline",textDecorationColor:C.bord,textUnderlineOffset:"3px"}}>{seriesName(type)}</span>
                    </Tag>
                  );
                })}
              </div>
            </div>
            <SL title="All time"/>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"10px"}}>
              {[{l:"Sessions",v:sessions.filter(s=>s.type!=="Anchor").length},{l:"Total minutes",v:sessions.reduce((a,s)=>a+(s.type!=="Anchor"?s.duration:0),0)},{l:"XP cultivated",v:sessions.reduce((a,s)=>a+(s.xp||0),0)},{l:"Days practiced",v:new Set(sessions.filter(s=>s.type!=="Anchor").map(s=>s.date)).size}].map(({l,v})=>(
                <div key={l} style={{background:C.surf,border:`0.5px solid ${C.bord}`,borderRadius:"8px",padding:"14px"}}><div style={{...body("11px",C.muted),marginBottom:"5px"}}>{l}</div><div style={{...dsp("19px",C.goldB)}}>{v}</div></div>
              ))}
            </div>
          </div>
        );
      })()}
    </Overlay>
  );
}

function Toggle({ on, onToggle }){
  return (
    <button onClick={onToggle} style={{width:"42px",height:"24px",borderRadius:"12px",border:`0.5px solid ${on?C.sageB:C.bord}`,background:on?`rgba(${C.sageRGB},0.2)`:"transparent",cursor:"pointer",position:"relative",transition:"all .2s",flexShrink:0,padding:0}}>
      <div style={{position:"absolute",top:"2px",left:on?"20px":"2px",width:"18px",height:"18px",borderRadius:"50%",background:on?C.sageB:C.muted,transition:"left .2s, background .2s"}}/>
    </button>
  );
}

function SettingsScreen({ onBack, name, setName, theme, setTheme,
  timerVisibility, setTimerVisibility,
    devMode, enableDevMode, disableDevMode, exportData, applyImport, resetData,
    fontScale, setFontScale,
    cloudUser, cloudSyncing, cloudMsg, onSaveCloud, onLoadCloud, onDeleteCloud, onSignOut, onVerified,
    autoCloudSync, setAutoCloudSync }){
  const [resetConfirm,setResetConfirm]=useState(false);
  const [deleteCloudConfirm,setDeleteCloudConfirm]=useState(false);
  const [importDone,setImportDone]=useState(false);
  const [cloudEmail,setCloudEmail]=useState("");
  const [cloudCode,setCloudCode]=useState("");
  const [otpStep,setOtpStep]=useState("email"); // email|code|error
  const [otpStatus,setOtpStatus]=useState("idle"); // idle|sending|verifying
  const [otpError,setOtpError]=useState("");
  const fileInputRef = useRef(null);

  const handleSendCode = async () => {
    if(!cloudEmail.trim()||otpStatus==="sending") return;
    setOtpStatus("sending"); setOtpError("");
    const {ok,error} = await sbSendOTP(cloudEmail.trim());
    if(ok){ setOtpStep("code"); setOtpStatus("idle"); }
    else{ setOtpError(error||"Failed to send"); setOtpStatus("idle"); }
  };

  const handleVerifyCode = async () => {
    if(!cloudCode.trim()||otpStatus==="verifying") return;
    setOtpStatus("verifying"); setOtpError("");
    const res = await sbVerifyOTP(cloudEmail.trim(), cloudCode.trim());
    if(res.ok){
      localStorage.setItem(CLOUD_TOKEN_KEY, res.access_token);
      if(res.refresh_token) localStorage.setItem(CLOUD_REFRESH_KEY, res.refresh_token);
      // bubble up to App
      onVerified(res.access_token, res.user);
      setOtpStep("email"); setOtpStatus("idle"); setCloudCode(""); setCloudEmail("");
    } else {
      setOtpError(res.error||"Invalid code"); setOtpStatus("idle");
    }
  };

  const handleFileImport = (e) => {
    const file = e.target.files?.[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        applyImport(data);
        setImportDone(true);
        setTimeout(()=>setImportDone(false), 2500);
      } catch(err){ alert("Import failed: "+err.message); }
    };
    reader.readAsText(file);
    e.target.value = "";
  };
  return (
    <Overlay title="Settings" onBack={onBack} devBadge={
      <button onClick={devMode?disableDevMode:enableDevMode} style={{position:"absolute",top:"6px",left:"50%",transform:"translateX(-50%)",zIndex:5,background:"none",border:"none",cursor:"pointer",padding:"2px 5px",fontSize:"8px",fontFamily:"monospace",letterSpacing:"0.12em",color:devMode?"rgba(180,100,100,0.85)":"rgba(150,150,150,0.3)",lineHeight:1}}>DEV</button>
    }>
      <SL title="Guidance"/>
      <AskGuide/>
      <div style={{height:"18px"}}/>
      <SL title="Preferences"/>
      <CheckFeedbackSetting/>
      <div style={{padding:"12px 0",borderBottom:`0.5px solid ${C.bord}`}}>
        <div style={{...body("14px",C.cream),marginBottom:"2px"}}>Display Anchor Time</div>
        <div style={{...body("11px",C.dim),fontStyle:"italic",marginBottom:"10px"}}>How much you see while the session is running</div>
        <div style={{display:"flex",gap:"6px"}}>
          {[["reveal","Tap to Reveal"],["hidden","Hidden"],["visible","Visible"]].map(([id,label])=>(
            <button key={id} onClick={()=>setTimerVisibility(id)}
              style={{flex:1,padding:"8px 6px",borderRadius:"6px",cursor:"pointer",textAlign:"center",
                background:timerVisibility===id?`rgba(${C.sageRGB},0.12)`:"transparent",
                border:`0.5px solid ${timerVisibility===id?C.sageB:C.bord}`,
                ...body("11px",timerVisibility===id?C.sageB:C.muted)}}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div style={{padding:"16px 0 4px"}}>
        <div style={{...body("14px",C.cream),marginBottom:"10px"}}>Theme</div>
        <div style={{display:"flex",gap:"8px"}}>
          {THEME_CHOICES.map(key=>{
            const on=theme===key;
            const isSys=key==="system";
            const t = isSys ? {label:"System", bg:THEMES.light.bg, surf2:THEMES.charcoal.bg, bord:THEMES.light.bord} : THEMES[key];
            return (
              <button key={key} onClick={()=>setTheme(key)} style={{flex:1,padding:"7px 4px",borderRadius:"6px",cursor:"pointer",background:on?`rgba(${C.sageRGB},0.1)`:"transparent",border:"none",display:"flex",flexDirection:"column",alignItems:"center",gap:"5px",transition:"all .2s"}}>
                <div style={{width:"24px",height:"24px",borderRadius:"50%",background:t.bg,border:`1px solid ${on?C.sageB:t.bord}`,overflow:"hidden",position:"relative"}}>
                  <div style={{position:"absolute",bottom:0,left:0,right:0,height:"50%",background:t.surf2}}/>
                  <div style={{position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",width:"8px",height:"8px",borderRadius:"50%",background:ACCENTS.gold,opacity:0.9,zIndex:1}}/>
                </div>
                <span style={{...body("8px",on?C.cream:C.muted)}}>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{padding:"12px 0 4px",borderBottom:`0.5px solid ${C.bord}`}}>
        <div style={{...body("14px",C.cream),marginBottom:"10px"}}>Font Size</div>
        <div style={{display:"flex",gap:"8px"}}>
          {[{k:1.0,l:"Small"},{k:1.15,l:"Medium"},{k:1.25,l:"Large"}].map(({k,l})=>{
            const on=fontScale===k;
            return (
              <button key={k} onClick={()=>setFontScale(k)} style={{flex:1,padding:"8px 4px",borderRadius:"6px",cursor:"pointer",background:on?`rgba(${C.sageRGB},0.08)`:"transparent",border:`0.5px solid ${on?C.sageB:"transparent"}`,transition:"all .2s",...dsp("9px",on?C.cream:C.muted,400,"0.1em")}}>{l}</button>
            );
          })}
        </div>
      </div>

      <div style={{marginTop:"26px"}}>
        <SL title="Account"/>
        <div style={{...body("12px",C.muted),marginBottom:"6px"}}>Name</div>
        <input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" style={{width:"100%",background:C.surf,border:`0.5px solid ${C.bord}`,borderRadius:"6px",color:C.txt,...body("15px"),padding:"11px 12px",outline:"none",caretColor:C.sageB,boxSizing:"border-box",marginBottom:"16px"}}/>

        {/* Cloud Sync */}
        <SL title="Cloud Sync"/>
        {SB_URL ? (
          cloudUser ? (
            <div style={{marginBottom:"16px"}}>
              <div style={{...body("11px",C.muted),marginBottom:"10px"}}>{cloudUser.email}</div>
              {cloudMsg&&(
                <div style={{...body("11px",cloudMsg.type==="ok"?C.sageB:"rgba(220,120,120,0.9)"),marginBottom:"8px",fontStyle:"italic"}}>{cloudMsg.text}</div>
              )}
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:`0.5px solid ${C.bord}`,marginBottom:"10px"}}>
                <div style={{flex:1,paddingRight:"12px"}}>
                  <div style={{...body("14px",C.cream)}}>Auto-sync to cloud</div>
                  <div style={{...body("11px",C.dim),fontStyle:"italic"}}>Saves automatically as you practice — survives reinstalling the app</div>
                </div>
                <Toggle on={autoCloudSync} onToggle={()=>setAutoCloudSync(v=>!v)}/>
              </div>
              <div style={{display:"flex",gap:"8px",marginBottom:"8px"}}>
                <button onClick={onSaveCloud} disabled={cloudSyncing} style={{flex:1,padding:"9px",background:`rgba(${C.sageRGB},0.08)`,border:`0.5px solid ${C.sageB}`,borderRadius:"4px",cursor:"pointer",...dsp("9px",C.sageB,400,"0.12em")}}>
                  {cloudSyncing?"…":"↑ SAVE TO CLOUD"}
                </button>
                <button onClick={onLoadCloud} disabled={cloudSyncing} style={{flex:1,padding:"9px",background:"transparent",border:`0.5px solid ${C.bord}`,borderRadius:"4px",cursor:"pointer",...dsp("9px",C.muted,400,"0.12em")}}>
                  {cloudSyncing?"…":"↓ LOAD FROM CLOUD"}
                </button>
              </div>
              <button onClick={onSignOut} style={{width:"100%",padding:"7px",background:"transparent",border:"none",cursor:"pointer",...body("10px",C.dim),fontStyle:"italic"}}>Sign out</button>

              {/* Delete cloud save — only removes the remote copy; this
                  device's own local save is untouched either way. */}
              {!deleteCloudConfirm
                ? <button onClick={()=>setDeleteCloudConfirm(true)} style={{width:"100%",padding:"7px",marginTop:"6px",background:"transparent",border:"none",cursor:"pointer",...body("10px","rgba(180,100,100,0.7)"),fontStyle:"italic"}}>Delete cloud save</button>
                : <div style={{border:`0.5px solid rgba(180,60,60,0.4)`,borderRadius:"6px",padding:"12px",background:"rgba(180,60,60,0.06)",marginTop:"8px"}}>
                    <div style={{...body("12px","rgba(220,140,140,0.9)"),marginBottom:"10px"}}>Delete the cloud copy of your save? Your device keeps its own data — this only removes what's stored remotely.</div>
                    <div style={{display:"flex",gap:"8px"}}>
                      <button onClick={()=>{onDeleteCloud();setDeleteCloudConfirm(false);}} disabled={cloudSyncing} style={{flex:1,padding:"8px",background:"rgba(180,60,60,0.15)",border:`0.5px solid rgba(180,60,60,0.5)`,borderRadius:"4px",cursor:"pointer",...dsp("9px","rgba(220,120,120,0.9)",400,"0.12em")}}>
                        {cloudSyncing?"…":"CONFIRM DELETE"}
                      </button>
                      <button onClick={()=>setDeleteCloudConfirm(false)} style={{flex:1,padding:"8px",background:"transparent",border:`0.5px solid ${C.bord}`,borderRadius:"4px",cursor:"pointer",...dsp("9px",C.muted,400,"0.12em")}}>CANCEL</button>
                    </div>
                  </div>}
            </div>
          ) : (
            <div style={{marginBottom:"16px"}}>
              {otpStep==="code" ? (
                <>
                  <div style={{...body("11px",C.muted),marginBottom:"10px",fontStyle:"italic"}}>Code sent to {cloudEmail}</div>
                  <input value={cloudCode} onChange={e=>setCloudCode(e.target.value.replace(/\D/g,"").slice(0,6))}
                    onKeyDown={e=>e.key==="Enter"&&handleVerifyCode()}
                    placeholder="6-digit code" type="text" inputMode="numeric" maxLength={6}
                    style={{width:"100%",padding:"9px 10px",background:C.bg,border:`0.5px solid ${C.bord}`,borderRadius:"4px",color:C.txt,...body("16px"),outline:"none",caretColor:C.sageB,boxSizing:"border-box",marginBottom:"8px",textAlign:"center",letterSpacing:"0.3em"}}/>
                  {otpError&&<div style={{...body("10px","rgba(220,120,120,0.9)"),marginBottom:"8px",textAlign:"center"}}>{otpError}</div>}
                  <button onClick={handleVerifyCode} disabled={cloudCode.length<6||otpStatus==="verifying"}
                    style={{width:"100%",padding:"9px",background:`rgba(${C.sageRGB},0.08)`,border:`0.5px solid ${cloudCode.length===6?C.sageB:C.bord}`,borderRadius:"4px",cursor:cloudCode.length===6?"pointer":"default",...dsp("9px",cloudCode.length===6?C.sageB:C.dim,400,"0.14em")}}>
                    {otpStatus==="verifying"?"VERIFYING…":"CONFIRM CODE"}
                  </button>
                  <button onClick={()=>{setOtpStep("email");setOtpStatus("idle");setCloudCode("");setOtpError("");}}
                    style={{width:"100%",padding:"6px",background:"none",border:"none",cursor:"pointer",...body("10px",C.dim),fontStyle:"italic",marginTop:"4px"}}>← different email</button>
                </>
              ) : (
                <>
                  <input value={cloudEmail} onChange={e=>setCloudEmail(e.target.value)}
                    onKeyDown={e=>e.key==="Enter"&&handleSendCode()}
                    placeholder="your@email.com" type="email"
                    style={{width:"100%",padding:"9px 10px",background:C.bg,border:`0.5px solid ${C.bord}`,borderRadius:"4px",color:C.txt,...body("13px"),outline:"none",caretColor:C.sageB,boxSizing:"border-box",marginBottom:"8px"}}/>
                  {otpError&&<div style={{...body("10px","rgba(220,120,120,0.9)"),marginBottom:"8px",textAlign:"center"}}>{otpError}</div>}
                  <button onClick={handleSendCode} disabled={!cloudEmail.trim()||otpStatus==="sending"}
                    style={{width:"100%",padding:"9px",background:`rgba(${C.sageRGB},0.08)`,border:`0.5px solid ${cloudEmail.trim()?C.sageB:C.bord}`,borderRadius:"4px",cursor:cloudEmail.trim()?"pointer":"default",...dsp("9px",cloudEmail.trim()?C.sageB:C.dim,400,"0.14em")}}>
                    {otpStatus==="sending"?"SENDING…":"SEND CODE"}
                  </button>
                  <div style={{...body("10px",C.dim),fontStyle:"italic",marginTop:"6px",textAlign:"center"}}>A 6-digit code will arrive in your email.</div>
                </>
              )}
            </div>
          )
        ) : (
          <div style={{...body("11px",C.dim),fontStyle:"italic",marginBottom:"16px"}}>Cloud sync not configured.</div>
        )}

        {/* Backup / Restore */}
        <input ref={fileInputRef} type="file" accept=".json" onChange={handleFileImport} style={{display:"none"}}/>
        <div style={{display:"flex",gap:"8px",marginBottom:"6px"}}>
          <button onClick={exportData} style={{flex:1,padding:"9px",background:"transparent",border:`0.5px solid ${C.bord}`,borderRadius:"4px",cursor:"pointer",...dsp("9px",C.muted,400,"0.12em")}}>↓ BACKUP</button>
          <button onClick={()=>fileInputRef.current?.click()} style={{flex:1,padding:"9px",background:importDone?`rgba(${C.sageRGB},0.1)`:"transparent",border:`0.5px solid ${importDone?C.sageB:C.bord}`,borderRadius:"4px",cursor:"pointer",...dsp("9px",importDone?C.sageB:C.muted,400,"0.12em")}}>
            {importDone?"✓ RESTORED":"↑ RESTORE"}
          </button>
        </div>
        {(()=>{ const d=checkStorage(); return (
          <div style={{...body("9px",C.dim),marginBottom:"10px",fontStyle:"italic"}}>
            Storage — device: {d.ls?"✓":"✕"} · cloud: {d.ws?"✓":"✕"}{!d.ls&&!d.ws?" (use Backup to save your data)":""}
          </div>
        );})()}

        {/* Reset */}
        {!resetConfirm
          ? <button onClick={()=>setResetConfirm(true)} style={{width:"100%",padding:"9px",background:"transparent",border:`0.5px solid rgba(180,60,60,0.3)`,borderRadius:"4px",cursor:"pointer",...dsp("9px","rgba(180,100,100,0.7)",400,"0.12em")}}>RESET ALL DATA</button>
          : <div style={{border:`0.5px solid rgba(180,60,60,0.4)`,borderRadius:"6px",padding:"12px",background:"rgba(180,60,60,0.06)"}}>
              <div style={{...body("12px","rgba(220,140,140,0.9)"),marginBottom:"10px"}}>Delete all data permanently? This cannot be undone.</div>
              <div style={{display:"flex",gap:"8px"}}>
                <button onClick={resetData} style={{flex:1,padding:"8px",background:"rgba(180,60,60,0.15)",border:`0.5px solid rgba(180,60,60,0.5)`,borderRadius:"4px",cursor:"pointer",...dsp("9px","rgba(220,120,120,0.9)",400,"0.12em")}}>CONFIRM RESET</button>
                <button onClick={()=>setResetConfirm(false)} style={{flex:1,padding:"8px",background:"transparent",border:`0.5px solid ${C.bord}`,borderRadius:"4px",cursor:"pointer",...dsp("9px",C.muted,400,"0.12em")}}>CANCEL</button>
              </div>
            </div>}
        <div style={{...body("11px",C.dim),fontStyle:"italic",marginTop:"8px",lineHeight:"1.5"}}>Export your data, import a backup, or reset everything to start fresh.</div>
      </div>
    </Overlay>
  );
}

const INIT_S=[];

/* ── PERSISTENCE ────────────────────────────────────────────────────────────
   window.storage (artifact-native, async) is the durable store across builds.
   localStorage is a synchronous cache layer. Saves are debounced and also
   flushed on pagehide/visibilitychange so a reload can't lose recent state. */
const STORAGE_KEY = "ascend_state_v1";

/* Detect which storage backends actually work in this environment.
   In sandboxed iframes localStorage may throw; window.storage may be absent. */
const STORAGE_DIAG = { ls:false, ws:false, checked:false };
function checkStorage(){
  if(STORAGE_DIAG.checked) return STORAGE_DIAG;
  try { localStorage.setItem("__t","1"); localStorage.removeItem("__t"); STORAGE_DIAG.ls=true; } catch {}
  try { STORAGE_DIAG.ws = !!(typeof window!=="undefined" && window.storage?.set); } catch {}
  STORAGE_DIAG.checked = true;
  return STORAGE_DIAG;
}

function loadPersisted(){
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}
async function loadFromArtifactStorage(){
  if(typeof window==="undefined" || !window.storage?.get) return null;
  try {
    const r = await window.storage.get(STORAGE_KEY);
    return r?.value ? JSON.parse(r.value) : null;
  } catch { return null; }
}
function writeStorage(json){
  const d = checkStorage();
  if(d.ls){ try { localStorage.setItem(STORAGE_KEY, json); } catch {} }
  if(d.ws){
    try {
      const p = window.storage.set(STORAGE_KEY, json);
      if(p?.catch) p.catch(()=>{});
    } catch {}
  }
}

/* ── SUPABASE CLOUD SYNC ─────────────────────────────────────────────────── */
const _env = (typeof window!=="undefined" && window._ascendEnv) || {};
const SB_URL = _env.SUPABASE_URL || "";
const SB_KEY  = _env.SUPABASE_KEY  || "";
const CLOUD_TOKEN_KEY = "ascend_cloud_token";
const CLOUD_REFRESH_KEY = "ascend_cloud_refresh";

async function sbSendOTP(email){
  if(!SB_URL||!SB_KEY) return {ok:false,error:"Not configured"};
  try{
    const r=await fetch(`${SB_URL}/auth/v1/otp`,{
      method:"POST",
      headers:{"Content-Type":"application/json","apikey":SB_KEY},
      body:JSON.stringify({email,create_user:true})
    });
    return {ok:r.ok,error:r.ok?null:(await r.json()).message};
  }catch(e){return {ok:false,error:e.message};}
}

async function sbVerifyOTP(email,token){
  if(!SB_URL||!SB_KEY) return {ok:false,error:"Not configured"};
  try{
    const r=await fetch(`${SB_URL}/auth/v1/verify`,{
      method:"POST",
      headers:{"Content-Type":"application/json","apikey":SB_KEY},
      body:JSON.stringify({type:"email",token,email})
    });
    const d=await r.json();
    if(!r.ok) return {ok:false,error:d.message||d.error_description||"Invalid code"};
    return {ok:true,access_token:d.access_token,refresh_token:d.refresh_token,user:d.user};
  }catch(e){return {ok:false,error:e.message};}
}

async function sbGetUser(token){
  if(!SB_URL||!SB_KEY||!token) return null;
  try{
    const r=await fetch(`${SB_URL}/auth/v1/user`,{
      headers:{"Authorization":`Bearer ${token}`,"apikey":SB_KEY}
    });
    return r.ok?(await r.json()):null;
  }catch{return null;}
}

async function sbRefreshToken(refreshToken){
  if(!SB_URL||!SB_KEY||!refreshToken) return null;
  try{
    const r=await fetch(`${SB_URL}/auth/v1/token?grant_type=refresh_token`,{
      method:"POST",
      headers:{"Content-Type":"application/json","apikey":SB_KEY},
      body:JSON.stringify({refresh_token:refreshToken})
    });
    if(!r.ok) return null;
    const d=await r.json();
    return {access_token:d.access_token,refresh_token:d.refresh_token,user:d.user};
  }catch{return null;}
}

async function sbSaveData(token,userId,data){
  if(!SB_URL||!SB_KEY||!token) return false;
  try{
    const r=await fetch(`${SB_URL}/rest/v1/user_data`,{
      method:"POST",
      headers:{"Content-Type":"application/json","Authorization":`Bearer ${token}`,"apikey":SB_KEY,"Prefer":"resolution=merge-duplicates"},
      body:JSON.stringify({user_id:userId,data,updated_at:new Date().toISOString()})
    });
    return r.ok;
  }catch{return false;}
}

async function sbLoadData(token,userId){
  if(!SB_URL||!SB_KEY||!token) return null;
  try{
    const r=await fetch(`${SB_URL}/rest/v1/user_data?user_id=eq.${userId}&select=data`,{
      headers:{"Authorization":`Bearer ${token}`,"apikey":SB_KEY}
    });
    if(!r.ok) return null;
    const rows=await r.json();
    return rows?.[0]?.data||null;
  }catch{return null;}
}

async function sbDeleteData(token,userId){
  if(!SB_URL||!SB_KEY||!token) return false;
  try{
    const r=await fetch(`${SB_URL}/rest/v1/user_data?user_id=eq.${userId}`,{
      method:"DELETE",
      headers:{"Authorization":`Bearer ${token}`,"apikey":SB_KEY}
    });
    return r.ok;
  }catch{return false;}
}

/* Guarded cloud save: peeks at what's already in the cloud before overwriting
   it. Refuses to push if the cloud's total XP is HIGHER than the local save's
   — this is what stops an empty/wiped/lower-progress local state (a fresh
   reinstall mid-restore, a dev-mode wipe, a second device with less progress)
   from silently clobbering further-along progress that already exists in the
   cloud. Total XP is used rather than the displayed Presence Level since it's
   strictly more precise — any real difference in level implies a difference
   in XP in the same direction, but XP also distinguishes two saves that
   happen to sit at the same level with different real progress underneath. */
async function sbSaveDataGuarded(token,userId,localBlob){
  try{
    const cloudData = await sbLoadData(token,userId);
    const localXP = localBlob?.ch?.totalXP ?? 0;
    const cloudXP = cloudData?.ch?.totalXP ?? -1; // -1 so a first-ever save always proceeds
    if(cloudXP > localXP) return false; // cloud is further along — refuse, don't clobber it
    return await sbSaveData(token,userId,localBlob);
  }catch{ return false; }
}

export default function AscendApp(){
  /* hydrate once on mount */
  const P = useMemo(loadPersisted, []);

  const [tab,setTab]=useState("cultivate"); // the app always opens on Cultivate
  /* What the Cultivate map has selected ("center" or a path id). A per-device
     convenience, kept outside the save blob. */
  const [cultSel,setCultSelState]=useState(()=>{ try{ return localStorage.getItem("ascend_cultivate_sel")||"center"; }catch(e){ return "center"; } });
  const setCultSel=v=>{ setCultSelState(v); try{ localStorage.setItem("ascend_cultivate_sel", v); }catch(e){} };
  const [anchStartType,setAnchStartType]=useState(null);
  const [anchPractice,setAnchPractice]=useState(null); // activity id of the practice a session opens with
  const [anchFull,setAnchFull]=useState(false); // true: show the full Sit/Stand/Walk set (Presence practice), not the active class's list
  const [anchPracticeId,setAnchPracticeId]=useState(null); // picker entry the session opens on (a base type or "f:<fundId>")
  /* Paths / My Path, and what My Path has selected — per-device conveniences. */
  const lsGet=(k,d)=>{ try{ return localStorage.getItem(k)||d; }catch(e){ return d; } };
  const lsSet=(k,v)=>{ try{ localStorage.setItem(k,v); }catch(e){} };
  const [cultModeRaw,setCultModeState]=useState(()=>lsGet("ascend_cultivate_mode",null));
  const setCultMode=v=>{ setCultModeState(v); lsSet("ascend_cultivate_mode",v); };
  const [mySel,setMySelState]=useState(()=>lsGet("ascend_mypath_sel","center"));
  const setMySel=v=>{ setMySelState(v); lsSet("ascend_mypath_sel",v); };
  const [questLineReq,setQuestLineReq]=useState(null);
  const [sessionPath,setSessionPath]=useState(null); // name of the path the running session cultivates, if any
  const [sessionClass,setSessionClass]=useState(null); // id of that path — its trial step counts from this session
  const [scr,setScr]=useState(null);
  const [journalDraft,setJournalDraft]=useState("");
  const [savePending,setSavePending]=useState(null);

  /* Navigate away — prompts to save if journal has unsaved text */
  const navigateTo = (action) => {
    if(scr==="journal" && journalDraft.trim()){
      setSavePending(()=>action);
    } else {
      setJournalDraft(""); setScr(null); setOpenClassQuest(null); setOpenChantQuest(false); setJustCompletedQuest(null); action();
    }
  };
  const [anch,setAnch]=useState(false);
  const [anchInitType,setAnchInitType]=useState(P.anchInitType || "sitting");
  const [libOpenId,setLibOpenId]=useState(null);
  const [cloudToken,setCloudToken]=useState(()=>{ try{ return localStorage.getItem(CLOUD_TOKEN_KEY)||null; }catch{ return null; } });
  const [cloudUser,setCloudUser]=useState(null);
  const [cloudSyncing,setCloudSyncing]=useState(false);
  const [cloudMsg,setCloudMsg]=useState(null); // {type:"ok"|"err", text}
  const [capacities,setCapacities]=useState(false);
  const [chaptersRead,setChaptersRead]=useState(P.chaptersRead??[]);
  const [libReadAt,setLibReadAt]=useState(P.libReadAt??{});
  const [activities,setActivities]=useState(()=>migrateActivityMetadata(P.activities??[]));
  const addActivity=(name,stat,practiceType,category)=>setActivities(p=>[...p,{id:`act_${Date.now()}_${Math.random().toString(36).substr(2,4)}`,name,stat,practiceType,...(category?{category}:{})}]);
  const deleteActivity=id=>setActivities(p=>p.filter(a=>a.id!==id));
  /* Add a practice inside a class Fundamental (a category like Strengthen). */
  const addCategoryItem=(f,{name,unit})=>setActivities(p=>p.some(a=>a.name.toLowerCase()===name.toLowerCase()) ? p
    : [...p,{id:`act_${Date.now()}_${Math.random().toString(36).slice(2,6)}`, name, stat:f.stat, practiceType:f.practiceType||"train", unit, category:f.id, count:0}]);
  // onboarding: "brand" | "intro" | "done"
  const [onboarding,setOnboarding]=useState(P.onboardingDone ? "done" : "brand");
  const [nameInput,setNameInput]=useState("");
  const [ob1Scene,setOb1Scene]=useState(0);
  const [ob1ParaPage,setOb1ParaPage]=useState(0);
  const [obFade,setObFade]=useState(false);
  const [obPractices,setObPractices]=useState(false);
  const [obAnchorOpen,setObAnchorOpen]=useState(false);
  const [ob1FadeStep,setOb1FadeStep]=useState(0); // 0=nothing, 1=heading, 2=text, 3=button

  const [types,setTypes]=useState(P.types ?? TYPES);
  const [library,setLibrary]=useState(P.library ?? Object.fromEntries(TYPES.map(t=>[t.id,[]])));
  const [sessions,setSessions]=useState(()=>migrateSessionNames(P.sessions ?? INIT_S));
  const [pathView,setPathView]=useState(null); // classId whose Path portal is open
  const [jEnt,setJEnt]=useState(P.jEnt ?? [
  ]);
  const [ch,setCh]=useState(migrateCh(P.ch) ?? {name:"",totalXP:0,title:"Seeker",stats:{vit:0,str:0,wil:0,hrt:0,voi:0,wis:0,ali:0},_statsFmt:"xp"});
  const [pins,setPins]=useState(P.pins ?? []);
  const [revealZones,setRevealZones]=useState(P.revealZones ?? []);
  const revealZonesRef=useRef(revealZones); revealZonesRef.current=revealZones; // read-only mirror for interval callbacks
  const [zonesMigrated,setZonesMigrated]=useState(P.zonesMigrated ?? false);
  const [libCollapsed,setLibCollapsed]=useState(P.libCollapsed ?? {});
  const [completedChapters,setCompletedChapters]=useState(P.completedChapters ?? []);
  const [classState,setClassState]=useState(()=>migrateClassState(P.classState ?? freshClassState(), P.activities??[]));
  const [way,setWay]=useState(()=>migrateWay(P.way));           // The Way — forged in Act II
  const [pendingReflection,setPendingReflection]=useState(null); // guided reflection routed to Journal
  const [chantUnlocked,setChantUnlocked]=useState(P.chantUnlocked ?? false);
  const [openChantQuest,setOpenChantQuest]=useState(false);
  const [actCollapsed,setActCollapsed]=useState(P.actCollapsed ?? {});
  const [classCollapsed,setClassCollapsed]=useState(P.classCollapsed ?? false);
  /* Which class quest is open in the reader, if any: {classId, questId} */
  const [openClassQuest,setOpenClassQuest]=useState(null);
  const [showActComplete,setShowActComplete]=useState(false);
  /* Set the moment ANY quest completes (session-save, Tend, Reflect, or
     journalEntry path) — a brief, calm confirmation, not a celebration banner.
     Cleared once the player dismisses it. */
  const [justCompletedQuest,setJustCompletedQuest]=useState(null); // {title, accent, kind, isCapstone} | null

  /* Generic completion notification — designed so ANY quest source can call
     this with the same shape: Act I chapters today, and later Chant, the
     class chains, or future user-created quests, without rebuilding the
     mechanism each time. `kind` is just a label for the header text
     ("CHAPTER COMPLETE" vs "QUEST COMPLETE" etc.) — add new kinds freely. */
  const notifyQuestComplete = ({title, accent=C.gold, kind="QUEST COMPLETE", isCapstone=false}) => {
    setJustCompletedQuest({title, accent, kind, isCapstone});
  };

  /* Pending inquiry question to pre-fill the journal with, if any. */
  const [pendingInquiry,setPendingInquiry]=useState(null);
  const [hasAnchored,setHasAnchored]=useState(P.hasAnchored ?? false);
  const [devMode,setDevMode]=useState(false);
  const [theme,setTheme]=useState(P.theme ?? "system");
  const [,setSysThemeTick]=useState(0);
  const [fontScale,setFontScale]=useState(P.fontScale ?? 1.0);
  const [guidedSession,setGuidedSession]=useState(()=>{
    /* One-time migration, computed once at load — not a recurring check.
       Guided cues are intro-quest scaffolding; if this save already had
       Chapter 2 done when it was written (e.g. an older save from before
       this rule existed), correct it right here, once, at hydration.
       The forward-looking half of this — turning cues off the moment
       Chapter 2 is actually completed during a live session — lives at
       the completion event itself (onCompleteChapter below), not here. */
    if((P.completedChapters??[]).includes(2)) return false;
    return P.guidedSession ?? true;
  });
  const [timerVisibility,setTimerVisibility]=useState(P.timerVisibility ?? "reveal"); // "visible" | "hidden" | "reveal"
  const [lastKnownPos,setLastKnownPos]=useState(P.lastKnownPos ?? null); // real GPS fix, persisted — survives reload, so the map opens where you actually are, not recomputed from pin data each time
  const lastKnownPosRef=useRef(lastKnownPos); lastKnownPosRef.current=lastKnownPos;
  const [autoCloudSync,setAutoCloudSync]=useState(P.autoCloudSync ?? true);
  const [splashImgLoaded,setSplashImgLoaded]=useState(false);
  applyTheme(theme);
  useEffect(()=>{ try{ document.title="Ascend: Infinite Potential"; }catch(e){} },[]);
  /* System theme follows the device live: re-render when it flips light/dark. */
  useEffect(()=>{
    if(theme!=="system" || !window.matchMedia) return;
    const mq=window.matchMedia("(prefers-color-scheme: dark)");
    const onChange=()=>{ applyTheme("system"); setSysThemeTick(n=>n+1); };
    try{ mq.addEventListener("change", onChange); }catch(e){ try{ mq.addListener(onChange); }catch(_){} }
    return ()=>{ try{ mq.removeEventListener("change", onChange); }catch(e){ try{ mq.removeListener(onChange); }catch(_){} } };
  },[theme]);
  // Fade out the HTML loading splash when React mounts
  useEffect(()=>{
    const s=document.getElementById("splash");
    if(s){ s.style.transition="opacity 0.6s"; s.style.opacity="0"; setTimeout(()=>s?.remove(),650); }
  },[]);

  // One-time migration — fold any pins created before reveal zones existed into zones.
  // Runs once ever, gated by a flag, so it never re-runs and never double-counts.
  useEffect(()=>{
    if(zonesMigrated) return;
    const geoPins=pins.filter(p=>p.lat!=null&&p.lng!=null);
    if(geoPins.length===0){ setZonesMigrated(true); return; }
    let zs=[];
    geoPins.forEach(p=>{ zs=updateRevealZones(zs, p.lat, p.lng); });
    setRevealZones(zs);
    setZonesMigrated(true);
  },[]); // eslint-disable-line

  /* ── OVERPASS QUEUE — nature geometry + peaks for every anchored zone ──
     One request in flight at a time, across both kinds of job (Overpass
     throttles parallel requests and can answer an overloaded call with an
     empty result). Each tick takes the job nearest to where you last were,
     geometry before peaks, so a fresh anchor never waits behind zones on
     another continent. "In flight" lives in a ref, never on the zone, so a
     reload mid-fetch can't persist a stuck flag (the old persisted
     fetchPending could strand a zone forever — it's ignored now).
       geometry needed: never fetched, or the zone has drifted/grown past the
                        area that was fetched (geoCenter + fetchedRadius)
       peaks needed:    z.peaks not an array yet ([] = fetched, none found) */
  const overpassBusy=useRef(false);
  useEffect(()=>{
    const needsGeo=zoneNeedsGeo;
    const needsPeaks=z=> !Array.isArray(z.peaks);
    const tick=()=>{
      if(overpassBusy.current) return;
      const here=lastKnownPosRef.current;
      const jobs=[];
      revealZonesRef.current.forEach((z,i)=>{
        const d=here?haversineM(here.lat,here.lng,z.lat,z.lng):-i; // no position: newest first
        if(needsGeo(z))   jobs.push({z,kind:"geo",  d, rank:0});
        if(needsPeaks(z)) jobs.push({z,kind:"peaks",d, rank:1});
      });
      if(!jobs.length) return;
      jobs.sort((a,b)=>(a.d-b.d)||(a.rank-b.rank));
      const {z,kind}=jobs[0];
      const at={lat:z.lat,lng:z.lng}, fetchR=zoneFetchR(z);
      overpassBusy.current=true;
      const done=()=>{ overpassBusy.current=false; };
      if(kind==="geo"){
        fetchZoneGeometry(at.lat,at.lng,fetchR).then(geo=>{
          done();
          if(!geo) return; // offline/throttled — retried next tick
          setRevealZones(zs=>zs.map(x=>x.id===z.id?{...x,water:geo.water,rivers:geo.rivers,forest:geo.forest,
            fetchedRadius:fetchR,geoCenter:at,fetchPending:false}:x));
          setTimeout(tick, 2500); // keep the queue moving when there's a backlog
        });
      } else {
        fetchZonePeaks(at.lat,at.lng).then(peaks=>{
          done();
          if(peaks==null) return;
          setRevealZones(zs=>zs.map(x=>x.id===z.id?{...x,peaks}:x));
          setTimeout(tick, 2500);
        });
      }
    };
    const first=setTimeout(tick, 600);
    const interval=setInterval(tick, 15000);
    return ()=>{ clearTimeout(first); clearInterval(interval); };
  },[revealZones.length, revealZones.filter(z=>z.summit).length]);

  /* Zone upkeep: legacy seen-marking + summit detection (see maintainZones). */
  useEffect(()=>{
    const next=maintainZones(revealZones, pins);
    if(next) setRevealZones(next);
  },[revealZones, pins]);

  /* Ascents — match pins to peaks, then award each summit session once. */
  useEffect(()=>{
    const next=matchPinsToPeaks(pins, revealZones);
    if(next) setPins(next);
  },[pins, revealZones]);
  useEffect(()=>{
    if(!classState) return;
    const ready=pins.filter(p=>p.peakId && !p.ascentChecked);
    if(!ready.length) return;
    const have={...(classState.ascents||{})}, won={}, awards=[];
    ready.forEach(pin=>{
      if(!Array.isArray(pin.acts)) return; // pins from before Ascents existed carry no session detail
      const rec={peakId:pin.peakId, peak:pin.peakName, date:pin.date};
      (classState.chosenClasses||[]).forEach(cid=>{
        const cap=(QUEST_CHAINS[cid]||[]).find(q=>q.isCapstone);
        if(!cap || have[cap.id] || won[cap.id]) return;
        if(!questActiveOrDone(cid, cap.id, classState.questProgress, trialComplete, classState.mastery?.[cid]?.xp||0)) return;
        if(!pin.acts.some(n=>PATH_SKILL_NAMES[cid]?.has(n) || activities.some(a=>a.name===n && a.category && FUND_OWNER[a.category]===cid))) return;
        won[cap.id]=rec; awards.push(`${cap.title}`);
      });
      ACT_CAPSTONES.forEach(a=>{
        if(have[a.key] || won[a.key]) return;
        if(!(completedChapters.includes(a.chapter) || completedChapters.includes(a.chapter-1))) return;
        won[a.key]=rec; awards.push(`${a.label}`);
      });
    });
    const ids=new Set(ready.map(p=>p.id));
    setPins(ps=>ps.map(p=>ids.has(p.id)?{...p, ascentChecked:true}:p));
    if(awards.length){
      setClassState(cs=>({...cs, ascents:{...(cs.ascents||{}), ...won}}));
      const peak=Object.values(won)[0]?.peak||"the summit";
      notifyQuestComplete({title:awards.join(" · "), accent:C.gold, kind:`ASCENT · ${peak.toUpperCase()}`, isCapstone:true});
    }
  },[pins, classState, completedChapters]);

  // Restore cloud session — refresh silently if access token expired
  useEffect(()=>{
    if(!cloudToken) return;
    if(!SB_URL||!SB_KEY) return; // not configured, keep token as-is
    sbGetUser(cloudToken).then(async u=>{
      if(u){ setCloudUser(u); return; }
      // Access token expired — try refresh
      const stored=localStorage.getItem(CLOUD_REFRESH_KEY);
      if(stored){
        const refreshed=await sbRefreshToken(stored);
        if(refreshed){
          localStorage.setItem(CLOUD_TOKEN_KEY,refreshed.access_token);
          if(refreshed.refresh_token) localStorage.setItem(CLOUD_REFRESH_KEY,refreshed.refresh_token);
          setCloudToken(refreshed.access_token);
          if(refreshed.user) setCloudUser(refreshed.user);
        } else {
          // Both tokens dead — clear and ask to sign in again
          localStorage.removeItem(CLOUD_TOKEN_KEY);
          localStorage.removeItem(CLOUD_REFRESH_KEY);
          setCloudToken(null);
        }
      } else {
        localStorage.removeItem(CLOUD_TOKEN_KEY);
        setCloudToken(null);
      }
    });
  },[]);


  /* ── Dev mode helpers ── */
  const enableDevMode = () => {
    setDevMode(true);
    setCh({name:"Dev",totalXP:0,title:"Seeker",stats:{vit:0,str:0,wil:0,hrt:0,voi:0,wis:0,ali:0}});
    setSessions([]); setJEnt([]); setPins([]); setRevealZones([]); setZonesMigrated(true); setActivities([]); setChaptersRead([]); setLibReadAt({});
    setTypes(TYPES); setLibrary(Object.fromEntries(TYPES.map(t=>[t.id,[]])));
    setCompletedChapters([]); setHasAnchored(false); setClassState(freshClassState()); setChantUnlocked(false); setWay(freshWay());
    setOnboarding("brand"); setScr(null); setAnch(false);
  };
  const disableDevMode = () => {
    const Pr=loadPersisted();
    setDevMode(false);
    setCh(migrateCh(Pr.ch)??{name:"",totalXP:0,title:"Seeker",stats:{vit:0,str:0,wil:0,hrt:0,voi:0,wis:0,ali:0},_statsFmt:"xp"});
    setSessions(migrateSessionNames(Pr.sessions??INIT_S)); setJEnt(Pr.jEnt??[]);
    setPins(Pr.pins??[]);
    setRevealZones(Pr.revealZones??[]);
    setZonesMigrated(Pr.zonesMigrated??false);
    setLibCollapsed(Pr.libCollapsed??{});
    setTypes(Pr.types??TYPES); setLibrary(Pr.library??Object.fromEntries(TYPES.map(t=>[t.id,[]])));
    setCompletedChapters(Pr.completedChapters??[]); setHasAnchored(Pr.hasAnchored??false);
    setTheme(Pr.theme??"forest"); setOnboarding(Pr.onboardingDone?"done":"brand");
    setScr(null); setAnch(false);
  };

  /* ── Export / Import / Reset ── */
  const showCloudMsg = (type,text) => { setCloudMsg({type,text}); setTimeout(()=>setCloudMsg(null),3000); };

  const handleSaveCloud = async () => {
    if(!cloudUser||!cloudToken) return;
    setCloudSyncing(true);
    const raw = localStorage.getItem(STORAGE_KEY)||JSON.stringify(blobRef.current);
    const ok = await sbSaveData(cloudToken, cloudUser.id, JSON.parse(raw));
    setCloudSyncing(false);
    showCloudMsg(ok?"ok":"err", ok?"Saved to cloud ✓":"Save failed — try again");
  };

  const handleLoadCloud = async () => {
    if(!cloudUser||!cloudToken) return;
    setCloudSyncing(true);
    const data = await sbLoadData(cloudToken, cloudUser.id);
    setCloudSyncing(false);
    if(!data){ showCloudMsg("err","No cloud data found"); return; }
    applyImport(data);
    showCloudMsg("ok","Restored from cloud ✓");
  };

  const handleDeleteCloud = async () => {
    if(!cloudUser||!cloudToken) return;
    setCloudSyncing(true);
    const ok = await sbDeleteData(cloudToken, cloudUser.id);
    setCloudSyncing(false);
    /* Deleting the cloud copy only removes what's stored remotely — it
       never touches the device's own local save, so nothing on this
       device is lost by doing this. */
    showCloudMsg(ok?"ok":"err", ok?"Cloud save deleted":"Delete failed — try again");
  };

  const handleVerified = (token, user) => {
    setCloudToken(token);
    setCloudUser(user);
    /* Auto-restore from the cloud right after signing in — but ONLY if the
       cloud's total XP is actually HIGHER than this device's local total XP.
       This is the general form of "don't let a fresh reinstall or a second
       device with less progress silently overwrite further-along progress" —
       it correctly covers the reinstall case (local XP is 0), a second device
       with some-but-less progress (still restores, correctly), AND refuses to
       touch local data when local is already ahead or equal (no clobbering). */
    (async ()=>{
      setCloudSyncing(true);
      const data = await sbLoadData(token, user.id);
      setCloudSyncing(false);
      if(!data) return; // nothing in the cloud yet — nothing to restore
      const cloudXP = data?.ch?.totalXP ?? 0;
      const localXP = ch?.totalXP ?? 0;
      if(cloudXP > localXP){
        applyImport(data);
        showCloudMsg("ok","Restored from cloud ✓");
      }
    })();
  };

  const handleSignOut = () => {
    localStorage.removeItem(CLOUD_TOKEN_KEY);
    localStorage.removeItem(CLOUD_REFRESH_KEY);
    setCloudToken(null); setCloudUser(null);
  };
  const exportData = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || JSON.stringify(blobRef.current);
      const date = new Date().toISOString().slice(0,10);
      const blob = new Blob([raw], {type:"application/json"});
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `ascend-backup-${date}.json`;
      document.body.appendChild(a); a.click();
      document.body.removeChild(a); URL.revokeObjectURL(url);
    } catch(e){ alert("Export failed: "+e.message); }
  };
  const applyImport = (data) => {
    try {
      if(!data.v) throw new Error("Invalid backup — missing version field.");
      writeStorage(JSON.stringify(data));
      const mc=migrateCh(data.ch);
      if(mc) setCh(mc);
      if(data.sessions) setSessions(migrateSessionNames(data.sessions));
      if(data.jEnt) setJEnt(data.jEnt);
      if(data.pins) setPins(data.pins);
      if(data.revealZones){
        setRevealZones(data.revealZones);
        setZonesMigrated(true);
      } else if(data.pins){
        // Backup predates reveal zones — rebuild them from its pins right now,
        // regardless of whether this session already ran its own migration.
        const geoPins=data.pins.filter(p=>p.lat!=null&&p.lng!=null);
        let zs=[];
        geoPins.forEach(p=>{ zs=updateRevealZones(zs, p.lat, p.lng); });
        setRevealZones(zs);
        setZonesMigrated(true);
      }
      if(data.libCollapsed) setLibCollapsed(data.libCollapsed);
      if(data.activities) setActivities(migrateActivityMetadata(data.activities));
      if(data.classState) setClassState(migrateClassState(data.classState, data.activities??[]));
      if(data.way) setWay(migrateWay(data.way));
      if(data.chantUnlocked!==undefined) setChantUnlocked(data.chantUnlocked);
      if(data.chaptersRead) setChaptersRead(data.chaptersRead);
      if(data.libReadAt) setLibReadAt(data.libReadAt);
      if(data.completedChapters) setCompletedChapters(data.completedChapters);
      if(data.hasAnchored) setHasAnchored(data.hasAnchored);
      if(data.theme){ setTheme(data.theme); applyTheme(data.theme); }
      if(data.fontScale) setFontScale(data.fontScale);
      if(data.tab) setTab(data.tab);
      if(data.types) setTypes(data.types);
      if(data.library) setLibrary(data.library);
      if(data.onboardingDone) setOnboarding("done");
    } catch(e){ alert("Import failed: "+e.message); }
  };
  const resetData = () => {
    localStorage.removeItem(STORAGE_KEY);
    try { window.storage?.delete?.(STORAGE_KEY)?.catch?.(()=>{}); } catch {}
    setCh({name:"",totalXP:0,title:"Seeker",stats:{vit:0,str:0,wil:0,hrt:0,voi:0,wis:0,ali:0}});
    setSessions([]); setJEnt([]); setPins([]); setRevealZones([]); setZonesMigrated(true);
    setTypes(TYPES); setLibrary(Object.fromEntries(TYPES.map(t=>[t.id,[]])));
    setCompletedChapters([]); setHasAnchored(false); setClassState(freshClassState()); setChantUnlocked(false); setWay(freshWay());
    setTheme("system"); applyTheme("system");
    setOnboarding("brand"); setTab("quest"); setScr(null); setAnch(false);
  };

  /* hydrated = true once we've confirmed what's in storage (prevents first-render
     save from overwriting window.storage before the bootstrap can read it) */
  const [hydrated,setHydrated]=useState(()=>!!loadPersisted().v);

  /* Build the current snapshot. Kept in a ref so the flush handler always
     sees the latest without re-binding listeners. */
  const blob = {
    v:1, tab, fontScale, activities, chaptersRead, libReadAt, ch, sessions, jEnt, pins, types, library, revealZones, zonesMigrated, libCollapsed,
    completedChapters, hasAnchored, theme, guidedSession, timerVisibility, lastKnownPos, anchInitType, classState, chantUnlocked, way, actCollapsed, classCollapsed, autoCloudSync, onboardingDone: onboarding==="done",
  };
  const blobRef = useRef(blob);
  blobRef.current = blob;

  /* ── SAVE: debounced write on every change ── */
  useEffect(()=>{
    if(devMode || !hydrated) return;
    const json = JSON.stringify(blobRef.current);
    const t = setTimeout(()=>writeStorage(json), 250);
    return ()=>clearTimeout(t);
  },[hydrated, devMode, tab, fontScale, guidedSession, timerVisibility, activities, chaptersRead, libReadAt, ch, sessions, jEnt, pins, types, library, completedChapters, hasAnchored, theme, onboarding, anchInitType, classState, chantUnlocked, way, actCollapsed, classCollapsed, autoCloudSync, revealZones, zonesMigrated, libCollapsed, lastKnownPos]);

  /* ── FLUSH: write immediately when the page is hidden or unloaded ── */
  useEffect(()=>{
    const flush = ()=>{ if(!devMode && hydrated) writeStorage(JSON.stringify(blobRef.current)); };
    window.addEventListener("pagehide", flush);
    window.addEventListener("visibilitychange", flush);
    window.addEventListener("beforeunload", flush);
    return ()=>{
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("visibilitychange", flush);
      window.removeEventListener("beforeunload", flush);
    };
  },[devMode, hydrated]);

  /* ── AUTO CLOUD SYNC ──────────────────────────────────────────────────────
     Mirrors the local autosave above, but only when signed in, and far less
     frequently — a real network call, not a free local write. Debounced 8s
     after the last change (so a burst of activity coalesces into one push),
     and also flushed on pagehide/visibilitychange so closing the app right
     after a session doesn't lose that last save to the cloud. This exists
     specifically so deleting and reinstalling the iOS PWA (which wipes
     localStorage entirely) doesn't lose anything — the cloud becomes the
     real source of truth, local storage just the fast/offline cache. */
  const cloudSyncTimerRef = useRef(null);
  const lastCloudPushRef = useRef(0);
  useEffect(()=>{
    if(devMode || !hydrated || !cloudUser || !cloudToken || !autoCloudSync) return;
    clearTimeout(cloudSyncTimerRef.current);
    cloudSyncTimerRef.current = setTimeout(async ()=>{
      try{
        await sbSaveDataGuarded(cloudToken, cloudUser.id, blobRef.current);
        lastCloudPushRef.current = Date.now();
      }catch(e){ /* silent — local save already protects the data either way */ }
    }, 8000);
    return ()=>clearTimeout(cloudSyncTimerRef.current);
  },[devMode, hydrated, cloudUser, cloudToken, tab, fontScale, guidedSession, timerVisibility, activities, chaptersRead, libReadAt, ch, sessions, jEnt, pins, types, library, completedChapters, hasAnchored, theme, onboarding, anchInitType, classState, chantUnlocked, actCollapsed, classCollapsed, autoCloudSync, revealZones, zonesMigrated, libCollapsed, lastKnownPos]);

  useEffect(()=>{
    if(!cloudUser || !cloudToken) return;
    const flushCloud = ()=>{
      if(devMode || !hydrated || !autoCloudSync) return;
      // best-effort — fire and forget on the way out, same spirit as the local
      // flush, but still guarded: if this races page teardown and never
      // completes, the worst case is a missed save (safe), not an overwrite.
      sbSaveDataGuarded(cloudToken, cloudUser.id, blobRef.current).catch(()=>{});
    };
    window.addEventListener("pagehide", flushCloud);
    window.addEventListener("visibilitychange", flushCloud);
    return ()=>{
      window.removeEventListener("pagehide", flushCloud);
      window.removeEventListener("visibilitychange", flushCloud);
    };
  },[cloudUser, cloudToken, devMode, hydrated, autoCloudSync]);

  /* ── BOOTSTRAP: recover from window.storage when localStorage is empty
     OR unavailable (sandboxed iframes often block localStorage entirely) ── */
  useEffect(()=>{
    if(devMode) return;
    const d = checkStorage();
    const P = loadPersisted();
    if(d.ls && P.v){ setHydrated(true); return; } // localStorage works and has data
    if(!d.ws){ setHydrated(true); return; } // no artifact storage to recover from
    loadFromArtifactStorage().then(P2 => {
      if(P2?.v){
        const mc = migrateCh(P2.ch);
        if(mc) setCh(mc);
        if(P2.sessions) setSessions(migrateSessionNames(P2.sessions));
        if(P2.jEnt) setJEnt(P2.jEnt);
        if(P2.pins) setPins(P2.pins);
        if(P2.revealZones) setRevealZones(P2.revealZones);
        if(P2.zonesMigrated!==undefined) setZonesMigrated(P2.zonesMigrated);
        if(P2.libCollapsed) setLibCollapsed(P2.libCollapsed);
        if(P2.activities) setActivities(migrateActivityMetadata(P2.activities));
        if(P2.classState) setClassState(migrateClassState(P2.classState, P2.activities??[]));
        if(P2.chantUnlocked!==undefined) setChantUnlocked(P2.chantUnlocked);
        if(P2.chaptersRead) setChaptersRead(P2.chaptersRead);
        if(P2.libReadAt) setLibReadAt(P2.libReadAt);
        if(P2.completedChapters) setCompletedChapters(P2.completedChapters);
        if(P2.hasAnchored) setHasAnchored(P2.hasAnchored);
        if(P2.theme){ setTheme(P2.theme); applyTheme(P2.theme); }
        if(P2.fontScale) setFontScale(P2.fontScale);
        if(P2.guidedSession!==undefined) setGuidedSession(P2.guidedSession);
        if(P2.timerVisibility) setTimerVisibility(P2.timerVisibility);
        if(P2.lastKnownPos) setLastKnownPos(P2.lastKnownPos);
        if(P2.anchInitType) setAnchInitType(P2.anchInitType);
        if(P2.tab) setTab(P2.tab);
        if(P2.types) setTypes(P2.types);
        if(P2.library) setLibrary(P2.library);
        if(P2.onboardingDone) setOnboarding("done");
      }
      setHydrated(true); // safe to save now regardless of whether we found data
    });
  }, []);

  useEffect(()=>{
    const link=document.createElement("link"); link.rel="stylesheet";
    link.href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400;500;600&family=Crimson+Pro:ital,wght@0,300;0,400;0,500;1,300;1,400&display=swap";
    document.head.appendChild(link);
  },[]);

  const addType=name=>{const id="c_"+Date.now();setTypes(p=>[...p,{id,label:name}]);setLibrary(p=>({...p,[id]:[]}));return id;};

  /* ── CLASS SYSTEM HANDLERS ──────────────────────────────────────────────── */
  const presenceLevel = presenceLevelFromXP(ch.totalXP??0);
  const classGateOpen = devMode || classGateMet(presenceLevel, completedChapters);
  /* The map's selection, when it is a path the player walks with its trial done:
     the Cultivate button then reads "Cultivate <Path>" and opens in that path's mode. */
  const cultReadyPath = (cultSel && cultSel!=="center" && (classState?.chosenClasses||[]).includes(cultSel) && CLASS_MODE[cultSel] && classTrialDone(classState, cultSel)) ? cultSel : null;
  /* The nav's Cultivate button is gold while the class map is the screen in view
     (or a session it started is running), grey everywhere else. */
  const cultOn = (tab==="cultivate" && !scr) || anch;
  const chantGateOpen = CHANT_ENABLED && (devMode || completedChapters.includes(CHANT_UNLOCK_CHAPTER));

  /* Apply a quest's unlocks (activities, journal features, practice types)
     immediately — this is called the moment a quest becomes ACTIVE, not when
     it's completed, so the player can practice the skill the quest asks about.
     If the activity already exists (created before a later tuning pass), its
     metadata is re-synced to the current quest data rather than left stale —
     `count` (real, earned progress) is the one thing this never touches. */
  const applyQuestUnlocks = (quest) => {
    if(!quest?.unlocks) return;
    /* remember the day this quest became active (The Measure counts only
       tests logged from then on) */
    const startedToday=new Date().toISOString().slice(0,10);
    setClassState(cs=>cs?.questStartedOn?.[quest.id] ? cs : {...cs, questStartedOn:{...(cs?.questStartedOn||{}), [quest.id]:startedToday}});
    quest.unlocks.forEach(u=>{
      if(u.kind==="activity"){
        const target = u.target ?? null, unit = u.unit ?? null, singleSession = !!u.singleSession;
        setActivities(p=>{
          const existing = p.find(a=>a.name===u.name);
          if(!existing){
            return [...p, {
              id:`cls_${u.name.replace(/\s+/g,'_').toLowerCase()}`,
              name:u.name, stat:u.stat, classSkill:true, practiceType:u.practiceType,
              count:0, target, unit, singleSession, ...(u.category?{category:u.category}:{}),
            }];
          }
          const inSync = existing.target===target && existing.unit===unit && existing.stat===u.stat &&
                         existing.practiceType===u.practiceType && existing.singleSession===singleSession && (!u.category || existing.category===u.category);
          if(inSync) return p;
          return p.map(a=>a.name===u.name ? {...a, stat:u.stat, practiceType:u.practiceType, target, unit, singleSession, ...(u.category?{category:u.category}:{})} : a);
        });
      }
      /* kind:"journal" (tend/inquire) and kind:"practiceType" are read directly
         off questProgress/trialComplete elsewhere — no extra state needed here. */
    });
  };

  const findQuest = (questId) => {
    for(const cid of Object.keys(QUEST_CHAINS)){
      const q=QUEST_CHAINS[cid].find(x=>x.id===questId);
      if(q) return q;
    }
    return null;
  };

  /* Call once a class's trial completes — applies the FIRST numbered quest's
     unlocks immediately, since that quest is now active. */
  const activateFirstQuest = (classId) => {
    const first = (QUEST_CHAINS[classId]||[]).find(isChainQuest);
    if(first) applyQuestUnlocks(first);
  };

  const toggleVowToday = (id) => setClassState(cs=>toggleVowCheck(cs, id));
  /* The anchor daily arrives once, when the anchors have been taught. */
  useEffect(()=>{
    if(!classState || classState.anchorDailyAdded) return;
    if(!(completedChapters||[]).includes(ANCHOR_DAILY_AFTER_CHAPTER)) return;
    setClassState(cs=>cs?.anchorDailyAdded ? cs : {...cs, anchorDailyAdded:true, dailies:[...(cs?.dailies||[]), ...makeAnchorDailies()]});
  },[completedChapters, classState?.anchorDailyAdded]);
  /* The Ledger: completes once enough intentions are open (outcomes never gate it). */
  useEffect(()=>{
    const q=findQuest("wz_ledger"); if(!q || classState?.questProgress?.wz_ledger) return;
    const need=(q.unlocks||[]).find(u=>u.kind==="ledger")?.target||3;
    if((classState?.ledger||[]).length<need) return;
    if(!questActiveOrDone("wizard","wz_ledger",classState.questProgress,c=>classTrialDone(classState,c),classState.mastery?.wizard?.xp||0)) return;
    completeClassQuest("wz_ledger");
  },[classState?.ledger, classState?.questProgress]);
  /* Discipline: completes once a Warrior Do not has been kept on enough days. */
  useEffect(()=>{
    const q=findQuest("w_discipline"); if(!q || classState?.questProgress?.w_discipline) return;
    const need=(q.unlocks||[]).find(u=>u.kind==="vowDays")?.target||3;
    if(vowDaysOf(classState,"warrior").length<need) return;
    if(!questActiveOrDone("warrior","w_discipline",classState.questProgress,c=>classTrialDone(classState,c),classState.mastery?.warrior?.xp||0)) return;
    completeClassQuest("w_discipline");
  },[classState?.dailyChecks, classState?.dailies, classState?.questProgress]);
  /* The one next step, shown quietly on the Cultivate sheet: the active Act I
     chapter, then choosing a class, then the active class's trial step or quest. */
  const nextStep = useMemo(()=>{
    if(completedChapters.includes(FORGE_AFTER_CHAPTER) && !storyForged(way)) return { text:"The Forge · Name what you are climbing for.", go:"forge" };
    const ch = CHAPTER_META.filter(c=>c.act==="ACT I").find(c=>!completedChapters.includes(c.n));
    if(ch) return { text:`${ch.title} · ${CHAPTER_QUESTS[ch.n]?.desc||""}`, go:"presence" };
    const cid = classState?.activeClass;
    if(!cid || !(classState?.chosenClasses||[]).includes(cid)) return { text:"Choose your class.", go:null };
    const cls = CLASS_BY_ID[cid]; const accent = AC(cls?.accent);
    const step = nextTrialStep(classState, cid);
    if(step){
      const focus = TRIAL_FOCUS[cid]?.[step.type];
      return { text:`${cls.name} Trial · ${step.label} ${step.minutes} min${focus?`, attention on the ${focus}`:""}.`, go:cid, accent };
    }
    const q = (QUEST_CHAINS[cid]||[]).filter(isChainQuest).find(x=>!classState.questProgress?.[x.id]);
    if(q) return { text:`${q.title} · ${q.criteria}`, go:cid, accent };
    return null;
  },[completedChapters, way, classState?.activeClass, classState?.chosenClasses, classState?.trialProgress, classState?.questProgress]);

  const chooseClass = (classId) => {
    /* The first class chosen turns home to the class map (once), with that
       class selected so its trial is the first thing seen there. */
    if(!(classState?.chosenClasses||[]).length){ setCultMode("paths"); setCultSel(classId); }
    setClassState(cs=>({
      ...cs,
      mapTemplateId: (cs.chosenClasses||[]).length ? cs.mapTemplateId : null,
      unlocked:true,
      activeClass:classId,
      chosenClasses: cs.chosenClasses.includes(classId)?cs.chosenClasses:[...cs.chosenClasses,classId],
      trialProgress:{...cs.trialProgress, [classId]: cs.trialProgress[classId]||{}},
    }));
  };

  /* Marks the Trial Complete welcome screen as seen for a class, so it shows
     exactly once — the next time the player visits that path, they go
     straight to the quest chain rather than seeing the welcome again. */
  const acknowledgeTrialComplete = (classId) => setClassState(cs=>({
    ...cs, trialCelebrated:{...cs.trialCelebrated, [classId]:true},
  }));

  /* Trial step recorded when a qualifying session finishes (see handleDone).
     The moment all three trial steps are done, the chain's first quest
     becomes active — apply its unlocks right then. */
  const markTrialStep = (classId, sessionType) => {
    const wasComplete = trialComplete(classId);
    setClassState(cs=>{
      const prog={...(cs.trialProgress[classId]||{}), [sessionType]:true};
      return {...cs, trialProgress:{...cs.trialProgress, [classId]:prog}};
    });
    if(!wasComplete){
      const cls=CLASS_BY_ID[classId];
      const willBeComplete = cls && cls.trial.every(step=>
        step.type===sessionType ? true : !!(classState.trialProgress[classId]||{})[step.type]
      );
      if(willBeComplete) activateFirstQuest(classId);
    }
  };

  const trialComplete = (classId) => {
    const cls=CLASS_BY_ID[classId]; if(!cls) return false;
    const prog=classState.trialProgress[classId]||{};
    return cls.trial.every(step=>prog[step.type]);
  };

  /* Self-healing after a chain is restructured: every quest that is active
     or done for a walked path has its activities, and the active quest has
     a start date (so The Measure never counts tests from before it began). */
  useEffect(()=>{
    if(!classState) return;
    const today=new Date().toISOString().slice(0,10);
    const stamp={};
    (classState.chosenClasses||[]).forEach(cid=>{
      if(!trialComplete(cid)) return;
      (QUEST_CHAINS[cid]||[]).filter(q=>!q.isTrial && !q.isEpilogue).forEach(q=>{
        if(!questActiveOrDone(cid, q.id, classState.questProgress, trialComplete, classState.mastery?.[cid]?.xp||0)) return;
        const missing=(q.unlocks||[]).some(u=>u.kind==="activity" && !activities.some(a=>a.name===u.name));
        if(missing) applyQuestUnlocks(q);
        else if(!classState.questProgress?.[q.id] && !classState.questStartedOn?.[q.id]) stamp[q.id]=today;
      });
    });
    if(Object.keys(stamp).length) setClassState(cs=>({...cs, questStartedOn:{...stamp, ...(cs.questStartedOn||{})}}));
  },[classState, activities.length]);

  /* Fundamentals become pickable activities once unlocked (trial done, or
     their teaching quest active). An activity that already exists under the
     same name (Core, Barrier, Henosis…) is reused, never duplicated. */
  useEffect(()=>{
    if(!classState) return;
    const toAdd=[];
    (classState.chosenClasses||[]).forEach(cid=>{
      (FUNDAMENTALS[cid]||[]).forEach(f=>{
        if(f.activity===false || !fundamentalUnlocked(f, cid, classState)) return;
        toAdd.push({ id:`fund_${f.id}`, name:f.name, stat:f.stat, fundamental:true, fundamentalOf:cid,
          practiceType:f.practiceType||"any", unit:f.unit||null, count:0, target:null });
      });
    });
    if(!toAdd.length) return;
    setActivities(prev=>{
      const names=new Set(prev.map(a=>a.name));
      const fresh=toAdd.filter(a=>!names.has(a.name));
      return fresh.length ? [...prev, ...fresh] : prev;
    });
  },[classState]);

  const completeClassQuest = (questId) => {
    const quest = findQuest(questId);
    setClassState(cs=>({ ...cs, questProgress:{...cs.questProgress, [questId]:true} }));
    if(quest){
      const chainId = Object.keys(QUEST_CHAINS).find(cid=>QUEST_CHAINS[cid].includes(quest));
      const ascended = quest.isCapstone && classState?.ascents?.[questId];
      const chainQs = (QUEST_CHAINS[chainId]||[]).filter(isChainQuest);
      const endsChain = chainQs.length && chainQs[chainQs.length-1].id===questId;
      notifyQuestComplete({title:quest.title, accent:ascended?C.gold:(AC(CLASS_BY_ID[chainId]?.accent)||C.sageB),
        kind: ascended ? "QUEST COMPLETE · ASCENT" : endsChain ? "CHAIN COMPLETE · MASTERY 1" : quest.minMastery ? `MASTERY ${quest.minMastery} QUEST COMPLETE` : "QUEST COMPLETE"});
      /* the moment this quest completes, the NEXT quest in its chain becomes
         active — apply its unlocks now, immediately, not on its own completion */
      const chain = QUEST_CHAINS[chainId]||[];
      const numbered = chain.filter(isChainQuest);
      const idx = numbered.findIndex(q=>q.id===questId);
      const next = idx>=0 ? numbered[idx+1] : null;
      if(next) applyQuestUnlocks(next);
      if(idx>=0 && idx===numbered.length-1) masteryQuestsOf(chainId).filter(q=>q.minMastery<=1).forEach(applyQuestUnlocks);
      /* epilogue becomes active once the chain (last numbered quest) completes */
      if(idx===numbered.length-1){
        const epilogue = chain.find(q=>q.isEpilogue);
        if(epilogue) applyQuestUnlocks(epilogue);
      }
    }
  };

  const recordInquiry = (question) => setClassState(cs=>{
    const answered={...cs.inquireAnswered, [question]:true};
    /* auto-complete the Inquire quest once all five are answered */
    const sage=QUEST_CHAINS.sage.find(q=>q.inquireQuestions);
    const qp={...cs.questProgress};
    if(sage && sage.inquireQuestions.every(qq=>answered[qq])) qp[sage.id]=true;
    return {...cs, inquireAnswered:answered, questProgress:qp};
  });

  /* Dev-only: mark all three trial steps complete to jump to the quest chain. */
  const onDevSkipTrial = (classId) => {
    setClassState(cs=>{
      const cls=CLASS_BY_ID[classId]; if(!cls) return cs;
      const prog={}; cls.trial.forEach(st=>{ prog[st.type]=true; });
      return {...cs, trialProgress:{...cs.trialProgress, [classId]:prog}};
    });
    activateFirstQuest(classId);
  };

  /* Practice types (Train / Restore) become selectable once that class's trial
     is complete — the trial quest's unlock is the practice type itself. */
  const unlockedClassPracticeTypes = (classState?.chosenClasses||[])
    .filter(cid=>trialComplete(cid))
    .flatMap(cid=>{
      const trialQ=(QUEST_CHAINS[cid]||[]).find(q=>q.isTrial);
      return (trialQ?.unlocks||[]).filter(u=>u.kind==="practiceType").map(u=>u.practiceType);
    });

  /* Current mastery level for a path — 0 if its chain isn't complete yet
     (mastery doesn't exist before that), else derived from accrued XP. */
  const masteryLevelForPath = (classId) => {
    if(!classState || !chainComplete(classId, classState.questProgress)) return 0;
    return masteryLevelFromXP(classId, classState.mastery?.[classId]?.xp || 0);
  };

  /* Grant any mastery-bonus activities (e.g. Cold Exposure) the moment a path
     reaches the required level — earned permanently once granted, but their
     visibility in the picker is separately gated to "this path is active"
     (handled in AnchorPortal's activityVisible). */
  useEffect(()=>{
    if(!classState) return;
    const toAdd = [];
    Object.entries(MASTERY_BONUSES).forEach(([cid,bonuses])=>{
      if(!chainComplete(cid, classState.questProgress)) return;
      const lvl = masteryLevelFromXP(cid, classState.mastery?.[cid]?.xp || 0);
      bonuses.forEach(b=>{ if(lvl>=b.level) toAdd.push({...b, classSkill:true, masteryBonus:true, bonusPath:cid, count:0}); });
    });
    if(toAdd.length===0) return;
    setActivities(prev=>{
      const existing=new Set(prev.map(a=>a.id));
      const fresh=toAdd.filter(b=>!existing.has(b.id));
      return fresh.length>0 ? [...prev, ...fresh] : prev;
    });
  },[classState]);

  /* Chant activates the moment its quest becomes available (Chapter 5) — the
     activity exists immediately so it can be practiced toward the 3-minute
     target; completion itself is checked in handleDone once that's met. */
  useEffect(()=>{
    if(!chantGateOpen || chantUnlocked) return;
    setActivities(prev=> prev.some(a=>a.id==="chant_voi") ? prev : [...prev, {
      id:"chant_voi", name:"Chant", stat:"voi", classSkill:true, practiceType:"core",
      count:0, target:CHANT_QUEST.target, unit:CHANT_QUEST.unit,
    }]);
  },[chantGateOpen, chantUnlocked]);

  const awardJournalXP = () => setCh(p=>{
    const st={...p.stats};
    ["hrt","voi","wis"].forEach(k=>{ st[k]=(st[k]||0)+3; });
    return {...p,stats:st,totalXP:(p.totalXP??0)+3};
  });

  /* ── The Way — helpers ──
     updateWay: functional updater passed down to the Forge.
     awardWayXP: small flat grant per commitment completion — enough to
     register in the game layer, small enough that sessions stay the real
     engine (nobody should be able to grind dailies for levels).
     openReflection: routes an Act guided reflection into the Journal. */
  const updateWay = (fn) => setWay(w=>migrateWay(typeof fn==="function"?fn(w):fn));
  const updateStory = fn => updateWay(w=>({...w, story:migrateStory(fn(migrateStory(w.story)))}));
  const story = storyForged(way) ? way.story : null;
  /* The map template in use: a custom one, or a built-in (Classes / My Path). */
  const customTpls = classState?.mapTemplates || [];
  const customTpl = customTpls.find(t=>t.id===classState?.mapTemplateId) || null;
  const cultMode = customTpl ? (customTpl.kind==="mine"?"mine":"paths") : (cultModeRaw || (story ? "mine" : "paths"));
  const mapStory = customTpl?.kind==="mine" ? migrateStory(customTpl.story) : story;
  const updateMapStory = customTpl?.kind==="mine"
    ? fn=>setClassState(cs=>patchTemplate(cs, customTpl.id, t=>({...t, story:migrateStory(fn(migrateStory(t.story)))})))
    : updateStory;
  const pickTemplate = id => {
    if(id==="classes" || id==="mine"){ setClassState(cs=>({...cs, mapTemplateId:null})); setCultMode(id==="mine"?"mine":"paths"); }
    else setClassState(cs=>({...cs, mapTemplateId:id}));
    setMySel("center");
  };
  const practiceActivities = [...(way?.story?.practices||[]), ...customTpls.filter(t=>t.kind==="mine").flatMap(t=>t.story?.practices||[])].map(practiceActivity);
  const myPractice = cultMode==="mine" && mapStory && mySel.startsWith("p:") ? (mapStory.practices||[]).find(p=>`p:${p.id}`===mySel) : null;
  const awardWayXP = (stat) => setCh(p=>{
    const st={...p.stats};
    if(stat && st[stat]!==undefined) st[stat]=(st[stat]||0)+2;
    return {...p,stats:st,totalXP:(p.totalXP??0)+5};
  });
  const openReflection = (r) => { setPendingReflection(r); setScr("journal"); };

  /* Inquire entries route the flat journal bonus to Sage mastery (no duration
     concept for Inquire — it's a question sat with, not a timed practice).
     Tend entries earn duration-based XP from the minutes the player logged,
     same per-10-seconds rate as a live session, weighted by how intense that
     kind of Tend moment is (Deep Listening genuinely asks more than Service),
     credited to Presence AND Healer mastery exactly like a real session would. */
  const TEND_MULTIPLIER = { "Deep Listening": 1.5, "Service": 1 };
  const awardEntryMasteryXP = (e) => {
    if(e.tag==="inquire"){
      setClassState(cs=>awardMasteryXP(cs, ["sage"], 3));
    } else if(e.tag==="tend" && e.tendMinutes>0){
      const mult = TEND_MULTIPLIER[e.tendKind] ?? 1;
      const xp = Math.round((e.tendMinutes*60/10) * mult);
      if(xp>0){
        setCh(p=>({...p, totalXP:(p.totalXP??0)+xp}));
        setClassState(cs=>awardMasteryXP(cs, ["healer"], xp));
      }
    }
  };

  /* Cumulative minutes logged in Tend under a given kind (Deep Listening,
     Service), summed fresh from journal entries each time — no separate
     running counter needed since jEnt is already the source of truth. */
  const tendMinutesTotal = (entries, tendKind) =>
    (entries||[]).filter(e=>e.tag==="tend" && e.tendKind===tendKind)
      .reduce((sum,e)=>sum+(e.tendMinutes||0), 0);

  /* After a Tend entry is saved, check every quest with a kind:"tend" unlock
     to see if its cumulative target is now met, and complete it if so — the
     same auto-complete spirit as session-activity targets, just sourced from
     journal entries instead of session activities. */
  const checkTendQuestCompletion = (updatedEntries) => {
    Object.keys(QUEST_CHAINS).forEach(cid=>{
      QUEST_CHAINS[cid].forEach(q=>{
        if(classState.questProgress?.[q.id]) return;
        const tendUnlock = (q.unlocks||[]).find(u=>u.kind==="tend" && u.target);
        if(!tendUnlock) return;
        const total = tendMinutesTotal(updatedEntries, tendUnlock.tendKind);
        if(total >= tendUnlock.target) completeClassQuest(q.id);
      });
    });
  };

  /* For quests that need at least one journal entry of each required kind
     (e.g. Forgiveness & Gratitude: one Release entry tagged "Forgiveness" AND
     one tagged "Gratitude") — checked alongside any duration target the same
     quest also carries, so writing the SECOND missing entry only completes it
     if the practice-minutes requirement is already satisfied too, and vice
     versa (the session-save path below re-checks this same combination). */
  const checkJournalEntryQuestCompletion = (updatedEntries) => {
    Object.keys(QUEST_CHAINS).forEach(cid=>{
      QUEST_CHAINS[cid].forEach(q=>{
        if(classState.questProgress?.[q.id]) return;
        if(questEntryUnlocks(q).length===0) return;
        if(questEntriesMet(q, updatedEntries) && questTargetsMet(q, activities) && questNotesMet(q, sessions)) completeClassQuest(q.id);
      });
    });
  };

  const handleDone=({type,typeId,duration,elapsed:elapsedSecs,weightedElapsed,activeActivities=[],tags,reflection,pinSession,pinTag,quickAnchor,awarenessLanding,loggedCounts={},logged=false,loggedXP=null,classIds=null,dailyId=null,dailyAmount=null})=>{
    /* logged: an untimed record from the Daily list (✓ or the stepper). It earns
       base XP and counts toward Fundamentals, quest totals, Mastery and stats,
       but never toward a trial, an Act I chapter or a "max set" quest. */
    const wasFirstSession = !hasAnchored && !logged;
    const isA=quickAnchor||!type;
    /* Every session saves and shows its review screen, regardless of
       duration — a sub-10s attempt is real and gets logged (at 0 XP, per
       the formula below). It just won't establish the anchor on its own;
       see setHasAnchored below and the review screen's own message. */
    if(!isA && typeId && !logged) setAnchInitType(typeId); // remember last used type
    /* XP is based on multiplier-weighted seconds (Run 2x, Horse Stance 3x, etc.,
       time-segmented) when available, falling back to raw elapsed for quick
       anchors/legacy paths that don't compute a weighted value. Plus a small
       flat bonus per logged rep/km (not minutes — those already earn via
       duration so a second count-bonus would double-pay the same time). */
    const activitiesById = Object.fromEntries((activeActivities||[]).map(a=>[a.id,a]));
    const baseSecs = isA ? 0 : (weightedElapsed!=null ? weightedElapsed : (elapsedSecs??0));
    /* Counted reps/km saved from a short session (under a minute, i.e. just
       logging what was done) earn the same base XP as a quick log from Daily. */
    const countXP = Object.entries(loggedCounts||{}).reduce((t,[id,v])=>{ const a=activitiesById[id]; return t + (a && a.unit!=="minutes" ? logXP(a.unit||"reps", v) : 0); },0);
    /* Session XP = time or counts, whichever is more: 1 XP per 10 weighted
       seconds, or the counted reps/km at their quick-log rate. Never both
       (no double pay), and no cliff at one minute: a timed set and a quick
       log of the same reps earn the same. */
    const xpE = isA ? 0 : logged ? Math.max(0,Math.round(loggedXP||0))
      : Math.max(Math.floor(baseSecs/10), countXP);
    const {sg:sgRaw}=isA?{sg:{}}:rewards(typeId||"sitting",xpE,activeActivities);
    // backward compat: old sessions stored a string, new ones store an array
    const lands = Array.isArray(awarenessLanding) ? awarenessLanding : (awarenessLanding ? [awarenessLanding] : []);
    const sg = applyAwarenessSiphon(sgRaw, lands);
    const s={...(logged?{id:"lg"+Date.now().toString(36),logged:true}:{}),type:isA?"Anchor":type,typeId:isA?"anchor":typeId,duration:isA?1:duration,elapsed:Math.floor(elapsedSecs||0),date:new Date().toISOString().slice(0,10),day:localDateStr(),activities:activeActivities||[],tags:tags||[],reflection:reflection||"",xp:xpE,sg,awarenessLanding:lands,loggedCounts:loggedCounts||{}};
    if(classIds?.length) s.classIds=classIds;
    if(dailyId){ s.dailyId=dailyId; s.dailyAmount=dailyAmount; }
    setSessions(p=>[s,...p]);
    if(!logged && (isA || (elapsedSecs??0) >= 10)) setHasAnchored(true);

    /* Accumulate any logged reps/minutes onto each activity's running count,
       and auto-complete the owning quest once every target is met. This runs
       FIRST and unconditionally — it's the most important effect of saving a
       session (your actual practice, counted), so nothing that runs after it
       in this function should ever be able to prevent it from happening. */
    let updatedActivities = activities;
    if(Object.keys(loggedCounts).length>0){
      updatedActivities = activities.map(a=>
        loggedCounts[a.id]!=null ? {...a, count:(a.count||0)+loggedCounts[a.id]} : a
      );
      setActivities(updatedActivities);
      /* Two modes:
         - singleSession: THIS session alone must reach the target (e.g. one
           20-minute sit with Observe Attention selected) — checked against
           loggedCounts directly, not the lifetime running count.
         - accumulated (default): the lifetime count across all sessions must
           reach the target (e.g. 100 pushups total, any number of sessions). */
      Object.keys(QUEST_CHAINS).forEach(cid=>{
        QUEST_CHAINS[cid].forEach(q=>{
          if(classState.questProgress?.[q.id]) return; // already done
          if(questTargetUnlocks(q).length===0) return;
          /* targets (singleSession ones against THIS session's counts), plus any
             required journal entries and session notes, all via the shared checks */
          if(questTargetsMet(q, updatedActivities, loggedCounts) && questEntriesMet(q, jEnt) && questNotesMet(q, [s,...sessions])) completeClassQuest(q.id);
        });
      });
      /* Chant is standalone (not part of any class's QUEST_CHAINS), so it gets
         its own small completion check here, same accumulated-target pattern. */
      if(!chantUnlocked){
        const chantAct = updatedActivities.find(a=>a.id==="chant_voi");
        if(chantAct && (chantAct.count||0) >= CHANT_QUEST.target){ setChantUnlocked(true); notifyQuestComplete({title:CHANT_QUEST.title, accent:C.sageB, kind:"QUEST COMPLETE"}); }
      }
    }

    /* Everything below is defensively isolated: each block is wrapped so that
       if any one of them ever throws, it can't take the others down with it
       (and, critically, can never retroactively undo the accumulation above —
       that already happened and already called setActivities). */
    try {
      /* Route this session's XP to mastery for whichever path(s) it qualifies
         for — only paths that have already reached Mastery 1 actually accrue
         anything; awardMasteryXP is a no-op for any path still mid-chain. */
      if(!isA && xpE>0){
        const qualifying = masteryPathsForSession(s);
        if(qualifying.length>0) setClassState(cs=>awardMasteryXP(cs, qualifying, xpE));
      }
    } catch(e) { /* mastery routing failure should never block anything else */ }

    try {
      /* Reflect quest: complete once a single sitting session reaches the
         required minutes AND a reflection note was actually written for it —
         checked against this session directly, not the activity-count system. */
      Object.keys(QUEST_CHAINS).forEach(cid=>{
        QUEST_CHAINS[cid].forEach(q=>{
          if(classState.questProgress?.[q.id]) return;
          const reflectUnlock = (q.unlocks||[]).find(u=>u.kind==="reflect" && u.minDuration);
          if(!reflectUnlock) return;
          const longEnough = s.typeId==="sitting" && s.elapsed >= reflectUnlock.minDuration*60;
          const noteWritten = !!(s.reflection && s.reflection.trim());
          if(longEnough && noteWritten) completeClassQuest(q.id);
        });
      });
    } catch(e) { /* reflect-quest check failure should never block anything else */ }

    try {
      /* "groups" quests — The Measure (each Fundamental tested since the
         quest began) and The Proving (all four in one session). */
      const allSessions=[s, ...sessions].filter(x=>!x.logged); // a max set is tested in a real session
      if(!logged) Object.keys(QUEST_CHAINS).forEach(cid=>{
        QUEST_CHAINS[cid].forEach(q=>{
          if(classState.questProgress?.[q.id]) return;
          const gu=(q.unlocks||[]).find(u=>u.kind==="groups"); if(!gu) return;
          if(!questActiveOrDone(cid, q.id, classState.questProgress, trialComplete, classState.mastery?.[cid]?.xp||0)) return;
          const st=groupsStatus(gu, allSessions, classState.questStartedOn?.[q.id]);
          if(!st.every(g=>g.met)) return;
          if(gu.recordBaseline) setClassState(cs=>({...cs, baselines:{...(cs.baselines||{}), [q.id]:Object.fromEntries(st.map(g=>[g.label, Math.round(g.best*10)/10]))}}));
          completeClassQuest(q.id);
        });
      });
    } catch(e) { /* groups-quest check failure should never block anything else */ }

    /* Foundation Trial: a qualifying ≥3-min sit/stand/walk advances the active
       class's trial while it's still in progress. */
    const trialFor = sessionClass && (classState.chosenClasses||[]).includes(sessionClass) && !trialComplete(sessionClass) ? sessionClass : classState.activeClass;
    /* Trial steps also require choosing the center you focused on (once the
       center selector is available), as the trial text asks. */
    const centersOn = controlUnlocked("centers", completedChapters);
    if(!isA && !logged && trialFor && ["sitting","standing","walking"].includes(typeId)){
      const ac=trialFor;
      if(!trialComplete(ac)){
        const cls=CLASS_BY_ID[ac];
        const step=cls?.trial?.find(st=>st.type===typeId && !(classState.trialProgress[ac]||{})[st.type]);
        const longEnough=(elapsedSecs||0) >= (step?.minutes||3)*60;
        const centerOk = !centersOn || (step?.centers ? step.centers.every(c=>lands.includes(c)) : lands.length>0);
        if(step && longEnough && centerOk) markTrialStep(ac, typeId);
      }
    }
    if(!hasAnchored && guidedSession) setGuidedSession(false); // auto-off after first session
    if(pinSession){
      const _date=new Date().toISOString().slice(0,10);
      const makePin=(lat,lng)=>({
        id:`${Date.now()}_${Math.random().toString(36).substr(2,6)}`,
        lat,lng,tag:pinTag||"",date:_date,duration,
        acts:(activeActivities||[]).map(a=>a.name), typeId:typeId||null, // for Ascent detection
        /* fallback map position used when no GPS */
        x:30+Math.random()*40, y:25+Math.random()*50,
      });
      if(navigator.geolocation){
        navigator.geolocation.getCurrentPosition(
          pos=>{
            const {latitude:lat,longitude:lng}=pos.coords;
            const pin=makePin(lat,lng);
            setPins(p=>[...p,pin]);
            setRevealZones(zs=>updateRevealZones(zs, lat, lng));
            setLastKnownPos({lat,lng}); // an anchor fix is a real, confirmed position too
            /* Elevation arrives a moment later; patch it onto the pin by id.
               Offline = the pin simply has no elevation, nothing else changes. */
            fetchElevation(lat,lng).then(ele=>{
              if(ele!=null) setPins(p=>p.map(x=>x.id===pin.id?{...x,ele}:x));
            });
          },
          ()=>setPins(p=>[...p,makePin(null,null)]),
          {timeout:8000, maximumAge:0, enableHighAccuracy:true}
        );
      } else { setPins(p=>[...p,makePin(null,null)]); }
    }
    setCh(p=>{
      const st={...p.stats};
      Object.entries(sg).forEach(([k,v])=>{st[k]=(st[k]||0)+v;});
      const totalXP=(p.totalXP??0)+xpE;
      return{...p,stats:st,totalXP};
    });
    if(wasFirstSession) setTab("quest");      // first session → land on Quest tab (what next)
    else if(pinSession) setTab("map");
    if(!logged) setAnch(false);
    return s;
  };

  /* ── Daily quick log ── ✓ or the stepper on a practice daily saves an untimed
     record of `amount` (in the practice's unit) through the normal session path. */
  const quickLog = (d, amount) => {
    if(!(amount>0)) return null;
    const act = d.kind==="practice" ? activities.find(a=>a.name===d.match) : null;
    if(!act){
      /* A count or minutes of your own: earns XP once it is tied to something
         (a class, Presence or My Path), credited to the tied classes. */
      const xp = ownDailyXP(d, amount); if(!xp) return null;
      const cids = dailyTieKeys(d).filter(k=>CLASS_BY_ID[k]);
      const cb = cids.length ? CLASS_DEFAULT_BASE[cids[0]] : null;
      const isMin = d.unit==="minutes";
      return handleDone({ type:d.label, typeId:(cb==="train"||cb==="restore")?cb:"train", duration:isMin?Math.max(1,Math.round(amount)):0,
        elapsed:isMin?Math.round(amount*60):0, weightedElapsed:isMin?Math.round(amount*60):0, activeActivities:[], tags:[], reflection:"",
        awarenessLanding:[], loggedCounts:{}, logged:true, loggedXP:xp, classIds:cids, dailyId:d.id, dailyAmount:amount });
    }
    const isMin = (act.unit||d.unit)==="minutes";
    const secs = isMin ? Math.round(amount*60) : 0;
    const typeId = ["sitting","standing","walking","train","restore"].includes(act.practiceType) ? act.practiceType
      : (CLASS_DEFAULT_BASE[d.cid] || (isMin ? "sitting" : "train"));
    return handleDone({ type:act.name, typeId, duration:isMin?Math.max(1,Math.round(secs/60)):0, elapsed:secs, weightedElapsed:secs,
      activeActivities:[act], tags:[], reflection:"", awarenessLanding:[], loggedCounts:{[act.id]:amount},
      logged:true, loggedXP:logXP(isMin?"minutes":(act.unit||"reps"), amount) });
  };
  /* Undo a quick log: take back the record, its XP, stats, count and Mastery XP.
     (A quest it completed stays complete.) */
  const undoQuickLog = (s) => {
    if(!s?.id) return;
    setSessions(p=>p.filter(x=>x.id!==s.id));
    setActivities(p=>p.map(a=>s.loggedCounts?.[a.id]!=null ? {...a, count:Math.max(0,(a.count||0)-s.loggedCounts[a.id])} : a));
    setCh(p=>{ const st={...p.stats}; Object.entries(s.sg||{}).forEach(([k,v])=>{ st[k]=Math.max(0,(st[k]||0)-v); }); return {...p, stats:st, totalXP:Math.max(0,(p.totalXP||0)-(s.xp||0))}; });
    const q=masteryPathsForSession(s);
    if(q.length && s.xp>0) setClassState(cs=>({...cs, mastery:Object.fromEntries(Object.entries(cs.mastery||{}).map(([k,v])=>[k, q.includes(k)&&chainComplete(k, cs.questProgress||{}) ? {...v, xp:Math.max(0,(v?.xp||0)-s.xp)} : v]))}));
  };
  /* ▶ on a daily: open a session ready for it. */
  const startDaily = (d) => {
    const cls = CLASS_BY_ID[d.cid] && (classState?.chosenClasses||[]).includes(d.cid) && trialComplete(d.cid) ? d.cid : null;
    const act = d.kind==="practice" ? activities.find(a=>a.name===d.match) : null;
    let base=null, entry=null;
    if(act){
      const list = cls ? classPracticeList(cls, classState, unlockedClassPracticeTypes) : null;
      entry = list ? (list.find(e=>e.fund && fundMatches(e.fund, act)) || list.find(e=>!e.fund && e.base===act.practiceType) || null) : null;
      base = entry ? entry.base : (act.practiceType && act.practiceType!=="any" ? act.practiceType : (cls ? CLASS_DEFAULT_BASE[cls] : null));
    } else if(cls) base = CLASS_MODE[cls];
    setAnchStartType(base);
    setSessionPath(cls ? CLASS_BY_ID[cls].name : null);
    setSessionClass(cls);
    setAnchPracticeId(entry?.id||null);
    setAnchPractice(act ? act.id : null);
    setAnchFull(!cls);
    setScr(null);
    setAnch(true);
  };

  // Fade in first scene when intro loads
  /* Whenever a quest completes — from a session save, a Tend/Release journal
     entry, or a Reflect note — bring the player to the Quest tab so the calm
     confirmation (rendered below) has the right context behind it. */
  useEffect(()=>{
    if(justCompletedQuest) setTab("quest");
  },[justCompletedQuest]);

  useEffect(()=>{
    if(onboarding==="intro"){ const t=setTimeout(()=>setObFade(true),80); return ()=>clearTimeout(t); }
  },[onboarding]);

  useEffect(()=>{
    if(onboarding==="brand") setOnboarding(storyForged(way)?"intro":"start");
  },[onboarding, way]);

  // Fade-in sequence for "Who are you, really?" section
  useEffect(()=>{
    if(!nameInput.trim()){ setOb1FadeStep(0); return; }
    const t1=setTimeout(()=>setOb1FadeStep(1), 400);
    const t2=setTimeout(()=>setOb1FadeStep(2), 1600);
    const t3=setTimeout(()=>setOb1FadeStep(3), 2800);
    const t4=setTimeout(()=>setOb1FadeStep(4), 4000);
    const t5=setTimeout(()=>setOb1FadeStep(5), 5200);
    const t6=setTimeout(()=>setOb1FadeStep(6), 6600);
    return ()=>{ clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); clearTimeout(t4); clearTimeout(t5); clearTimeout(t6); };
  },[nameInput]);

  const fadeTransition = (fn, delay=640) => {
    setObFade(false);
    setTimeout(()=>{ fn(); setObFade(true); }, delay);
  };

  const advanceOb1 = () => {
    if(obPractices){ setOnboarding("done"); return; }
    const body = ONBOARDING_SCENE[ob1Scene]?.body||[];
    const totalParaPages = Math.ceil(body.length/2);
    if(ob1ParaPage < totalParaPages-1){
      fadeTransition(()=>setOb1ParaPage(p=>Math.min(p+1, totalParaPages-1)));
    } else if(ob1Scene < ONBOARDING_SCENE.length-1){
      fadeTransition(()=>{ setOb1Scene(s=>Math.min(s+1, ONBOARDING_SCENE.length-1)); setOb1ParaPage(0); });
    } else {
      fadeTransition(()=>setObPractices(true));
    }
  };

  const NAV=[{id:"character",l:"Character"},{id:"quest",l:"Quest"},{id:"map",l:"Map"},{id:"library",l:"Library"}];

  const phoneStyle = {
    width: "100%",
    maxWidth: "430px",
    height: "100dvh",
    paddingTop: "env(safe-area-inset-top)",
    boxSizing: "border-box",
    margin: "0 auto",
    position: "relative",
    background: `linear-gradient(${C.bg},${C.bg2})`,
    color: C.txt,
    fontFamily: "'Crimson Pro',Georgia,serif",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  };

  const outerWrap = {width:"100%",height:"100dvh",background:C.bg,overflow:"hidden"};

  FONT_SCALE = fontScale; // apply at render time so all body()/dsp() calls reflect current scale

  /* The old brand splash is gone: a new user lands straight on the Forge start
     page. "brand" is kept only as a transient value (fresh install, reset,
     cloud load) that the effect above routes on to the right screen. */
  if(onboarding==="brand"){
    return <div style={outerWrap}><style>{`body{margin:0;padding:0;background:${C.bg};} html{background:${C.bg};}`}</style></div>;
  }
  /* ── START PAGE + THE FORGE — before the Crucible ── */
  if(onboarding==="start" || onboarding==="forge"){
    return (
      <div style={outerWrap}>
        <style>{`body{margin:0;padding:0;background:${C.bg};} html{background:${C.bg};}`}</style>
        <div style={phoneStyle}>
          {/* Dev skip — tiny, top-center */}
          {onboarding==="start" && <button onClick={()=>{ if(!devMode) enableDevMode(); setOnboarding("done"); }} style={{position:"absolute",top:"10px",left:"50%",transform:"translateX(-50%)",zIndex:10,background:"transparent",border:"none",cursor:"pointer",padding:"4px 6px",opacity:0.18}}>
            <span style={{fontSize:"8px",color:"#fff",fontFamily:"monospace",letterSpacing:"0.05em"}}>DEV</span>
          </button>}
          {onboarding==="start" ? <PotentialStart onBegin={()=>setOnboarding("intro")}/> : (
            <div style={{flex:1,overflowY:"auto",padding:"38px 24px 40px"}}>
              <ForgeStoryFlow onCancel={()=>setOnboarding("start")}
                onDone={ans=>{ updateWay(w=>forgeStory(w, ans, false)); setCultMode("mine"); setMySel("center"); setOnboarding("intro"); }}/>
            </div>
          )}
        </div>
      </div>
    );
  }
  const completeIntro = (sessionData) => {
    if(sessionData && !sessionData.quickAnchor) handleDone(sessionData);
    setObAnchorOpen(false);
    setOnboarding("done");
  };

  /* ── INTRO ONBOARDING ── */
  if(onboarding==="intro"){
    const scene = ONBOARDING_SCENE[ob1Scene] || ONBOARDING_SCENE[ONBOARDING_SCENE.length-1];
    const isLast = ob1Scene === ONBOARDING_SCENE.length-1;

    // Anchor portal open during onboarding — just returning from it completes chapter 1
    if(obAnchorOpen){
      return (
        <div style={outerWrap}>
          <div style={phoneStyle}>
            <AnchorPortal
              onClose={()=>completeIntro(null)}
              onDone={completeIntro}
              types={types} library={library} setLibrary={setLibrary}
              addType={addType} startImmediately={true}
              skipReview={false}
              timerVisibility="hidden"
              unlocks={{modifiers:false,pause:false,pin:false,practiceType:false,activities:false,centers:false}}
              guideCues={[
                {s:0,  e:5,  text:"Sit comfortably."},
                {s:5,  e:10, text:"Let your eyes soften or close."},
                {s:10, e:50, text:"This is your time to simply be here, breathing, for as long as feels right."},
                {s:50, e:null, text:"Press the Ascend button below when you are finished.", gold:true},
              ]}
            />
          </div>
        </div>
      );
    }

    return (
      <div style={outerWrap}>
        <div style={{width:"100%",maxWidth:"430px",height:"100dvh",margin:"0 auto",position:"relative",overflow:"hidden",background:SC.bg,color:SC.txt,fontFamily:"'Crimson Pro',Georgia,serif"}}>

          {/* Full-screen morning scene background */}
          <MorningScene sceneIdx={ob1Scene} paraPage={ob1ParaPage}/>

          {/* Gradient overlay */}
          <div style={{position:"absolute",inset:0,background:"linear-gradient(to bottom, transparent 35%, rgba(4,6,14,0.55) 60%, rgba(4,6,14,0.88) 100%)",zIndex:1,pointerEvents:"none"}}/>


          {/* Chapter label + title — top left */}
          <div style={{position:"absolute",top:"18px",left:"22px",zIndex:3}}>
            <div style={{...dsp("9px",SC.gold,400,"0.22em"),marginBottom:"3px",opacity:0.8}}>ASCENSION PROJECT</div>
            <div style={{...dsp("20px",SC.cream,500,"0.06em"),textShadow:"0 2px 12px rgba(4,6,14,0.9)"}}>The Climb Begins</div>
          </div>

          {/* Content area — floats over scene, anchored to bottom */}
          <div style={{position:"absolute",bottom:0,left:0,right:0,zIndex:2,display:"flex",flexDirection:"column"}}>

            {/* Text */}
            <div style={{padding:"0 28px 12px",opacity:obFade?1:0,transition:"opacity 0.64s ease"}}>
              {!obPractices ? <>
                <div style={{...dsp("9px","rgba(201,168,76,0.7)",400,"0.22em"),marginBottom:"14px"}}>{scene.label.toUpperCase()}</div>
                {scene.body.slice(ob1ParaPage*2, ob1ParaPage*2+2).map((p,i)=>(
                  <p key={`${ob1Scene}-${ob1ParaPage}-${i}`}
                     style={{...body("15px","rgba(235,225,205,0.92)"),lineHeight:"1.95",marginBottom:"12px",fontStyle:"italic",
                       textShadow:"0 1px 6px rgba(4,6,14,0.8)", animation:`fadeRise 0.7s ease ${i*0.18}s both`}}>{p}</p>
                ))}
              </> : <></>}
              {obPractices && <>
                <div style={{...dsp("9px",SC.gold,400,"0.22em"),marginBottom:"4px"}}>WHO ARE YOU?</div>
                <div style={{...body("12px","rgba(180,170,155,0.75)"),fontStyle:"italic",marginBottom:"24px",lineHeight:"1.5"}}>Every climb begins with a name.</div>
                <div style={{marginBottom:"20px"}}>
                  <input autoFocus value={nameInput} onChange={e=>setNameInput(e.target.value)}
                    placeholder="Your name on the climb…"
                    style={{width:"100%",background:"transparent",border:"none",
                      borderBottom:`1px solid ${nameInput.trim()?SC.sageB:SC.bord}`,
                      color:SC.cream,...body("20px",SC.cream),outline:"none",
                      padding:"8px 0",caretColor:SC.sageB,boxSizing:"border-box",transition:"border-color .3s"}}/>
                  {nameInput.trim() && (
                    <div style={{...body("12px",SC.sage),marginTop:"8px",fontStyle:"italic",opacity:0.85}}>
                      Welcome, {nameInput.trim()}. The climb is yours.
                    </div>
                  )}
                </div>
                <div style={{borderTop:`0.5px solid ${ob1FadeStep>=1?SC.bord:"transparent"}`,paddingTop:"20px",transition:"border-color 1s"}}>
                  <div style={{opacity:ob1FadeStep>=1?1:0,transition:"opacity 3s ease",marginBottom:"10px"}}>
                    <div style={{...dsp("9px",SC.gold,400,"0.22em")}}>BUT WHO ARE YOU, REALLY?</div>
                  </div>
                  <div style={{...body("14px",SC.muted),fontStyle:"italic",lineHeight:"2.1"}}>
                    <div style={{opacity:ob1FadeStep>=2?1:0,transition:"opacity 3s ease"}}>Tap the Anchor below.</div>
                    <div style={{opacity:ob1FadeStep>=3?1:0,transition:"opacity 3s ease"}}>Stay as long as you need.</div>
                    <div style={{opacity:ob1FadeStep>=4?1:0,transition:"opacity 3s ease"}}>This is the doorway</div>
                    <div style={{opacity:ob1FadeStep>=5?1:0,transition:"opacity 3s ease"}}>to the house of your soul.</div>
                  </div>
                </div>
              </>}
            </div>

            {/* Progress dots + continue button */}
            {!obPractices && (
              <div style={{padding:"8px 26px 32px",background:"linear-gradient(transparent, rgba(4,6,14,0.6))"}}>
                <div style={{display:"flex",gap:"6px",justifyContent:"center",marginBottom:"14px"}}>
                  {ONBOARDING_SCENE.flatMap((sc,si)=>
                    Array.from({length:Math.ceil((sc.body?.length||1)/2)},(_,pi)=>{
                      const active = si===ob1Scene && pi===ob1ParaPage;
                      const past   = si<ob1Scene || (si===ob1Scene && pi<ob1ParaPage);
                      return <div key={`${si}-${pi}`} style={{width:active?"16px":"5px",height:"5px",borderRadius:"3px",background:active?"rgba(201,168,76,0.9)":past?"rgba(122,160,96,0.6)":INK(0.2),transition:"all .3s"}}/>;
                    })
                  )}
                </div>
                <button onClick={advanceOb1} style={{width:"100%",padding:"13px",background:"rgba(201,168,76,0.12)",border:"0.5px solid rgba(201,168,76,0.45)",cursor:"pointer",borderRadius:"6px",...dsp("11px","rgba(201,168,76,0.9)",400,"0.18em")}}>
                  {(ob1Scene===ONBOARDING_SCENE.length-1 && ob1ParaPage>=Math.ceil(scene.body.length/2)-1)?"BEGIN →":"CONTINUE →"}
                </button>
              </div>
            )}

            {/* Anchor button */}
            <div style={{
              display:"flex",justifyContent:"center",paddingBottom:"8px",
              opacity:ob1FadeStep>=6?1:0,transition:"opacity 3s ease",
              pointerEvents:ob1FadeStep>=6?"auto":"none",
            }}>
              <button
                onClick={()=>{ setCh(p=>({...p,name:nameInput.trim()})); setObAnchorOpen(true); }}
                style={{border:"none",background:"none",cursor:"pointer",padding:0,filter:`drop-shadow(0 0 16px rgba(201,168,76,0.7)) drop-shadow(0 -2px 10px ${SC.glow})`}}
              >
              <svg width="82" height="103" viewBox="0 0 70 88" style={{display:"block"}}>
                <circle cx="35" cy="30" r="28" fill={SC.surf}/>
                <circle cx="35" cy="30" r="28" fill="none" stroke={SC.gold} strokeWidth="1.4"/>
                <g transform="translate(-26.074,-46.771) scale(0.5446)">
                  <path d={ANCHOR1_D} fill={SC.gold} stroke="none"/>
                </g>
                <text x="35" y="75" textAnchor="middle" fontSize="7.4" fill={SC.sage} fontFamily="Cinzel,serif" letterSpacing="1.1">CULTIVATE</text>
              </svg>
              </button>
            </div>

          </div>
        </div>
      </div>
    );
  }

  /* ── MAIN APP ── */
  return (
    <div style={outerWrap}>
      <style>{`
        body{margin:0;padding:0;background:${C.bg};overscroll-behavior:none;}
        html{overscroll-behavior:none;background:${C.bg};}
        ::-webkit-scrollbar { width: 0 !important; height: 0 !important; background: transparent !important; }
        * { scrollbar-width: none !important; -ms-overflow-style: none !important; touch-action: pan-y; }
        input, textarea, select { touch-action: auto; }
        @keyframes fadeRise { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:translateY(0); } }
        @keyframes fadeOut { from { opacity:1; } to { opacity:0; } }
        @keyframes emberPulse { 0%{opacity:0.35;} 40%{opacity:1;} 100%{opacity:0.35;} }
        @keyframes fireBreathe { 0%,100%{opacity:0.55; transform:scale(1);} 50%{opacity:0.9; transform:scale(1.06);} }
        @keyframes questGlow { 0%,100%{box-shadow:0 0 10px rgba(163,192,137,0.25);} 50%{box-shadow:0 0 22px rgba(163,192,137,0.55);} }
      `}</style>
      <div style={phoneStyle}>
        {/* floating DEV indicator */}

        {/* header */}
        <div style={{padding:"14px 20px 10px",borderBottom:`0.5px solid ${C.bord}`,display:"flex",justifyContent:"space-between",alignItems:"center",flexShrink:0,opacity:showActComplete?0:1,transition:"opacity .8s ease",pointerEvents:showActComplete?"none":"auto"}}>
          <div style={{display:"flex",alignItems:"center",gap:"11px"}}>
            <button onClick={()=>setScr("settings")} aria-label="Settings" style={{background:"none",border:"none",cursor:"pointer",padding:0,lineHeight:0}}>
              <Emblem size={38}/>
            </button>
            <div>
              <div style={{...dsp("16px",C.gold,500,"0.14em")}}>{ch.name}</div>
              <div style={{...dsp("8px",C.muted,400,"0.18em"),marginTop:"1px"}}>PRESENCE LVL {presenceLevelFromXP(ch.totalXP??0)}</div>
            </div>
          </div>
          {(()=>{const L=presenceLevelFromXP(ch.totalXP??0),cur=(ch.totalXP??0)-presenceXPForLevel(L),nxt=presenceNextXP(L);return(
            <div style={{textAlign:"right"}}>
              <div style={{...body("10px",C.muted)}}>{cur}/{nxt} XP to next level</div>
              <div style={{width:"100%",height:"3px",background:C.bord,borderRadius:"2px",marginTop:"4px"}}><div style={{width:`${Math.min(100,nxt?cur/nxt*100:0)}%`,height:"100%",background:C.gold,borderRadius:"2px",transition:"width .6s ease"}}/></div>
            </div>
          );})()}
        </div>

        {/* content — all tabs stay mounted so internal state (quest screen, library entry) persists */}
        <div style={{flex:1,overflowY:"auto",paddingBottom:"calc(118px + env(safe-area-inset-bottom))"}}>
          <TabPane active={tab==="character"}><CharacterTab active={tab==="character"} ch={ch} sessions={sessions} onJournal={()=>setScr("journal")} onLogs={()=>setScr("logs")} devMode={devMode} setCh={setCh} capacities={capacities} setCapacities={setCapacities} classState={classState} classGateOpen={classGateOpen} onOpenPath={cid=>{setPathView(cid);setScr("path");}}/></TabPane>
          <TabPane active={tab==="quest"}><QuestTab onAddCategoryItem={addCategoryItem} completedChapters={completedChapters} onCompleteChapter={n=>{setCompletedChapters(p=>p.includes(n)?p:[...p,n]); if(n===2) setGuidedSession(false);}} onToggleChapter={n=>setCompletedChapters(p=>p.includes(n)?p.filter(x=>x!==n):[...p,n])} hasAnchored={hasAnchored} sessions={sessions} chaptersRead={chaptersRead} onMarkRead={n=>setChaptersRead(p=>p.includes(n)?p:[...p,n])} libReadAt={libReadAt} pins={pins} chStats={ch.stats??{}} onOpenAnchor={(type)=>{setAnchInitType(type||"sitting");setAnchFull(true);setAnch(true);setScr(null);}} onGoToLib={(id)=>{setTab("library");setLibOpenId(id);}}
            classGateOpen={classGateOpen} classState={classState} onChooseClass={chooseClass} trialComplete={trialComplete} onOpenClassQuest={(qid,cid)=>setOpenClassQuest({classId:cid||classState.activeClass,questId:qid})} devMode={devMode} onDevSkipTrial={onDevSkipTrial} actCollapsed={actCollapsed} setActCollapsed={setActCollapsed} classCollapsed={classCollapsed} setClassCollapsed={setClassCollapsed} chantGateOpen={chantGateOpen} chantUnlocked={chantUnlocked} setOpenChantQuest={setOpenChantQuest} activities={activities} jEnt={jEnt} onAcknowledgeTrial={acknowledgeTrialComplete} showActComplete={showActComplete} setShowActComplete={setShowActComplete} way={way} onWayChange={updateWay} onOpenReflection={openReflection} onAwardWayXP={awardWayXP}
            onOpenMyPath={()=>{ setCultMode("mine"); setMySel("center"); setTab("cultivate"); }} lineReq={questLineReq} setClassState={setClassState} onQuickLog={quickLog} onUndoLog={undoQuickLog} onStartDaily={startDaily}/></TabPane>
          <TabPane active={tab==="cultivate"} style={{height:"100%"}}><CultivateTab classState={classState} next={nextStep} onQuickLog={quickLog} onUndoLog={undoQuickLog} onStartDaily={startDaily} presenceLevel={presenceLevel} onToggleVow={toggleVowToday} onGoDaily={(cid)=>{ setTab("quest"); setQuestLineReq({line:"daily", classId:cid, n:Date.now()}); }} onGoQuests={(cid)=>{ setTab("quest"); setQuestLineReq(cid==="forge" ? {line:"forge", n:Date.now()} : {line:"path", classId:cid, n:Date.now()}); }} onDevSetPresence={L=>setCh(p=>({...p,totalXP:presenceXPForLevel(L)}))} onDevSetMastery={(cid,L)=>setClassState(cs=>{
              /* Dev only: choose the path, finish its trial and chain, then set the level. */
              const cls=CLASS_BY_ID[cid]; if(!cls) return cs;
              const prog={}; cls.trial.forEach(st=>{ prog[st.type]=true; });
              const qp={...(cs.questProgress||{})}; (QUEST_CHAINS[cid]||[]).filter(isChainQuest).forEach(q=>{ qp[q.id]=true; });
              return {...cs, unlocked:true, activeClass:cs.activeClass||cid,
                chosenClasses:(cs.chosenClasses||[]).includes(cid)?cs.chosenClasses:[...(cs.chosenClasses||[]),cid],
                trialProgress:{...(cs.trialProgress||{}),[cid]:prog},
                trialCelebrated:{...(cs.trialCelebrated||{}),[cid]:true},
                questProgress:qp,
                mastery:{...(cs.mastery||{}),[cid]:{...(cs.mastery?.[cid]||{}),xp:masteryTotalXPForLevel(cid,L)}}};
            })} sessions={sessions} jEnt={jEnt} gateOpen={classGateOpen}
            sel={cultSel} onSelect={setCultSel} onOpenPath={cid=>{setPathView(cid);setScr("path");}}
            onChoosePath={cid=>chooseClass(cid)}
            onOpenClassQuest={(cid,qid)=>setOpenClassQuest({classId:cid,questId:qid})} onOpenLib={(id)=>{setTab("library");setLibOpenId(id);}}
            onAcknowledgeTrial={acknowledgeTrialComplete} devMode={devMode} onDevSkipTrial={onDevSkipTrial}
            activities={activities} onRemoveActivity={deleteActivity}
            onAddCategoryItem={addCategoryItem}
            story={mapStory} forgedStory={story} customTpl={customTpl} onPickTemplate={pickTemplate} onClassState={setClassState} mode={cultMode} onMode={setCultMode} mySel={mySel} onMySel={setMySel} onStoryChange={updateMapStory}
            practiceModes={["sitting","standing","walking",...unlockedClassPracticeTypes.filter(t=>t==="train"||t==="restore")]}
            onOpenForge={()=>{ setTab("quest"); setQuestLineReq({line:"forge", n:Date.now()}); }}/></TabPane>
          <div style={{display:tab==="map"?"block":"none"}}><MapTab pins={pins} revealZones={revealZones} savedPos={lastKnownPos} onLocationConfirmed={setLastKnownPos} active={tab==="map"}
            onZoneSeen={(id,r)=>setRevealZones(zs=>zs.map(z=>z.id===id&&!((z.seenR??0)>=r)?{...z,seenR:r}:z))}/></div>
          <TabPane active={tab==="library"}><LibraryTab libReadAt={libReadAt} qualSessions={sessions.filter(s=>s.xp>0&&!s.logged).length} onLibRead={(id)=>setLibReadAt(p=>p[id]!==undefined?p:{...p,[id]:sessions.filter(s=>s.xp>0&&!s.logged).length})} completedChapters={completedChapters} onOpenAnchor={(type)=>{setAnchInitType(type||"sitting");setAnchFull(true);setAnch(true);setScr(null);}} openEntryId={libOpenId} onClearOpenEntry={()=>setLibOpenId(null)} collapsed={libCollapsed} setCollapsed={setLibCollapsed} classState={classState} chantUnlocked={chantUnlocked}/></TabPane>
        </div>

        {/* floating anchor button */}
        <button onClick={()=>{
            /* Away from Cultivate, the button brings you home to the map.
               On the map, it starts the practice the map has selected. */
            if(tab!=="cultivate" || scr){ setScr(null); setAnch(false); setTab("cultivate"); return; }
            if(cultMode==="mine" && mapStory){
              setAnchStartType(myPractice ? (myPractice.mode||"sitting") : null);
              setSessionPath(myPractice ? myPractice.name : null);
              setSessionClass(null);
              setAnchPractice(myPractice ? practiceActId(myPractice) : null);
              setAnchPracticeId(null);
              setAnchFull(false);
              setAnch(true); return;
            }
            const cid=cultSel;
            const ready = cultReadyPath===cid;
            /* A chosen path still in its trial: Cultivate starts its next step. */
            const trialStep = cid && cid!=="center" && (classState?.chosenClasses||[]).includes(cid) && !trialComplete(cid) ? nextTrialStep(classState, cid) : null;
            /* A quest that counts an activity toward a target (Punch 100...): open on its practice with the activity selected. */
            const qt = ready && !trialStep ? questPracticeTarget(cid, classState, activities, unlockedClassPracticeTypes) : null;
            setAnchStartType(trialStep ? trialStep.type : ready ? (qt ? qt.base : CLASS_MODE[cid]) : null);
            setSessionPath(trialStep ? `${CLASS_BY_ID[cid]?.name} Trial` : ready ? CLASS_BY_ID[cid]?.name : null);
            setSessionClass(trialStep||ready ? cid : null);
            setAnchPracticeId(qt?.entry?.id||null);
            setAnchPractice(qt?.actId||null);
            /* Presence (or no ready path) is selected: offer the full Sit / Stand / Walk set. */
            setAnchFull(!(trialStep||ready));
            setAnch(true);
          }} aria-label="Cultivate" style={{position:"absolute",bottom:"calc(-7px + env(safe-area-inset-bottom))",left:"50%",transform:"translateX(-50%)",zIndex:showActComplete?0:261,opacity:showActComplete?0:1,transition:"opacity .8s ease",pointerEvents:showActComplete?"none":"auto",border:"none",background:"none",cursor:"pointer",padding:0,filter:anch?`drop-shadow(0 0 16px rgba(201,168,76,0.85)) drop-shadow(0 -2px 8px ${C.glow})`:`drop-shadow(0 -2px 10px ${C.glow})`}}>
          <svg width="82" height="103" viewBox="0 0 70 88" style={{display:"block"}}>
            {/* ── Anchor_1.svg glyph (active) ── */}
            <circle cx="35" cy="30" r="28" fill={C.surf}/>
            <circle cx="35" cy="30" r="28" fill="none" stroke={cultOn?C.gold:C.muted} strokeWidth="1.4"/>
            <g transform="translate(-26.074,-46.771) scale(0.5446)">
              <path d={ANCHOR1_D} fill={cultOn?C.gold:C.muted} stroke="none"/>
            </g>
            {/* ── ORIGINAL glyph — uncomment to revert:
            <path d="M35 18 L41 27 L29 27 Z" fill={C.gold}/>
            <rect x="14"   y="31" width="42" height="2.6" rx="1" fill={C.gold}/>
            <rect x="20.5" y="38" width="29" height="2.6" rx="1" fill={C.gold}/>
            <rect x="27"   y="45" width="16" height="2.6" rx="1" fill={C.gold}/>
            <rect x="33.5" y="52" width="3"  height="2.6" rx="0.5" fill={C.gold}/>
            ── */}
            <text x="35" y="75" textAnchor="middle" fontSize="7.4" fill={cultOn?C.gold:C.muted} fontFamily="Cinzel,serif" letterSpacing="1.1">CULTIVATE</text>
          </svg>
        </button>

        {/* Journal / Logs flank the anchor on the character tab */}
        {tab==="character" && !anch && scr!=="journal" && scr!=="logs" && scr!=="settings" && scr!=="path" && (
          <>
            <button onClick={()=>setScr("journal")} style={{position:"absolute",bottom:"calc(76px + env(safe-area-inset-bottom))",left:"16.5%",transform:"translateX(-50%)",zIndex:261,background:"none",border:"none",cursor:"pointer",padding:"3px 6px",display:"flex",flexDirection:"row",alignItems:"center",gap:"5px"}}>
              <NavIcon id="journal" color={C.muted} size={23}/>
              <span style={{...dsp("9.2px",C.muted,400,"0.14em")}}>JOURNAL</span>
            </button>
            <button onClick={()=>setScr("logs")} style={{position:"absolute",bottom:"calc(76px + env(safe-area-inset-bottom))",right:"16.5%",transform:"translateX(50%)",zIndex:261,background:"none",border:"none",cursor:"pointer",padding:"3px 6px",display:"flex",flexDirection:"row",alignItems:"center",gap:"5px"}}>
              <span style={{...dsp("9.2px",C.muted,400,"0.14em")}}>LOGS</span>
              <NavIcon id="logs" color={C.muted} size={23}/>
            </button>
          </>
        )}
        <nav style={{position:"absolute",bottom:0,left:0,width:"100%",height:"calc(64px + env(safe-area-inset-bottom))",boxSizing:"border-box",background:C.surf,borderTop:`0.5px solid ${C.bord}`,display:"flex",justifyContent:"space-between",alignItems:"center",padding:"0 0 calc(2px + env(safe-area-inset-bottom))",zIndex:showActComplete?0:260,opacity:showActComplete?0:1,transition:"opacity .8s ease",pointerEvents:showActComplete?"none":"auto"}}>
          <div style={{display:"flex",flex:1,justifyContent:"space-around",alignItems:"center"}}>
            {NAV.slice(0,2).map(({id,l})=>(
              <button key={id} onClick={()=>navigateTo(()=>{setTab(id);setAnch(false);if(id==="character")setCapacities(false);})} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:"2px",padding:"2px 12px",border:"none",background:"none",cursor:"pointer",flexShrink:0}}>
                <div style={{height:"37px",display:"flex",alignItems:"center",justifyContent:"center"}}>
                  <NavIcon id={id} color={tab===id?C.gold:C.muted} size={id==="quest"?37:31}/>
                </div>
                <span style={{fontFamily:"Cinzel,serif",fontSize:"8px",color:tab===id?C.gold:C.muted,fontWeight:400,letterSpacing:"0.08em",whiteSpace:"nowrap"}}>{l.toUpperCase()}</span>
              </button>
            ))}
          </div>
          {/* center gap reserved for the anchor circle */}
          <div style={{width:"88px",flexShrink:0}}/>
          <div style={{display:"flex",flex:1,justifyContent:"space-around",alignItems:"center"}}>
            {NAV.slice(2).map(({id,l})=>(
              <button key={id} onClick={()=>navigateTo(()=>{setTab(id);setAnch(false);if(id==="character")setCapacities(false);})} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:"2px",padding:"2px 12px",border:"none",background:"none",cursor:"pointer",flexShrink:0}}>
                <div style={{height:"37px",display:"flex",alignItems:"center",justifyContent:"center"}}>
                  <NavIcon id={id} color={tab===id?C.gold:C.muted} size={id==="quest"?37:31}/>
                </div>
                <span style={{fontFamily:"Cinzel,serif",fontSize:"8px",color:tab===id?C.gold:C.muted,fontWeight:400,letterSpacing:"0.08em",whiteSpace:"nowrap"}}>{l.toUpperCase()}</span>
              </button>
            ))}
          </div>
        </nav>

        {/* overlays */}
        {/* Save-before-leaving prompt */}
        {savePending && (
          <div style={{position:"absolute",inset:0,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:400}}>
            <div style={{background:C.surf,border:`0.5px solid ${C.bord}`,borderRadius:"10px",padding:"28px 24px",margin:"0 24px",textAlign:"center"}}>
              <div style={{...body("14px",C.cream),marginBottom:"6px"}}>Save your journal entry?</div>
              <div style={{...body("12px",C.muted),marginBottom:"22px"}}>You have unsaved writing.</div>
              <div style={{display:"flex",gap:"10px",justifyContent:"center"}}>
                <button onClick={()=>{
                  if(journalDraft.trim()){const date=new Date().toISOString().slice(0,10);setJEnt(p=>[{text:journalDraft.trim(),date},...p]);awardJournalXP();}
                  setJournalDraft(""); savePending(); setSavePending(null);
                }} style={{padding:"9px 18px",background:`rgba(${C.sageRGB},0.12)`,border:`0.5px solid ${C.sageB}`,borderRadius:"6px",cursor:"pointer",...dsp("9px",C.sageB,400,"0.12em")}}>SAVE & LEAVE</button>
                <button onClick={()=>{setJournalDraft(""); savePending(); setSavePending(null);}}
                  style={{padding:"9px 18px",background:"transparent",border:`0.5px solid ${C.bord}`,borderRadius:"6px",cursor:"pointer",...dsp("9px",C.muted,400,"0.12em")}}>DISCARD</button>
              </div>
            </div>
          </div>
        )}
        {scr==="journal"&&<JournalScreen onBack={()=>{setScr(null);setJournalDraft("");setPendingInquiry(null);setPendingReflection(null);}} onSave={e=>{const updated=[e,...jEnt];setJEnt(updated);awardJournalXP();awardEntryMasteryXP(e);if(e.tag==="inquire"&&e.question)recordInquiry(e.question);if(e.tag==="tend")checkTendQuestCompletion(updated);if(e.tag==="release")checkJournalEntryQuestCompletion(updated);setScr(null);setJournalDraft("");setPendingInquiry(null);setPendingReflection(null);}} onEntryChange={setJournalDraft} pendingInquiry={pendingInquiry} pendingReflection={pendingReflection} restoreKinds={[["Forgiveness","h_forgive"],["Gratitude","h_gratitude"],["Deep Listening","h_listen"],["Service","h_service"]].filter(([,q])=>questActiveOrDone("healer",q,classState?.questProgress||{},trialComplete)).map(([k])=>k)} inquireUnlocked={!!((classState?.chosenClasses||[]).includes("sage") && trialComplete("sage"))}/>}
        {openChantQuest && (
          <Overlay title={CHANT_QUEST.title} onBack={()=>setOpenChantQuest(false)}>
            <div style={{...dsp("9px",C.sageB,400,"0.16em"),marginBottom:"14px"}}>FOUNDATION · VOICE</div>
            {CHANT_QUEST.myth.split("\n\n").map((p,i)=>(
              <div key={i} style={{...body("15px",C.txt),lineHeight:"1.8",marginBottom:"14px"}}>{p}</div>
            ))}
            {(() => {
              const chantAct = activities.find(a=>a.id==="chant_voi");
              const count = chantAct?.count||0;
              const pct = Math.min(100, Math.round(count/CHANT_QUEST.target*100));
              return !chantUnlocked && (
                <div style={{marginBottom:"16px"}}>
                  <div style={{display:"flex",justifyContent:"space-between",...body("12px",C.muted),marginBottom:"4px"}}>
                    <span>Chant</span><span>{count.toFixed(0)}/{CHANT_QUEST.target} {CHANT_QUEST.unit}</span>
                  </div>
                  <div style={{height:"4px",background:C.bord,borderRadius:"2px",overflow:"hidden"}}>
                    <div style={{height:"100%",width:`${pct}%`,background:C.sageB,transition:"width .3s"}}/>
                  </div>
                </div>
              );
            })()}
            <button onClick={()=>{setOpenChantQuest(false);setTab("library");setLibOpenId(CHANT_QUEST.libId);}}
              style={{display:"block",marginTop:"6px",marginBottom:"16px",background:"none",border:"none",
                ...body("13px",C.sageB),fontStyle:"italic",cursor:"pointer",padding:0}}>
              Full instruction in the Library →
            </button>
            {chantUnlocked ? (
              <div style={{...dsp("10px",C.sageB,400,"0.14em"),padding:"10px 0"}}>✓ COMPLETE</div>
            ) : (
              <div style={{...body("12px",C.dim),fontStyle:"italic"}}>
                Find Chant under Activities the next time you Sit, Stand, or Walk.
              </div>
            )}
          </Overlay>
        )}
        {/* A quest just completed — brief, calm confirmation. Not a banner,
            not confetti: a small card naming what happened, dismissed with
            one tap. Shown regardless of which path completed it (session,
            Tend, Reflect, journalEntry). */}
        {justCompletedQuest && (
          <div onClick={()=>setJustCompletedQuest(null)} style={{position:"fixed",inset:0,zIndex:60,background:"rgba(8,10,8,0.55)",display:"flex",alignItems:"center",justifyContent:"center",padding:"24px"}}>
            <div onClick={e=>e.stopPropagation()} style={{background:C.surf,border:`0.5px solid ${AC(justCompletedQuest.accent)}88`,borderRadius:"10px",padding:"26px 24px",maxWidth:"320px",textAlign:"center"}}>
              <div style={{...dsp("9px",AC(justCompletedQuest.accent),400,"0.18em"),marginBottom:"10px"}}>
                {justCompletedQuest.kind}
              </div>
              <div style={{...dsp("18px",C.cream,500,"0.04em"),marginBottom:"18px"}}>{justCompletedQuest.title}</div>
              <button onClick={()=>setJustCompletedQuest(null)}
                style={{padding:"9px 22px",background:INK(0.04),border:`0.5px solid ${AC(justCompletedQuest.accent)}`,
                  ...dsp("9px",AC(justCompletedQuest.accent),400,"0.14em"),cursor:"pointer",borderRadius:"6px"}}>
                CONTINUE
              </button>
            </div>
          </div>
        )}
        {openClassQuest&&<ClassQuestReader classId={openClassQuest.classId} questId={openClassQuest.questId}
          inquireAnswered={classState?.inquireAnswered||{}} questDone={!!classState?.questProgress?.[openClassQuest.questId]} activities={activities} jEnt={jEnt} sessions={sessions} questStartedOn={classState?.questStartedOn?.[openClassQuest.questId]||null}
          ledger={classState?.ledger||[]} onLedger={fn=>setClassState(cs=>({...cs, ledger: fn(cs?.ledger||[])}))}
          onBack={()=>setOpenClassQuest(null)}
          onComplete={()=>{completeClassQuest(openClassQuest.questId);setOpenClassQuest(null);}}
          onOpenLib={(id)=>{setOpenClassQuest(null);setTab("library");setLibOpenId(id);}}
          onOpenInquire={(question)=>{setPendingInquiry(question);setOpenClassQuest(null);setScr("journal");}}/>}
        {scr==="logs"&&<LogsScreen onBack={()=>setScr(null)} sessions={sessions} jEntries={jEnt}/>}
        {scr==="path"&&pathView&&<PathPortal classId={pathView} classState={classState} sessions={sessions} jEnt={jEnt} activities={activities} onBack={()=>setScr(null)}/>}
        {scr==="settings"&&<SettingsScreen onBack={()=>setScr(null)} name={ch.name} setName={n=>setCh(p=>({...p,name:n}))} theme={theme} setTheme={t=>{setTheme(t);applyTheme(t);}} timerVisibility={timerVisibility} setTimerVisibility={setTimerVisibility} devMode={devMode} enableDevMode={enableDevMode} disableDevMode={disableDevMode} exportData={exportData} applyImport={applyImport} resetData={resetData} fontScale={fontScale} setFontScale={setFontScale} cloudUser={cloudUser} cloudSyncing={cloudSyncing} cloudMsg={cloudMsg} onSaveCloud={handleSaveCloud} onLoadCloud={handleLoadCloud} onDeleteCloud={handleDeleteCloud} onSignOut={handleSignOut} onVerified={handleVerified} autoCloudSync={autoCloudSync} setAutoCloudSync={setAutoCloudSync}/>}
        {anch&&<AnchorPortal sessionTitle={sessionPath?`CULTIVATE ${sessionPath.toUpperCase()}`:"CULTIVATE"} onClose={()=>setAnch(false)} onDone={handleDone} types={types} library={library} setLibrary={setLibrary} addType={addType} startImmediately={true} timerVisibility={timerVisibility} chTotalXP={ch.totalXP??0} chStats={ch.stats??{}} activities={[...activities, ...practiceActivities]} initialActIds={anchPractice?[anchPractice]:[]} initialPractice={anchStartType?anchPracticeId:null} requireCenter={(()=>{const ac=sessionClass||classState?.activeClass; if(!(ac && (classState?.chosenClasses||[]).includes(ac) && !trialComplete(ac))) return false; const stp=nextTrialStep(classState, ac); return stp?.centers ? {ids:stp.centers, msg:"Select both centers, Crown and Ground, to complete this trial."} : true;})()} addActivity={addActivity} deleteActivity={deleteActivity} guidedSession={guidedSession} initialType={anchStartType || (["sitting","standing","walking"].includes(anchInitType) ? anchInitType : "sitting")} reflectUnlocked={!!classState?.questProgress?.s_reflect || ((classState?.chosenClasses||[]).includes("sage") && trialComplete("sage"))} classPractices={anchFull ? null : classPracticeList(sessionClass||classState?.activeClass, classState, unlockedClassPracticeTypes)} unlockedPracticeTypes={unlockedClassPracticeTypes} activeClassId={sessionClass||classState?.activeClass||null} unlocks={anchPractice ? {...anchorUnlocks(completedChapters), activities:true} : anchorUnlocks(completedChapters)} guideCues={!anchPractice && !anchorUnlocks(completedChapters).modifiers ? [
          {s:0,  e:5,  text:"Sit comfortably."},
          {s:5,  e:10, text:"Let your eyes soften or close."},
          {s:10, e:50, text:"This is your time to simply be here, breathing, for as long as feels right."},
          {s:50, e:null, text:"Press the Ascend button below when you are finished.", gold:true},
        ] : null}/>}
      </div>
    </div>
  );
}
