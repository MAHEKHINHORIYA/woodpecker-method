import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess, Square } from "chess.js";
import { Chessboard } from "react-chessboard";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Flame,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  SwitchCamera,
  XCircle,
} from "lucide-react";
import {
  BoardThemeName,
  CycleProgress,
  Puzzle,
  PuzzleAttempt,
  SolveMode,
  TrainingSet,
} from "../types";
import {
  BOARD_THEMES,
  formatDuration,
  formatSolutionFigurines,
  todayIso,
} from "../state/woodpecker";

interface ChessTrainerProps {
  puzzle: Puzzle;
  trainingSet: TrainingSet;
  cycleProgress: CycleProgress;
  puzzleIndexInSet: number;
  solveMode: SolveMode;
  boardTheme: BoardThemeName;
  autoAdvance: boolean;
  showCoordinates: boolean;
  sessionSeconds: number;
  sessionRunning: boolean;
  unloggedCount: number;
  unloggedPoints: number;
  unloggedMaxPoints: number;
  onToggleSessionTimer: () => void;
  onLogSession: () => void;
  onChangeSolveMode: (mode: SolveMode) => void;
  onChangeBoardTheme: (theme: BoardThemeName) => void;
  onToggleAutoAdvance: () => void;
  onRecordAttempt: (attempt: PuzzleAttempt) => void;
  onSelectPuzzleIndex: (index: number) => void;
}

type FeedbackKind = "idle" | "wrong" | "red_herring" | "progress" | "solved" | "revealed";

interface PendingPromotion {
  from: Square;
  to: Square;
  color: "w" | "b";
}

export const ChessTrainer: React.FC<ChessTrainerProps> = ({
  puzzle,
  trainingSet,
  cycleProgress,
  puzzleIndexInSet,
  solveMode,
  boardTheme,
  autoAdvance,
  showCoordinates,
  sessionSeconds,
  sessionRunning,
  unloggedCount,
  unloggedPoints,
  unloggedMaxPoints,
  onToggleSessionTimer,
  onLogSession,
  onChangeSolveMode,
  onChangeBoardTheme,
  onToggleAutoAdvance,
  onRecordAttempt,
  onSelectPuzzleIndex,
}) => {
  const existingAttempt =
    cycleProgress.attemptsByCycle[cycleProgress.currentCycle]?.[puzzle.id];

  const [fen, setFen] = useState<string>(puzzle.fen);
  const [orientation, setOrientation] = useState<"white" | "black">(
    puzzle.sideToMove === "w" ? "white" : "black"
  );
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);
  const [lineStep, setLineStep] = useState<number>(0); // how many plies played/solved along mainLine
  const [reviewStep, setReviewStep] = useState<number>(0); // stepper index when solved/revealed
  const [feedback, setFeedback] = useState<{ kind: FeedbackKind; message: string }>({
    kind: "idle",
    message: "",
  });
  const [firstTryWrong, setFirstTryWrong] = useState<boolean>(false);
  const [hintShown, setHintShown] = useState<boolean>(false);
  const [useFigurines, setUseFigurines] = useState<boolean>(false);
  const [puzzleElapsed, setPuzzleElapsed] = useState<number>(0);
  const [lastMoveSquares, setLastMoveSquares] = useState<{ from: string; to: string } | null>(null);

  const replyTimerRef = useRef<number | null>(null);
  const advanceTimerRef = useRef<number | null>(null);

  const isCompleted = feedback.kind === "solved" || feedback.kind === "revealed" || Boolean(existingAttempt);

  // Build cumulative FENs along mainLine for instant stepping in review mode
  const lineFens = useMemo(() => {
    const fens: string[] = [puzzle.fen];
    const c = new Chess(puzzle.fen);
    for (const mv of puzzle.mainLine) {
      try {
        c.move(mv.san, { strict: false });
        fens.push(c.fen());
      } catch {
        break;
      }
    }
    return fens;
  }, [puzzle]);

  // Reset board state when puzzle changes
  useEffect(() => {
    if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current);
    if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);

    setOrientation(puzzle.sideToMove === "w" ? "white" : "black");
    setSelectedSquare(null);
    setPendingPromotion(null);
    setHintShown(false);
    setFirstTryWrong(false);

    if (existingAttempt) {
      setLineStep(puzzle.mainLine.length);
      setReviewStep(0);
      setFen(puzzle.fen);
      setLastMoveSquares(null);
      setPuzzleElapsed(existingAttempt.elapsedSeconds);
      setFeedback({
        kind: existingAttempt.revealed ? "revealed" : "solved",
        message: existingAttempt.revealed
          ? "Previously revealed in this cycle."
          : `Solved earlier in this cycle (${existingAttempt.pointsScored}/${existingAttempt.maxPoints} pts).`,
      });
    } else {
      setLineStep(0);
      setReviewStep(0);
      setFen(puzzle.fen);
      setLastMoveSquares(null);
      setPuzzleElapsed(0);
      setFeedback({ kind: "idle", message: "" });
    }

    return () => {
      if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current);
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    };
  }, [puzzle.id, cycleProgress.currentCycle]);

  // Per-puzzle stopwatch while unsolved & session timer running (or active)
  useEffect(() => {
    if (isCompleted || !sessionRunning) return;
    const t = window.setInterval(() => {
      setPuzzleElapsed((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, [isCompleted, sessionRunning, puzzle.id]);

  // Legal target squares when clicking a piece
  const legalTargets = useMemo(() => {
    if (!selectedSquare || isCompleted) return new Set<string>();
    try {
      const c = new Chess(fen);
      const moves = c.moves({ square: selectedSquare, verbose: true });
      return new Set(moves.map((m) => m.to));
    } catch {
      return new Set<string>();
    }
  }, [fen, selectedSquare, isCompleted]);

  const finishPuzzle = useCallback(
    (
      kind: "solved" | "revealed",
      message: string,
      playedSan: string | undefined,
      earnedFirstPoint: boolean,
      defaultTickValues: boolean[]
    ) => {
      setFeedback({ kind, message });
      if (!existingAttempt) {
        const tickPts = defaultTickValues.filter(Boolean).length;
        const pts = (earnedFirstPoint ? 1 : 0) + tickPts;
        onRecordAttempt({
          puzzleId: puzzle.id,
          firstMoveCorrect: earnedFirstPoint,
          pointsScored: pts,
          maxPoints: puzzle.maxPoints,
          elapsedSeconds: puzzleElapsed,
          playedMoveSan: playedSan,
          tickChecks: defaultTickValues,
          timestamp: todayIso(),
          revealed: kind === "revealed",
        });
      }
      if (kind === "solved" && autoAdvance && puzzleIndexInSet + 1 < trainingSet.puzzleIds.length) {
        advanceTimerRef.current = window.setTimeout(() => {
          onSelectPuzzleIndex(puzzleIndexInSet + 1);
        }, 900);
      }
    },
    [
      existingAttempt,
      onRecordAttempt,
      puzzle.id,
      puzzle.maxPoints,
      puzzleElapsed,
      autoAdvance,
      puzzleIndexInSet,
      trainingSet.puzzleIds.length,
      onSelectPuzzleIndex,
    ]
  );

  const executeAttemptedMove = useCallback(
    (from: Square, to: Square, promotionPiece?: "q" | "r" | "b" | "n") => {
      if (isCompleted) return false;
      const game = new Chess(fen);
      let mv;
      try {
        mv = game.move({
          from,
          to,
          promotion: promotionPiece,
        });
      } catch {
        return false;
      }
      if (!mv) return false;

      // 1. Check Red Herring trap first
      if (lineStep === 0 && puzzle.redHerring?.avoidMoves.includes(mv.san)) {
        setFirstTryWrong(true);
        setSelectedSquare(null);
        setFeedback({
          kind: "red_herring",
          message: `Trap / Red Herring (${mv.san}): ${puzzle.redHerring.hint}`,
        });
        return false;
      }

      // 2. Check Open-Choice Red Herring (e.g. #41, #851, #884 where authors say any non-blunder earns points)
      if (lineStep === 0 && puzzle.redHerring?.allowAnyNonBlunder) {
        const defaultTicks = Array.from({ length: puzzle.ticks }, () => true);
        setFen(game.fen());
        setLastMoveSquares({ from: mv.from, to: mv.to });
        setSelectedSquare(null);
        setLineStep(1);
        setReviewStep(1);
        finishPuzzle(
          "solved",
          `Good! You avoided the ${puzzle.redHerring.avoidMoves.join(" / ")} trap with ${mv.san}. Review the book's top recommendation below.`,
          mv.san,
          !firstTryWrong,
          defaultTicks
        );
        return true;
      }

      const expectedMove = puzzle.mainLine[lineStep];
      if (!expectedMove) return false;

      const isCorrectMove =
        lineStep === 0
          ? mv.san === puzzle.firstMove || puzzle.altFirstMoves.includes(mv.san)
          : mv.san === expectedMove.san;

      if (!isCorrectMove) {
        setFirstTryWrong(true);
        setSelectedSquare(null);
        setFeedback({
          kind: "wrong",
          message: `Not ${mv.san}. Look closer for the tactical resource (or try again).`,
        });
        return false;
      }

      // Correct move played!
      const nextFen = game.fen();
      setFen(nextFen);
      setLastMoveSquares({ from: mv.from, to: mv.to });
      setSelectedSquare(null);

      const usedAltLine = lineStep === 0 && mv.san !== puzzle.firstMove;

      // In Speed mode (Cycles 6-7) or if an accepted alternative first move was played or end of mainLine:
      if (
        solveMode === "speed" ||
        usedAltLine ||
        lineStep + 1 >= puzzle.mainLine.length
      ) {
        const earnedFirst = !firstTryWrong;
        const defaultTicks = Array.from({ length: puzzle.ticks }, () =>
          earnedFirst && (solveMode === "followup" || puzzle.ticks === 0)
        );
        setReviewStep(lineStep + 1);
        finishPuzzle(
          "solved",
          usedAltLine
            ? `Correct alternative winning move (${mv.san})!`
            : solveMode === "speed"
            ? `Correct first move (${mv.san})! Grade any ✓ follow-ups below.`
            : `Solved! Complete line verified (${mv.san}).`,
          mv.san,
          earnedFirst,
          defaultTicks
        );
        return true;
      }

      // Otherwise (Follow-up Mode), play opponent's reply if there is another solver move after it!
      const oppMove = puzzle.mainLine[lineStep + 1];
      if (!oppMove) {
        const earnedFirst = !firstTryWrong;
        const defaultTicks = Array.from({ length: puzzle.ticks }, () => earnedFirst);
        setReviewStep(lineStep + 1);
        finishPuzzle("solved", `Solved (${mv.san})!`, mv.san, earnedFirst, defaultTicks);
        return true;
      }

      setFeedback({
        kind: "progress",
        message: `Strong move (${mv.san})! Playing opponent reply…`,
      });

      replyTimerRef.current = window.setTimeout(() => {
        const replyGame = new Chess(nextFen);
        try {
          const replyMv = replyGame.move(oppMove.san, { strict: false });
          if (replyMv) {
            const afterOppFen = replyGame.fen();
            setFen(afterOppFen);
            setLastMoveSquares({ from: replyMv.from, to: replyMv.to });
            const nextStep = lineStep + 2;
            setLineStep(nextStep);

            if (nextStep >= puzzle.mainLine.length) {
              const earnedFirst = !firstTryWrong;
              const defaultTicks = Array.from({ length: puzzle.ticks }, () => earnedFirst);
              setReviewStep(nextStep);
              finishPuzzle(
                "solved",
                `Line complete! Opponent played ${replyMv.san}. Review full book notes below.`,
                mv.san,
                earnedFirst,
                defaultTicks
              );
            } else {
              setFeedback({
                kind: "progress",
                message: `Opponent replied ${replyMv.san}. Find your next move!`,
              });
            }
          }
        } catch {
          const earnedFirst = !firstTryWrong;
          const defaultTicks = Array.from({ length: puzzle.ticks }, () => earnedFirst);
          finishPuzzle("solved", `Correct (${mv.san})!`, mv.san, earnedFirst, defaultTicks);
        }
      }, 220);

      return true;
    },
    [
      isCompleted,
      fen,
      lineStep,
      puzzle,
      solveMode,
      firstTryWrong,
      finishPuzzle,
    ]
  );

  const handlePieceDrop = useCallback(
    ({
      sourceSquare,
      targetSquare,
    }: {
      sourceSquare: string;
      targetSquare: string | null;
    }): boolean => {
      if (!targetSquare || sourceSquare === targetSquare || isCompleted) return false;
      const game = new Chess(fen);
      const piece = game.get(sourceSquare as Square);
      if (!piece || piece.color !== game.turn()) return false;

      // Check pawn promotion
      const isPromo =
        piece.type === "p" &&
        ((piece.color === "w" && targetSquare[1] === "8") ||
          (piece.color === "b" && targetSquare[1] === "1"));

      if (isPromo) {
        // Verify move is legal with queen first before opening picker
        try {
          const test = new Chess(fen);
          if (!test.move({ from: sourceSquare, to: targetSquare, promotion: "q" })) {
            return false;
          }
          setPendingPromotion({
            from: sourceSquare as Square,
            to: targetSquare as Square,
            color: piece.color,
          });
          return false;
        } catch {
          return false;
        }
      }

      return executeAttemptedMove(sourceSquare as Square, targetSquare as Square);
    },
    [fen, isCompleted, executeAttemptedMove]
  );

  const handleSquareClick = useCallback(
    ({ square }: { square: string }) => {
      if (isCompleted) return;
      const sq = square as Square;
      const game = new Chess(fen);
      const clickedPiece = game.get(sq);

      if (selectedSquare && selectedSquare !== sq) {
        if (legalTargets.has(sq)) {
          const movingPiece = game.get(selectedSquare);
          const isPromo =
            movingPiece?.type === "p" &&
            ((movingPiece.color === "w" && sq[1] === "8") ||
              (movingPiece.color === "b" && sq[1] === "1"));
          if (isPromo && movingPiece) {
            setPendingPromotion({ from: selectedSquare, to: sq, color: movingPiece.color });
            return;
          }
          executeAttemptedMove(selectedSquare, sq);
          return;
        }
      }

      if (clickedPiece && clickedPiece.color === game.turn()) {
        setSelectedSquare((prev) => (prev === sq ? null : sq));
      } else {
        setSelectedSquare(null);
      }
    },
    [fen, isCompleted, selectedSquare, legalTargets, executeAttemptedMove]
  );

  const handleRevealSolution = useCallback(() => {
    if (isCompleted) return;
    setSelectedSquare(null);
    const defaultTicks = Array.from({ length: puzzle.ticks }, () => false);
    setReviewStep(Math.min(1, lineFens.length - 1));
    if (lineFens.length > 1) {
      setFen(lineFens[1]);
      const mv = puzzle.mainLine[0];
      if (mv) setLastMoveSquares({ from: mv.from, to: mv.to });
    }
    finishPuzzle(
      "revealed",
      "Solution revealed (0 pts). Study every idea before moving to the next exercise.",
      undefined,
      false,
      defaultTicks
    );
  }, [isCompleted, puzzle, lineFens, finishPuzzle]);

  const handleResetBoard = useCallback(() => {
    if (isCompleted) {
      setReviewStep(0);
      setFen(puzzle.fen);
      setLastMoveSquares(null);
    } else {
      setLineStep(0);
      setFen(puzzle.fen);
      setSelectedSquare(null);
      setLastMoveSquares(null);
      setFeedback({ kind: "idle", message: "" });
    }
  }, [isCompleted, puzzle.fen]);

  const jumpToReviewStep = useCallback(
    (stepIdx: number) => {
      const clamped = Math.max(0, Math.min(lineFens.length - 1, stepIdx));
      setReviewStep(clamped);
      setFen(lineFens[clamped]);
      if (clamped === 0) {
        setLastMoveSquares(null);
      } else {
        const mv = puzzle.mainLine[clamped - 1];
        if (mv) setLastMoveSquares({ from: mv.from, to: mv.to });
      }
    },
    [lineFens, puzzle.mainLine]
  );

  // Keyboard shortcuts for rapid Woodpecker study
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === "f" || e.key === "F") {
        setOrientation((o) => (o === "white" ? "black" : "white"));
      } else if (e.key === "h" || e.key === "H") {
        setHintShown(true);
      } else if (e.key === "r" || e.key === "R") {
        handleResetBoard();
      } else if (isCompleted && e.key === "ArrowRight") {
        e.preventDefault();
        jumpToReviewStep(reviewStep + 1);
      } else if (isCompleted && e.key === "ArrowLeft") {
        e.preventDefault();
        jumpToReviewStep(reviewStep - 1);
      } else if (e.key === "n" || e.key === "N") {
        if (puzzleIndexInSet + 1 < trainingSet.puzzleIds.length) {
          onSelectPuzzleIndex(puzzleIndexInSet + 1);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isCompleted,
    reviewStep,
    jumpToReviewStep,
    handleResetBoard,
    puzzleIndexInSet,
    trainingSet.puzzleIds.length,
    onSelectPuzzleIndex,
  ]);

  const toggleTickPoint = (tickIdx: number) => {
    if (!existingAttempt) return;
    const nextChecks = [...existingAttempt.tickChecks];
    nextChecks[tickIdx] = !nextChecks[tickIdx];
    const pts =
      (existingAttempt.firstMoveCorrect ? 1 : 0) +
      nextChecks.filter(Boolean).length;
    onRecordAttempt({
      ...existingAttempt,
      tickChecks: nextChecks,
      pointsScored: pts,
    });
  };

  const toggleFirstPointManual = () => {
    if (!existingAttempt) return;
    const nextFirst = !existingAttempt.firstMoveCorrect;
    const pts =
      (nextFirst ? 1 : 0) +
      existingAttempt.tickChecks.filter(Boolean).length;
    onRecordAttempt({
      ...existingAttempt,
      firstMoveCorrect: nextFirst,
      pointsScored: pts,
      revealed: !nextFirst,
    });
  };

  const activeTheme = BOARD_THEMES[boardTheme];

  const customSquareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};
    if (lastMoveSquares) {
      styles[lastMoveSquares.from] = {
        backgroundColor: "rgba(214, 183, 130, 0.42)",
      };
      styles[lastMoveSquares.to] = {
        backgroundColor: "rgba(214, 183, 130, 0.52)",
      };
    }
    if (selectedSquare && !isCompleted) {
      styles[selectedSquare] = {
        backgroundColor: "rgba(232, 168, 56, 0.58)",
      };
      for (const target of legalTargets) {
        styles[target] = {
          ...(styles[target] || {}),
          background:
            "radial-gradient(circle, rgba(20, 22, 25, 0.34) 24%, transparent 26%)",
        };
      }
    }
    if (hintShown && !isCompleted && puzzle.mainLine[lineStep]) {
      const hintFrom = puzzle.mainLine[lineStep].from;
      styles[hintFrom] = {
        ...(styles[hintFrom] || {}),
        boxShadow: "inset 0 0 0 3px #f59e0b",
      };
    }
    return styles;
  }, [lastMoveSquares, selectedSquare, isCompleted, legalTargets, hintShown, puzzle.mainLine, lineStep]);

  const currentCycle = cycleProgress.currentCycle;
  const targetDays = cycleProgress.targetDaysByCycle[currentCycle] ?? 28;
  const attemptsMap = cycleProgress.attemptsByCycle[currentCycle] ?? {};
  const cycleSolvedCount = trainingSet.puzzleIds.filter((id) => attemptsMap[id]).length;

  return (
    <div className="trainer-layout">
      {/* Left: Chessboard Column */}
      <div className="board-column">
        <div className="board-topbar">
          <div className="turn-pill">
            <span
              className={`turn-dot ${puzzle.sideToMove === "w" ? "white" : "black"}`}
            />
            <span>
              {puzzle.sideToMove === "w" ? "White to move" : "Black to move"}
            </span>
          </div>
          <div className="board-tools">
            <select
              aria-label="Board theme"
              className="theme-select"
              value={boardTheme}
              onChange={(e) => onChangeBoardTheme(e.target.value as BoardThemeName)}
            >
              {Object.entries(BOARD_THEMES).map(([key, t]) => (
                <option key={key} value={key}>
                  {t.label}
                </option>
              ))}
            </select>
            <button
              className="icon-btn"
              title="Flip board (F)"
              onClick={() =>
                setOrientation((o) => (o === "white" ? "black" : "white"))
              }
            >
              <SwitchCamera size={16} />
            </button>
            <button
              className="icon-btn"
              title="Reset board position (R)"
              onClick={handleResetBoard}
            >
              <RotateCcw size={16} />
            </button>
          </div>
        </div>

        <div className="board-stage">
          <Chessboard
            options={{
              id: `woodpecker-board-${puzzle.id}`,
              position: fen,
              boardOrientation: orientation,
              darkSquareStyle: { backgroundColor: activeTheme.dark },
              lightSquareStyle: { backgroundColor: activeTheme.light },
              squareStyles: customSquareStyles,
              showNotation: showCoordinates,
              allowDragging: !isCompleted,
              allowDrawingArrows: true,
              animationDurationInMs: 180,
              onPieceDrop: handlePieceDrop,
              onSquareClick: handleSquareClick,
            }}
          />

          {pendingPromotion && (
            <div className="promotion-overlay">
              <div className="promotion-dialog">
                <div className="promotion-title">Choose promotion piece</div>
                <div className="promotion-choices">
                  {(["q", "r", "b", "n"] as const).map((promo) => (
                    <button
                      key={promo}
                      className="promo-btn"
                      onClick={() => {
                        const { from, to } = pendingPromotion;
                        setPendingPromotion(null);
                        executeAttemptedMove(from, to, promo);
                      }}
                    >
                      {promo === "q"
                        ? pendingPromotion.color === "w"
                          ? "♕ Queen"
                          : "♛ Queen"
                        : promo === "r"
                        ? pendingPromotion.color === "w"
                          ? "♖ Rook"
                          : "♜ Rook"
                        : promo === "b"
                        ? pendingPromotion.color === "w"
                          ? "♗ Bishop"
                          : "♝ Bishop"
                        : pendingPromotion.color === "w"
                        ? "♘ Knight"
                        : "♞ Knight"}
                    </button>
                  ))}
                  <button
                    className="promo-cancel"
                    onClick={() => setPendingPromotion(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="board-footnote">
          <span>Drag or click pieces to move · Right-click &amp; drag to draw calculation arrows</span>
          <span className="kbd-hints">Keys: F flip · H hint · R reset · N next</span>
        </div>
      </div>

      {/* Right: Training Engine & Solution Panel */}
      <div className="coach-column">
        {/* Session Stopwatch Strip */}
        <div className="session-bar">
          <div className="session-bar-left">
            <div className="cycle-badge">
              <Flame size={14} />
              <span>
                Cycle {currentCycle} · Target {targetDays}d
              </span>
            </div>
            <div className="set-progress-text">
              {trainingSet.name} ({cycleSolvedCount}/{trainingSet.puzzleIds.length})
            </div>
          </div>
          <div className="session-bar-right">
            <div className="clock-readout" title="Active session elapsed time">
              <Clock size={14} />
              <span>{formatDuration(sessionSeconds)}</span>
            </div>
            <button
              className="btn-subtle btn-xs"
              onClick={onToggleSessionTimer}
            >
              {sessionRunning ? <Pause size={13} /> : <Play size={13} />}
              <span>{sessionRunning ? "Pause" : "Resume"}</span>
            </button>
            <button
              className="btn-gold btn-xs"
              onClick={onLogSession}
              disabled={unloggedCount === 0 && sessionSeconds < 10}
              title={`Save ${unloggedCount} completed puzzles (${unloggedPoints}/${unloggedMaxPoints} pts) to Cycle ${currentCycle} Record Sheet`}
            >
              <Save size={13} />
              <span>
                Log Session{unloggedCount > 0 ? ` (${unloggedCount})` : ""}
              </span>
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="progress-track">
          <div
            className="progress-fill"
            style={{
              width: `${
                trainingSet.puzzleIds.length > 0
                  ? (cycleSolvedCount / trainingSet.puzzleIds.length) * 100
                  : 0
              }%`,
            }}
          />
        </div>

        {/* Puzzle Header Card */}
        <div className="puzzle-card">
          <div className="puzzle-meta-row">
            <div className="puzzle-id-group">
              <span className="puzzle-number">Exercise #{puzzle.id}</span>
              <span className={`level-pill level-${puzzle.level}`}>
                {puzzle.level}
              </span>
              <span className="section-pill">{puzzle.section}</span>
              {puzzle.redHerring && (
                <span className="trap-pill" title="Book Red Herring / Defensive Trap">
                  Trap Warning
                </span>
              )}
            </div>
            <div className="puzzle-timer">
              <span>p. {puzzle.page - 1}</span>
              <span>·</span>
              <span className="tabular">{formatDuration(puzzleElapsed)}</span>
            </div>
          </div>

          <h2 className="puzzle-title">{puzzle.title}</h2>

          {puzzle.errataNote && (
            <div className="info-banner amber">
              <AlertTriangle size={15} />
              <span>{puzzle.errataNote}</span>
            </div>
          )}

          {/* Solving Mode Switch */}
          <div className="mode-row">
            <div className="segmented-control">
              <button
                className={solveMode === "followup" ? "active" : ""}
                onClick={() => onChangeSolveMode("followup")}
                title="Play full move-by-move combination against opponent replies (Cycles 1–5)"
              >
                Full Line (Cycles 1–5)
              </button>
              <button
                className={solveMode === "speed" ? "active" : ""}
                onClick={() => onChangeSolveMode("speed")}
                title="Complete puzzle as soon as the first move is spotted (Cycles 6–7)"
              >
                Speed Mode (Cycles 6–7)
              </button>
            </div>

            <label className="auto-adv-toggle">
              <input
                type="checkbox"
                checked={autoAdvance}
                onChange={onToggleAutoAdvance}
              />
              <span>Auto-next</span>
            </label>
          </div>

          {/* Feedback Banner */}
          {feedback.kind !== "idle" && (
            <div className={`feedback-banner ${feedback.kind}`}>
              {feedback.kind === "solved" && <CheckCircle2 size={18} />}
              {feedback.kind === "revealed" && <Eye size={18} />}
              {feedback.kind === "wrong" && <XCircle size={18} />}
              {feedback.kind === "red_herring" && <AlertTriangle size={18} />}
              {feedback.kind === "progress" && <Sparkles size={18} />}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Action Buttons During Solve */}
          {!isCompleted && (
            <div className="solve-actions">
              <button
                className="btn-subtle"
                onClick={() => setHintShown((h) => !h)}
              >
                <HelpCircle size={16} />
                <span>
                  {hintShown ? "Hide Hint" : "Piece Hint"}
                </span>
              </button>
              <button
                className="btn-secondary"
                onClick={handleRevealSolution}
              >
                <Eye size={16} />
                <span>Stuck / Show Solution</span>
              </button>
            </div>
          )}

          {hintShown && !isCompleted && (
            <div className="info-banner subtle">
              <Sparkles size={15} />
              <span>
                {puzzle.redHerring
                  ? puzzle.redHerring.hint
                  : `Look closely at the highlighted piece on ${puzzle.mainLine[lineStep]?.from.toUpperCase() ?? "the board"}.`}
              </span>
            </div>
          )}
        </div>

        {/* Solution Stepper, Book Notes & Woodpecker Scoring (Visible once solved or revealed) */}
        {isCompleted ? (
          <div className="solution-panel">
            <div className="solution-header">
              <div className="solution-title-row">
                <BookOpen size={16} />
                <span>Official Book Solution</span>
                <span className="pts-badge">
                  Score: {existingAttempt?.pointsScored ?? 0}/{puzzle.maxPoints} pts
                </span>
              </div>
              <button
                className="btn-subtle btn-xs"
                onClick={() => setUseFigurines((v) => !v)}
              >
                {useFigurines ? "Figurines: On" : "SAN: ASCII"}
              </button>
            </div>

            {/* Interactive Move Stepper */}
            {puzzle.mainLine.length > 0 && (
              <div className="stepper-box">
                <div className="stepper-controls">
                  <button
                    className="icon-btn"
                    onClick={() => jumpToReviewStep(0)}
                    disabled={reviewStep === 0}
                    title="Start position"
                  >
                    <ChevronFirst size={16} />
                  </button>
                  <button
                    className="icon-btn"
                    onClick={() => jumpToReviewStep(reviewStep - 1)}
                    disabled={reviewStep === 0}
                    title="Previous move (←)"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    className="icon-btn"
                    onClick={() => jumpToReviewStep(reviewStep + 1)}
                    disabled={reviewStep >= lineFens.length - 1}
                    title="Next move (→)"
                  >
                    <ChevronRight size={16} />
                  </button>
                  <button
                    className="icon-btn"
                    onClick={() => jumpToReviewStep(lineFens.length - 1)}
                    disabled={reviewStep >= lineFens.length - 1}
                    title="End of main line"
                  >
                    <ChevronLast size={16} />
                  </button>
                </div>

                <div className="move-pills">
                  <button
                    className={`move-pill ${reviewStep === 0 ? "active" : ""}`}
                    onClick={() => jumpToReviewStep(0)}
                  >
                    Start
                  </button>
                  {puzzle.mainLine.map((mv, idx) => (
                    <button
                      key={`${mv.san}-${idx}`}
                      className={`move-pill ${reviewStep === idx + 1 ? "active" : ""}`}
                      onClick={() => jumpToReviewStep(idx + 1)}
                    >
                      {useFigurines ? formatSolutionFigurines(mv.san) : mv.san}
                      {mv.hasTick ? " ✓" : ""}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Full Book Text Annotation */}
            <div className="book-solution-text">
              {useFigurines
                ? formatSolutionFigurines(puzzle.solution)
                : puzzle.solution}
            </div>

            {/* Book Scoring Checklist (p. 28: 1 pt first move + 1 pt per ✓) */}
            {existingAttempt && (
              <div className="scoring-box">
                <div className="scoring-header">
                  <span>Woodpecker Self-Scoring (Optional, p. 28)</span>
                  <span className="scoring-total">
                    {existingAttempt.pointsScored} / {puzzle.maxPoints}
                  </span>
                </div>
                <div className="scoring-checks">
                  <button
                    className={`score-chip ${
                      existingAttempt.firstMoveCorrect ? "checked" : ""
                    }`}
                    onClick={toggleFirstPointManual}
                  >
                    {existingAttempt.firstMoveCorrect && <Check size={13} />}
                    <span>
                      1st move:{" "}
                      {useFigurines
                        ? formatSolutionFigurines(puzzle.firstMove)
                        : puzzle.firstMove}{" "}
                      (+1)
                    </span>
                  </button>
                  {Array.from({ length: puzzle.ticks }).map((_, idx) => (
                    <button
                      key={idx}
                      className={`score-chip ${
                        existingAttempt.tickChecks[idx] ? "checked" : ""
                      }`}
                      onClick={() => toggleTickPoint(idx)}
                    >
                      {existingAttempt.tickChecks[idx] && <Check size={13} />}
                      <span>✓ Follow-up #{idx + 1} (+1)</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="book-tip-panel">
            <div className="tip-heading">Woodpecker Solving Guidelines</div>
            <ul>
              <li>
                Solve exercises in order. Don&apos;t only guess the first move —
                visualize key defensive replies before moving.
              </li>
              <li>
                Some puzzles are <strong>draws</strong>, slight positional edges,
                defensive saves, or <strong>red herrings</strong> where a tempting
                capture fails.
              </li>
              <li>
                If completely stuck, play your best candidate move anyway, then check
                the full solution.
              </li>
            </ul>
          </div>
        )}

        {/* Set Navigation Footer */}
        <div className="nav-footer">
          <button
            className="btn-secondary"
            disabled={puzzleIndexInSet <= 0}
            onClick={() => onSelectPuzzleIndex(puzzleIndexInSet - 1)}
          >
            <ArrowLeft size={16} />
            <span>Previous</span>
          </button>

          <div className="jump-control">
            <span>
              Set {puzzleIndexInSet + 1} / {trainingSet.puzzleIds.length}
            </span>
          </div>

          <button
            className="btn-gold"
            disabled={puzzleIndexInSet + 1 >= trainingSet.puzzleIds.length}
            onClick={() => onSelectPuzzleIndex(puzzleIndexInSet + 1)}
          >
            <span>Next Exercise</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
