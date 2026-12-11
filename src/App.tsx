import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  ClipboardList,
  Crown,
  Grid,
  Layers,
  LogOut,
  Swords,
  User,
} from "lucide-react";
import {
  AppTab,
  BoardThemeName,
  CycleProgress,
  PuzzleAttempt,
  RecordSessionEntry,
  SolveMode,
  WoodpeckerStorage,
} from "./types";
import {
  PRESET_SETS,
  PUZZLE_BY_ID,
  addDaysIso,
  buildActiveSet,
  buildDefaultTargetDays,
  createDefaultStorage,
  createInitialCycleProgress,
  ensureCycleProgress,
  getActiveEmail,
  loadStorage,
  saveStorage,
  signInWithEmail,
  signOutAccount,
  todayIso,
} from "./state/woodpecker";
import { AuthGate } from "./components/AuthGate";
import { ChessTrainer } from "./components/ChessTrainer";
import { SetsAndCycles } from "./components/SetsAndCycles";
import { RecordSheet } from "./components/RecordSheet";
import { PuzzleBrowser } from "./components/PuzzleBrowser";
import { BookGuide } from "./components/BookGuide";

export const App: React.FC = () => {
  const [activeEmail, setActiveEmail] = useState<string | null>(() =>
    getActiveEmail()
  );
  const [storage, setStorage] = useState<WoodpeckerStorage>(() => {
    const email = getActiveEmail();
    return email ? loadStorage(email) : createDefaultStorage();
  });
  const [tab, setTab] = useState<AppTab>("train");

  // Active session timer & unlogged puzzle batch
  const [sessionSeconds, setSessionSeconds] = useState<number>(0);
  const [sessionRunning, setSessionRunning] = useState<boolean>(true);
  const [unloggedIds, setUnloggedIds] = useState<number[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (activeEmail) {
      saveStorage(storage, activeEmail);
    }
  }, [storage, activeEmail]);

  useEffect(() => {
    if (!activeEmail || tab !== "train" || !sessionRunning) return;
    const id = window.setInterval(() => {
      setSessionSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeEmail, tab, sessionRunning]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const activeSet = useMemo(() => buildActiveSet(storage), [storage]);
  const cycleProgress: CycleProgress = useMemo(
    () => ensureCycleProgress(storage, activeSet.id),
    [storage, activeSet.id]
  );

  const curCycle = cycleProgress.currentCycle;
  const cursorRaw = cycleProgress.cursorByCycle[curCycle] ?? 0;
  const puzzleIndexInSet = Math.max(
    0,
    Math.min(activeSet.puzzleIds.length - 1, cursorRaw)
  );
  const currentPuzzleId =
    activeSet.puzzleIds[puzzleIndexInSet] ?? activeSet.startId;
  const currentPuzzle = PUZZLE_BY_ID[currentPuzzleId] ?? PUZZLE_BY_ID[1];

  const updateCycleProgress = useCallback(
    (setId: string, updater: (prev: CycleProgress) => CycleProgress) => {
      setStorage((prev) => {
        const existing = ensureCycleProgress(prev, setId);
        return {
          ...prev,
          cyclesBySet: {
            ...prev.cyclesBySet,
            [setId]: updater(existing),
          },
        };
      });
    },
    []
  );

  const handleSelectPuzzleIndex = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(
        0,
        Math.min(activeSet.puzzleIds.length - 1, nextIndex)
      );
      updateCycleProgress(activeSet.id, (cp) => ({
        ...cp,
        cursorByCycle: {
          ...cp.cursorByCycle,
          [cp.currentCycle]: clamped,
        },
      }));
    },
    [activeSet.id, activeSet.puzzleIds.length, updateCycleProgress]
  );

  const handleRecordAttempt = useCallback(
    (attempt: PuzzleAttempt) => {
      updateCycleProgress(activeSet.id, (cp) => {
        const curAttempts = cp.attemptsByCycle[cp.currentCycle] ?? {};
        return {
          ...cp,
          attemptsByCycle: {
            ...cp.attemptsByCycle,
            [cp.currentCycle]: {
              ...curAttempts,
              [attempt.puzzleId]: attempt,
            },
          },
        };
      });
      setUnloggedIds((prev) =>
        prev.includes(attempt.puzzleId) ? prev : [...prev, attempt.puzzleId]
      );
    },
    [activeSet.id, updateCycleProgress]
  );

  // Compute unlogged session metrics
  const { unloggedPoints, unloggedMaxPoints } = useMemo(() => {
    const curAttempts = cycleProgress.attemptsByCycle[curCycle] ?? {};
    let pts = 0;
    let max = 0;
    for (const pid of unloggedIds) {
      const a = curAttempts[pid];
      if (a) {
        pts += a.pointsScored;
        max += a.maxPoints;
      }
    }
    return { unloggedPoints: pts, unloggedMaxPoints: max };
  }, [cycleProgress.attemptsByCycle, curCycle, unloggedIds]);

  const handleLogSession = useCallback(() => {
    const minutes = Math.max(1, Math.round(sessionSeconds / 60));
    const exercisesCount = unloggedIds.length;
    if (exercisesCount === 0 && sessionSeconds < 10) return;

    const newEntry: RecordSessionEntry = {
      id: `sess_${Date.now()}`,
      setId: activeSet.id,
      cycleNumber: curCycle,
      date: todayIso(),
      minutes,
      exercisesCount: Math.max(exercisesCount, 0),
      pointsScored: unloggedPoints,
      maxPointsAvailable: unloggedMaxPoints,
    };

    setStorage((prev) => ({
      ...prev,
      sessions: [...prev.sessions, newEntry],
    }));
    setSessionSeconds(0);
    setUnloggedIds([]);
    showToast(
      `Logged Cycle ${curCycle} session: ${exercisesCount} exercises in ${minutes} min (${unloggedPoints}/${unloggedMaxPoints} pts).`
    );
  }, [
    sessionSeconds,
    unloggedIds.length,
    activeSet.id,
    curCycle,
    unloggedPoints,
    unloggedMaxPoints,
    showToast,
  ]);

  const handleSelectSet = (setId: string) => {
    setStorage((prev) => {
      const cp = ensureCycleProgress(prev, setId);
      return {
        ...prev,
        activeSetId: setId,
        cyclesBySet: {
          ...prev.cyclesBySet,
          [setId]: cp,
        },
      };
    });
    setUnloggedIds([]);
    setSessionSeconds(0);
    showToast(`Switched active set.`);
  };

  const handleUpdateCustomRange = (startId: number, endId: number) => {
    const s = Math.max(1, Math.min(1128, startId));
    const e = Math.max(s, Math.min(1128, endId));
    setStorage((prev) => ({
      ...prev,
      activeSetId: "custom",
      customStartId: s,
      customEndId: e,
      cyclesBySet: {
        ...prev.cyclesBySet,
        custom: createInitialCycleProgress("custom"),
      },
    }));
    setUnloggedIds([]);
    setSessionSeconds(0);
    setTab("train");
    showToast(`Custom range #${s}–#${e} activated.`);
  };

  const handleStartNextCycle = () => {
    if (curCycle >= 7) return;
    const nextCycle = curCycle + 1;
    updateCycleProgress(activeSet.id, (cp) => ({
      ...cp,
      currentCycle: nextCycle,
      completedAtByCycle: {
        ...cp.completedAtByCycle,
        [curCycle]: todayIso(),
      },
      startedAtByCycle: {
        ...cp.startedAtByCycle,
        [nextCycle]: todayIso(),
      },
      attemptsByCycle: {
        ...cp.attemptsByCycle,
        [nextCycle]: cp.attemptsByCycle[nextCycle] ?? {},
      },
      cursorByCycle: {
        ...cp.cursorByCycle,
        [nextCycle]: 0,
      },
      restUntilDate: addDaysIso(todayIso(), 1),
    }));
    if (nextCycle >= 6) {
      setStorage((prev) => ({ ...prev, solveMode: "speed" }));
    }
    setUnloggedIds([]);
    setSessionSeconds(0);
    showToast(
      `Cycle ${curCycle} completed! Cycle ${nextCycle} is ready (recommend 1 clear rest day).`
    );
  };

  const handleResetCurrentCycle = () => {
    updateCycleProgress(activeSet.id, (cp) => ({
      ...cp,
      attemptsByCycle: {
        ...cp.attemptsByCycle,
        [cp.currentCycle]: {},
      },
      cursorByCycle: {
        ...cp.cursorByCycle,
        [cp.currentCycle]: 0,
      },
    }));
    setUnloggedIds([]);
    setSessionSeconds(0);
    showToast(`Reset progress for Cycle ${curCycle}.`);
  };

  const handleUpdateCycle1Days = (days: number) => {
    updateCycleProgress(activeSet.id, (cp) => ({
      ...cp,
      targetDaysByCycle: buildDefaultTargetDays(days),
    }));
  };

  const handleAddSession = (entry: Omit<RecordSessionEntry, "id">) => {
    setStorage((prev) => ({
      ...prev,
      sessions: [
        ...prev.sessions,
        { ...entry, id: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` },
      ],
    }));
    showToast(`Added manual session to Cycle ${entry.cycleNumber}.`);
  };

  const handleDeleteSession = (id: string) => {
    setStorage((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.id !== id),
    }));
  };

  const handleJumpToPuzzleId = (puzzleId: number) => {
    const idxInActive = activeSet.puzzleIds.indexOf(puzzleId);
    if (idxInActive !== -1) {
      handleSelectPuzzleIndex(idxInActive);
      setTab("train");
      return;
    }
    // Switch to the matching preset set or Complete Mega-Set so user stays seamlessly oriented
    const megaSet = PRESET_SETS.find((s) => s.id === "complete-1128")!;
    const idxInMega = megaSet.puzzleIds.indexOf(puzzleId);
    setStorage((prev) => {
      const cp = ensureCycleProgress(prev, "complete-1128");
      return {
        ...prev,
        activeSetId: "complete-1128",
        cyclesBySet: {
          ...prev.cyclesBySet,
          "complete-1128": {
            ...cp,
            cursorByCycle: {
              ...cp.cursorByCycle,
              [cp.currentCycle]: Math.max(0, idxInMega),
            },
          },
        },
      };
    });
    setTab("train");
    showToast(`Loaded Complete Mega-Set at Exercise #${puzzleId}.`);
  };

  const handleLogin = (email: string, name?: string) => {
    const profile = signInWithEmail(email, name);
    setActiveEmail(profile.email);
    setStorage(loadStorage(profile.email));
    setSessionSeconds(0);
    setUnloggedIds([]);
    setTab("train");
    showToast(`Signed in as ${profile.email}`);
  };

  const handleLogout = () => {
    signOutAccount();
    setActiveEmail(null);
    setSessionSeconds(0);
    setUnloggedIds([]);
  };

  const handleExportBackup = () => {
    if (!activeEmail) return;
    const payload = {
      email: activeEmail,
      exportedAt: new Date().toISOString(),
      data: storage,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `woodpecker-backup-${activeEmail.replace(/[^a-z0-9]/gi, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Downloaded full history & time log backup.");
  };

  const handleImportBackup = (rawJson: string) => {
    try {
      const parsed = JSON.parse(rawJson);
      const data = parsed?.data ?? parsed;
      if (!data || !data.cyclesBySet || !Array.isArray(data.sessions)) {
        showToast("Invalid backup JSON format.");
        return;
      }
      setStorage({
        ...createDefaultStorage(),
        ...data,
      });
      showToast("Restored solved puzzles & time logs from backup!");
    } catch {
      showToast("Could not read JSON file.");
    }
  };

  if (!activeEmail) {
    return <AuthGate onLogin={handleLogin} />;
  }

  return (
    <div className="app-shell">
      {/* Top Navigation Header */}
      <header className="top-nav">
        <div className="brand-area" onClick={() => setTab("train")}>
          <div className="brand-emblem">
            <Crown size={20} />
          </div>
          <div>
            <div className="brand-title">The Woodpecker Method</div>
            <div className="brand-sub">
              1,128 Exercises · Easy, Intermediate &amp; Advanced
            </div>
          </div>
        </div>

        <nav className="nav-tabs">
          <button
            className={`nav-tab ${tab === "train" ? "active" : ""}`}
            onClick={() => setTab("train")}
          >
            <Swords size={16} />
            <span>Train</span>
          </button>
          <button
            className={`nav-tab ${tab === "sets" ? "active" : ""}`}
            onClick={() => setTab("sets")}
          >
            <Layers size={16} />
            <span>Sets &amp; Cycles</span>
          </button>
          <button
            className={`nav-tab ${tab === "records" ? "active" : ""}`}
            onClick={() => setTab("records")}
          >
            <ClipboardList size={16} />
            <span>Record Sheet</span>
          </button>
          <button
            className={`nav-tab ${tab === "browse" ? "active" : ""}`}
            onClick={() => setTab("browse")}
          >
            <Grid size={16} />
            <span>1,128 Index</span>
          </button>
          <button
            className={`nav-tab ${tab === "guide" ? "active" : ""}`}
            onClick={() => setTab("guide")}
          >
            <BookOpen size={16} />
            <span>Motifs &amp; Guide</span>
          </button>

          <div className="account-pill" title={`Signed in as ${activeEmail}`}>
            <User size={14} />
            <span className="account-email">{activeEmail}</span>
            <button
              className="account-logout-btn"
              onClick={handleLogout}
              title="Sign out or switch email profile"
            >
              <LogOut size={14} />
            </button>
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="main-workspace">
        {tab === "train" && (
          <ChessTrainer
            puzzle={currentPuzzle}
            trainingSet={activeSet}
            cycleProgress={cycleProgress}
            puzzleIndexInSet={puzzleIndexInSet}
            solveMode={storage.solveMode}
            boardTheme={storage.boardTheme}
            autoAdvance={storage.autoAdvance}
            showCoordinates={storage.showCoordinates}
            sessionSeconds={sessionSeconds}
            sessionRunning={sessionRunning}
            unloggedCount={unloggedIds.length}
            unloggedPoints={unloggedPoints}
            unloggedMaxPoints={unloggedMaxPoints}
            onToggleSessionTimer={() => setSessionRunning((r) => !r)}
            onLogSession={handleLogSession}
            onChangeSolveMode={(mode: SolveMode) =>
              setStorage((prev) => ({ ...prev, solveMode: mode }))
            }
            onChangeBoardTheme={(theme: BoardThemeName) =>
              setStorage((prev) => ({ ...prev, boardTheme: theme }))
            }
            onToggleAutoAdvance={() =>
              setStorage((prev) => ({ ...prev, autoAdvance: !prev.autoAdvance }))
            }
            onRecordAttempt={handleRecordAttempt}
            onSelectPuzzleIndex={handleSelectPuzzleIndex}
          />
        )}

        {tab === "sets" && (
          <SetsAndCycles
            activeSet={activeSet}
            customStartId={storage.customStartId}
            customEndId={storage.customEndId}
            cycleProgress={cycleProgress}
            onSelectSet={handleSelectSet}
            onUpdateCustomRange={handleUpdateCustomRange}
            onStartNextCycle={handleStartNextCycle}
            onResetCurrentCycle={handleResetCurrentCycle}
            onUpdateCycle1Days={handleUpdateCycle1Days}
            onGoToTrain={() => setTab("train")}
          />
        )}

        {tab === "records" && (
          <RecordSheet
            activeSet={activeSet}
            cycleProgress={cycleProgress}
            sessions={storage.sessions}
            onAddSession={handleAddSession}
            onDeleteSession={handleDeleteSession}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
          />
        )}

        {tab === "browse" && (
          <PuzzleBrowser
            cycleProgress={cycleProgress}
            onJumpToPuzzleId={handleJumpToPuzzleId}
          />
        )}

        {tab === "guide" && (
          <BookGuide
            boardTheme={storage.boardTheme}
            onStartTraining={() => setTab("train")}
          />
        )}
      </main>

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
};

export default App;
