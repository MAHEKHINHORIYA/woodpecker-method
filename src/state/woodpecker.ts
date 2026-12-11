import puzzlesData from "../data/puzzles.json";
import motifsData from "../data/motifs.json";
import {
  BoardThemeName,
  CycleProgress,
  Motif,
  Puzzle,
  PuzzleAttempt,
  RecordSessionEntry,
  TrainingSet,
  UserProfile,
  WoodpeckerStorage,
} from "../types";

export const ALL_PUZZLES: Puzzle[] = puzzlesData as Puzzle[];
export const ALL_MOTIFS: Motif[] = motifsData as Motif[];

export const PUZZLE_BY_ID: Record<number, Puzzle> = Object.fromEntries(
  ALL_PUZZLES.map((p) => [p.id, p])
);

export const BOARD_THEMES: Record<
  BoardThemeName,
  { label: string; light: string; dark: string; accent: string }
> = {
  walnut: {
    label: "Warm Walnut",
    light: "#eddcc4",
    dark: "#9e7348",
    accent: "#d6b782",
  },
  tournament: {
    label: "Tournament Green",
    light: "#eeeed2",
    dark: "#769656",
    accent: "#a9c76e",
  },
  slate: {
    label: "Classic Slate",
    light: "#dee3e6",
    dark: "#728799",
    accent: "#8fb3d1",
  },
  book: {
    label: "Book Print",
    light: "#f4f1ea",
    dark: "#b5b0a4",
    accent: "#d49b4b",
  },
};

export function rangeIds(start: number, end: number): number[] {
  const s = Math.max(1, Math.min(1128, start));
  const e = Math.max(s, Math.min(1128, end));
  const out: number[] = [];
  for (let i = s; i <= e; i++) out.push(i);
  return out;
}

export const PRESET_SETS: TrainingSet[] = [
  {
    id: "amateur-250",
    name: "Working Amateur Set",
    description:
      "Exercises #1–250 (222 Easy + first 28 Intermediate). Recommended in the book for club & working amateur players.",
    startId: 1,
    endId: 250,
    puzzleIds: rangeIds(1, 250),
    recommendedLabel: "Book Recommended",
  },
  {
    id: "easy-222",
    name: "Level 1 · Easy Exercises",
    description:
      "All 222 Easy exercises (#1–222) spanning Steinitz through Carlsen. Ideal starting point to master core tactical patterns.",
    startId: 1,
    endId: 222,
    puzzleIds: rangeIds(1, 222),
  },
  {
    id: "intermediate-762",
    name: "Level 2 · Intermediate Exercises",
    description:
      "All 762 Intermediate exercises (#223–984). Multi-move tactical combinations, defensive saves, and red herrings.",
    startId: 223,
    endId: 984,
    puzzleIds: rangeIds(223, 984),
  },
  {
    id: "advanced-144",
    name: "Level 3 · Advanced Exercises",
    description:
      "All 144 Advanced exercises (#985–1128). Deep master-level calculation tests across all World Champions.",
    startId: 985,
    endId: 1128,
    puzzleIds: rangeIds(985, 1128),
  },
  {
    id: "easy-int-984",
    name: "Ambitious Set (Easy + Int)",
    description:
      "984 exercises (#1–984). Explicitly suggested on page 29 for ambitious tournament players.",
    startId: 1,
    endId: 984,
    puzzleIds: rangeIds(1, 984),
    recommendedLabel: "Ambitious",
  },
  {
    id: "complete-1128",
    name: "Complete Mega-Set",
    description:
      "The entire book: all 1,128 exercises across Easy, Intermediate, and Advanced levels.",
    startId: 1,
    endId: 1128,
    puzzleIds: rangeIds(1, 1128),
    recommendedLabel: "Full Book",
  },
];

export function buildActiveSet(storage: WoodpeckerStorage): TrainingSet {
  if (storage.activeSetId === "custom") {
    const start = Math.max(1, Math.min(1128, storage.customStartId));
    const end = Math.max(start, Math.min(1128, storage.customEndId));
    return {
      id: "custom",
      name: `Custom Range (#${start}–#${end})`,
      description: `${end - start + 1} exercises from #${start} to #${end}.`,
      startId: start,
      endId: end,
      puzzleIds: rangeIds(start, end),
    };
  }
  return (
    PRESET_SETS.find((s) => s.id === storage.activeSetId) ?? PRESET_SETS[0]
  );
}

/**
 * Woodpecker schedule halving: Cycle 1 defaults to 28 days (~4 weeks),
 * each subsequent cycle halves the previous duration (rounded up), down to 1 day.
 */
export function buildDefaultTargetDays(cycle1Days = 28): Record<number, number> {
  const map: Record<number, number> = { 1: cycle1Days };
  for (let c = 2; c <= 7; c++) {
    map[c] = Math.max(1, Math.ceil(map[c - 1] / 2));
  }
  return map;
}

export function createInitialCycleProgress(setId: string): CycleProgress {
  return {
    setId,
    currentCycle: 1,
    targetDaysByCycle: buildDefaultTargetDays(28),
    startedAtByCycle: { 1: todayIso() },
    completedAtByCycle: {},
    attemptsByCycle: { 1: {} },
    cursorByCycle: { 1: 0 },
  };
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(isoDate + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const LEGACY_STORAGE_KEY = "woodpecker_method_app_v1";
const ACCOUNTS_KEY = "woodpecker_accounts_v1";
const ACTIVE_EMAIL_KEY = "woodpecker_active_email_v1";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function profileStorageKey(email: string): string {
  return `woodpecker_profile_${normalizeEmail(email)}`;
}

export function createDefaultStorage(): WoodpeckerStorage {
  return {
    activeSetId: "amateur-250",
    customStartId: 1,
    customEndId: 50,
    solveMode: "followup",
    boardTheme: "walnut",
    autoAdvance: false,
    showCoordinates: true,
    cyclesBySet: {
      "amateur-250": createInitialCycleProgress("amateur-250"),
    },
    sessions: [],
  };
}

export function loadAccounts(): UserProfile[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UserProfile[]) : [];
  } catch {
    return [];
  }
}

export function getActiveEmail(): string | null {
  try {
    const email = localStorage.getItem(ACTIVE_EMAIL_KEY);
    return email ? normalizeEmail(email) : null;
  } catch {
    return null;
  }
}

export function signInWithEmail(email: string, name?: string): UserProfile {
  const norm = normalizeEmail(email);
  const now = new Date().toISOString();
  const accounts = loadAccounts();
  const existingIdx = accounts.findIndex((a) => a.email === norm);
  const displayName =
    name?.trim() ||
    (existingIdx >= 0 ? accounts[existingIdx].name : norm.split("@")[0] || "Player");

  const profile: UserProfile = {
    email: norm,
    name: displayName,
    createdAt: existingIdx >= 0 ? accounts[existingIdx].createdAt : now,
    lastLoginAt: now,
  };

  const nextAccounts =
    existingIdx >= 0
      ? accounts.map((a, i) => (i === existingIdx ? profile : a))
      : [profile, ...accounts];

  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(nextAccounts));
    localStorage.setItem(ACTIVE_EMAIL_KEY, norm);

    // One-time migration: if user has no profile data yet and legacy un-scoped data exists, copy it over
    const pKey = profileStorageKey(norm);
    if (!localStorage.getItem(pKey)) {
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        localStorage.setItem(pKey, legacy);
      }
    }
  } catch {
    // ignore storage quota issues
  }
  return profile;
}

export function signOutAccount(): void {
  try {
    localStorage.removeItem(ACTIVE_EMAIL_KEY);
  } catch {
    // ignore
  }
}

export function getProfileQuickStats(email: string): {
  solvedCount: number;
  sessionCount: number;
  totalMinutes: number;
} {
  const data = loadStorage(email);
  let solvedCount = 0;
  for (const cp of Object.values(data.cyclesBySet)) {
    for (const cycleAttempts of Object.values(cp.attemptsByCycle)) {
      solvedCount += Object.keys(cycleAttempts).length;
    }
  }
  const sessionCount = data.sessions.length;
  const totalMinutes = data.sessions.reduce((acc, s) => acc + s.minutes, 0);
  return { solvedCount, sessionCount, totalMinutes };
}

export function loadStorage(email?: string | null): WoodpeckerStorage {
  try {
    const key = email ? profileStorageKey(email) : LEGACY_STORAGE_KEY;
    const raw = localStorage.getItem(key);
    if (!raw) return createDefaultStorage();
    const parsed = JSON.parse(raw) as Partial<WoodpeckerStorage>;
    const def = createDefaultStorage();
    return {
      ...def,
      ...parsed,
      cyclesBySet: parsed.cyclesBySet ?? def.cyclesBySet,
      sessions: parsed.sessions ?? [],
    };
  } catch {
    return createDefaultStorage();
  }
}

export function saveStorage(data: WoodpeckerStorage, email?: string | null): void {
  try {
    const key = email ? profileStorageKey(email) : LEGACY_STORAGE_KEY;
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function ensureCycleProgress(
  storage: WoodpeckerStorage,
  setId: string
): CycleProgress {
  return storage.cyclesBySet[setId] ?? createInitialCycleProgress(setId);
}

export function computeCycleStats(
  set: TrainingSet,
  progress: CycleProgress,
  cycleNumber: number
): {
  solvedCount: number;
  correctFirstCount: number;
  pointsScored: number;
  maxPointsAttempted: number;
  totalSetMaxPoints: number;
  totalSeconds: number;
  percentage: number;
  avgSeconds: number;
} {
  const attempts = progress.attemptsByCycle[cycleNumber] ?? {};
  let solvedCount = 0;
  let correctFirstCount = 0;
  let pointsScored = 0;
  let maxPointsAttempted = 0;
  let totalSeconds = 0;
  let totalSetMaxPoints = 0;

  for (const pid of set.puzzleIds) {
    const p = PUZZLE_BY_ID[pid];
    if (p) totalSetMaxPoints += p.maxPoints;
    const a: PuzzleAttempt | undefined = attempts[pid];
    if (a) {
      solvedCount += 1;
      if (a.firstMoveCorrect) correctFirstCount += 1;
      pointsScored += a.pointsScored;
      maxPointsAttempted += a.maxPoints;
      totalSeconds += a.elapsedSeconds;
    }
  }

  return {
    solvedCount,
    correctFirstCount,
    pointsScored,
    maxPointsAttempted,
    totalSetMaxPoints,
    totalSeconds,
    percentage:
      maxPointsAttempted > 0
        ? Math.round((pointsScored / maxPointsAttempted) * 1000) / 10
        : 0,
    avgSeconds: solvedCount > 0 ? Math.round(totalSeconds / solvedCount) : 0,
  };
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Format solution text with subtle chess figurines for readability while preserving annotations.
 */
export function formatSolutionFigurines(sol: string): string {
  return sol
    .replace(/\bK(?=[a-hx1-8])/g, "♔")
    .replace(/\bQ(?=[a-hx1-8])/g, "♕")
    .replace(/\bR(?=[a-hx1-8])/g, "♖")
    .replace(/\bB(?=[a-hx1-8])/g, "♗")
    .replace(/\bN(?=[a-hx1-8])/g, "♘");
}

export function buildRecordSheetSummary(
  sessions: RecordSessionEntry[],
  setId: string,
  cycleNumber: number
) {
  const rows = sessions.filter(
    (s) => s.setId === setId && s.cycleNumber === cycleNumber
  );
  const totalMinutes = rows.reduce((acc, r) => acc + r.minutes, 0);
  const totalExercises = rows.reduce((acc, r) => acc + r.exercisesCount, 0);
  const totalPoints = rows.reduce((acc, r) => acc + r.pointsScored, 0);
  const totalMaxPoints = rows.reduce(
    (acc, r) => acc + r.maxPointsAvailable,
    0
  );
  const pct =
    totalMaxPoints > 0
      ? Math.round((totalPoints / totalMaxPoints) * 1000) / 10
      : 0;
  const secPerPuzzle =
    totalExercises > 0 ? Math.round((totalMinutes * 60) / totalExercises) : 0;

  return {
    rows,
    totalMinutes,
    totalExercises,
    totalPoints,
    totalMaxPoints,
    pct,
    secPerPuzzle,
  };
}
