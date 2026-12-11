import React, { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Coffee,
  FastForward,
  Flame,
  Play,
  RotateCcw,
  Sliders,
} from "lucide-react";
import { CycleProgress, TrainingSet } from "../types";
import {
  PRESET_SETS,
  addDaysIso,
  computeCycleStats,
  formatDuration,
  todayIso,
} from "../state/woodpecker";

interface SetsAndCyclesProps {
  activeSet: TrainingSet;
  customStartId: number;
  customEndId: number;
  cycleProgress: CycleProgress;
  onSelectSet: (setId: string) => void;
  onUpdateCustomRange: (startId: number, endId: number) => void;
  onStartNextCycle: (cycle1ActualDays?: number) => void;
  onResetCurrentCycle: () => void;
  onUpdateCycle1Days: (days: number) => void;
  onGoToTrain: () => void;
}

export const SetsAndCycles: React.FC<SetsAndCyclesProps> = ({
  activeSet,
  customStartId,
  customEndId,
  cycleProgress,
  onSelectSet,
  onUpdateCustomRange,
  onStartNextCycle,
  onResetCurrentCycle,
  onUpdateCycle1Days,
  onGoToTrain,
}) => {
  const [draftStart, setDraftStart] = useState(customStartId);
  const [draftEnd, setDraftEnd] = useState(customEndId);
  const [cycle1DaysInput, setCycle1DaysInput] = useState(
    cycleProgress.targetDaysByCycle[1] ?? 28
  );

  const curCycle = cycleProgress.currentCycle;
  const curStats = computeCycleStats(activeSet, cycleProgress, curCycle);
  const isSetFinishedInCycle =
    curStats.solvedCount >= activeSet.puzzleIds.length;
  const restReadyDate = cycleProgress.restUntilDate;

  return (
    <div className="page-container">
      <div className="page-hero">
        <div>
          <h1>Training Sets &amp; 5-Step Cycle Manager</h1>
          <p>
            Choose your puzzle booklet size and repeat the exact same set up to
            seven times, halving your cycle duration until you solve the entire
            set in a single day.
          </p>
        </div>
        <button className="btn-gold" onClick={onGoToTrain}>
          <Play size={16} />
          <span>Resume Solving (#{activeSet.puzzleIds[cycleProgress.cursorByCycle[curCycle] ?? 0] ?? activeSet.startId})</span>
        </button>
      </div>

      {/* Rest Day Notice if active */}
      {restReadyDate && todayIso() < restReadyDate && (
        <div className="info-banner amber mb-16">
          <Coffee size={16} />
          <span>
            <strong>Woodpecker Step 2 · Rest Day Recommended:</strong> Take at
            least one clear day off between cycles. Next cycle target start:{" "}
            {restReadyDate} (or override anytime if ready).
          </span>
        </div>
      )}

      {/* Active Cycle Roadmap (Cycles 1..7) */}
      <div className="panel-card">
        <div className="panel-card-header">
          <div className="panel-title-group">
            <Flame size={18} />
            <h2>
              {activeSet.name} — Cycle {curCycle} of 7
            </h2>
          </div>

          <div className="cycle-config-inline">
            <label>
              <span>Cycle 1 baseline (days):</span>
              <input
                type="number"
                min={1}
                max={60}
                value={cycle1DaysInput}
                onChange={(e) => {
                  const v = Math.max(1, Math.min(60, Number(e.target.value) || 28));
                  setCycle1DaysInput(v);
                  onUpdateCycle1Days(v);
                }}
              />
            </label>
          </div>
        </div>

        <div className="cycle-roadmap-grid">
          {[1, 2, 3, 4, 5, 6, 7].map((cNum) => {
            const targetDays = cycleProgress.targetDaysByCycle[cNum] ?? 1;
            const stats = computeCycleStats(activeSet, cycleProgress, cNum);
            const completed = Boolean(cycleProgress.completedAtByCycle[cNum]);
            const isCurrent = cNum === curCycle;
            return (
              <div
                key={cNum}
                className={`cycle-step-card ${
                  isCurrent ? "current" : completed ? "completed" : "upcoming"
                }`}
              >
                <div className="cycle-step-top">
                  <span className="cycle-label">Cycle {cNum}</span>
                  <span className="target-days-pill">
                    {targetDays === 1 ? "1 Day Goal" : `${targetDays} Days`}
                  </span>
                </div>
                <div className="cycle-step-metric">
                  <strong>
                    {stats.solvedCount}/{activeSet.puzzleIds.length}
                  </strong>
                  <span> exercises</span>
                </div>
                <div className="cycle-step-sub">
                  {stats.solvedCount > 0 ? (
                    <>
                      <span>{stats.percentage}% score</span>
                      <span>·</span>
                      <span>{formatDuration(stats.totalSeconds)}</span>
                    </>
                  ) : (
                    <span>
                      {cNum >= 6
                        ? "Pattern speed focus"
                        : cNum === 1
                        ? "Deep calculation"
                        : "Halved target pace"}
                    </span>
                  )}
                </div>
                {completed && (
                  <div className="cycle-done-badge">
                    <CheckCircle2 size={13} /> Done
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="cycle-actions-row">
          <div className="cycle-status-summary">
            <Calendar size={15} />
            <span>
              Current Cycle {curCycle} Progress:{" "}
              <strong>
                {curStats.solvedCount} / {activeSet.puzzleIds.length}
              </strong>{" "}
              solved ({curStats.pointsScored}/{curStats.maxPointsAttempted || 0} pts,{" "}
              {curStats.avgSeconds}s avg/puzzle)
            </span>
          </div>

          <div className="cycle-btns">
            <button
              className="btn-subtle"
              onClick={onResetCurrentCycle}
              title="Clear attempts in this cycle only"
            >
              <RotateCcw size={15} />
              <span>Reset Cycle {curCycle}</span>
            </button>
            {curCycle < 7 && (
              <button
                className="btn-gold"
                onClick={() => onStartNextCycle()}
                title={
                  isSetFinishedInCycle
                    ? `Mark Cycle ${curCycle} complete, schedule 1 rest day (${addDaysIso(todayIso(), 1)}), and start Cycle ${curCycle + 1}`
                    : `Finish Cycle ${curCycle} early and begin Cycle ${curCycle + 1} (${cycleProgress.targetDaysByCycle[curCycle + 1]}d goal)`
                }
              >
                <FastForward size={15} />
                <span>
                  {isSetFinishedInCycle
                    ? `Complete & Advance to Cycle ${curCycle + 1}`
                    : `Advance to Cycle ${curCycle + 1}`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Preset Sets Grid */}
      <h2 className="section-heading">Book Sets (Select Active Booklet)</h2>
      <div className="sets-grid">
        {PRESET_SETS.map((s) => {
          const isActive = activeSet.id === s.id;
          return (
            <div
              key={s.id}
              className={`set-card ${isActive ? "active" : ""}`}
              onClick={() => onSelectSet(s.id)}
            >
              <div className="set-card-header">
                <h3>{s.name}</h3>
                {s.recommendedLabel && (
                  <span className="rec-pill">{s.recommendedLabel}</span>
                )}
              </div>
              <div className="set-range-meta">
                Exercises #{s.startId}–#{s.endId} ·{" "}
                <strong>{s.puzzleIds.length} puzzles</strong>
              </div>
              <p className="set-desc">{s.description}</p>
              <div className="set-card-footer">
                {isActive ? (
                  <span className="active-indicator">
                    <CheckCircle2 size={15} /> Active Set
                  </span>
                ) : (
                  <span className="select-cta">Activate Set →</span>
                )}
              </div>
            </div>
          );
        })}

        {/* Custom Set Card */}
        <div
          className={`set-card ${activeSet.id === "custom" ? "active" : ""}`}
        >
          <div className="set-card-header">
            <h3>Custom Exercise Range</h3>
            <span className="rec-pill">
              <Sliders size={12} /> Custom
            </span>
          </div>
          <p className="set-desc">
            Carve out your own custom set (e.g., #1–100, or #223–450) while
            tracking full 7-cycle halving goals.
          </p>
          <div className="custom-range-inputs">
            <label>
              <span>From #</span>
              <input
                type="number"
                min={1}
                max={1128}
                value={draftStart}
                onChange={(e) =>
                  setDraftStart(
                    Math.max(1, Math.min(1128, Number(e.target.value) || 1))
                  )
                }
              />
            </label>
            <label>
              <span>To #</span>
              <input
                type="number"
                min={draftStart}
                max={1128}
                value={draftEnd}
                onChange={(e) =>
                  setDraftEnd(
                    Math.max(
                      draftStart,
                      Math.min(1128, Number(e.target.value) || draftStart)
                    )
                  )
                }
              />
            </label>
          </div>
          <button
            className="btn-gold full-width mt-8"
            onClick={() => onUpdateCustomRange(draftStart, draftEnd)}
          >
            Apply Custom Range ({Math.max(1, draftEnd - draftStart + 1)} puzzles)
          </button>
        </div>
      </div>
    </div>
  );
};
