export type PuzzleLevel = "easy" | "intermediate" | "advanced";

export interface MainLineMove {
  san: string;
  from: string;
  to: string;
  promotion?: string;
  hasTick: boolean;
}

export interface RedHerringInfo {
  avoidMoves: string[];
  allowAnyNonBlunder: boolean;
  hint: string;
}

export interface Puzzle {
  id: number;
  level: PuzzleLevel;
  section: string;
  page: number;
  title: string;
  fen: string;
  sideToMove: "w" | "b";
  firstMove: string;
  altFirstMoves: string[];
  mainLine: MainLineMove[];
  solution: string;
  ticks: number;
  maxPoints: number;
  redHerring?: RedHerringInfo;
  errataNote?: string;
}

export interface Motif {
  id: number;
  category: "Threats" | "Defensive Tactics" | "Special Themes";
  name: string;
  title: string;
  fen: string;
  moves: string[];
  solution: string;
  summary: string;
}

export interface TrainingSet {
  id: string;
  name: string;
  description: string;
  startId: number;
  endId: number;
  puzzleIds: number[];
  recommendedLabel?: string;
}

export interface PuzzleAttempt {
  puzzleId: number;
  firstMoveCorrect: boolean;
  pointsScored: number;
  maxPoints: number;
  elapsedSeconds: number;
  playedMoveSan?: string;
  tickChecks: boolean[];
  timestamp: string;
  revealed?: boolean;
}

export interface RecordSessionEntry {
  id: string;
  setId: string;
  cycleNumber: number; // 1..7
  date: string; // YYYY-MM-DD
  minutes: number;
  exercisesCount: number;
  pointsScored: number;
  maxPointsAvailable: number;
  notes?: string;
}

export interface CycleProgress {
  setId: string;
  currentCycle: number; // 1..7
  targetDaysByCycle: Record<number, number>; // e.g. 1: 28, 2: 14, 3: 7, 4: 4, 5: 2, 6: 1, 7: 1
  startedAtByCycle: Record<number, string>;
  completedAtByCycle: Record<number, string>;
  /** Attempts keyed by cycleNumber -> puzzleId -> PuzzleAttempt */
  attemptsByCycle: Record<number, Record<number, PuzzleAttempt>>;
  /** Cursor index into trainingSet.puzzleIds for in-order solving */
  cursorByCycle: Record<number, number>;
  /** Rest day notice: ISO date when previous cycle ended */
  restUntilDate?: string;
}

export type AppTab = "train" | "sets" | "records" | "browse" | "guide";

export type SolveMode = "followup" | "speed";

export type BoardThemeName = "walnut" | "tournament" | "slate" | "book";

export interface UserProfile {
  email: string;
  name: string;
  createdAt: string;
  lastLoginAt: string;
}

export interface WoodpeckerStorage {
  activeSetId: string;
  customStartId: number;
  customEndId: number;
  solveMode: SolveMode;
  boardTheme: BoardThemeName;
  autoAdvance: boolean;
  showCoordinates: boolean;
  cyclesBySet: Record<string, CycleProgress>;
  sessions: RecordSessionEntry[];
}
