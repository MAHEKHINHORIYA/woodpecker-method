import React, { useMemo, useRef, useState } from "react";
import {
  Download,
  FileJson,
  FileSpreadsheet,
  Plus,
  Trash2,
  TrendingUp,
  Upload,
} from "lucide-react";
import { CycleProgress, RecordSessionEntry, TrainingSet } from "../types";
import { buildRecordSheetSummary, todayIso } from "../state/woodpecker";

interface RecordSheetProps {
  activeSet: TrainingSet;
  cycleProgress: CycleProgress;
  sessions: RecordSessionEntry[];
  onAddSession: (entry: Omit<RecordSessionEntry, "id">) => void;
  onDeleteSession: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => void;
}

export const RecordSheet: React.FC<RecordSheetProps> = ({
  activeSet,
  cycleProgress,
  sessions,
  onAddSession,
  onDeleteSession,
  onExportBackup,
  onImportBackup,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedCycle, setSelectedCycle] = useState<number>(
    cycleProgress.currentCycle
  );
  const [showAddForm, setShowAddForm] = useState(false);

  const [formDate, setFormDate] = useState(todayIso());
  const [formMinutes, setFormMinutes] = useState(45);
  const [formExercises, setFormExercises] = useState(20);
  const [formPoints, setFormPoints] = useState(28);
  const [formMaxPoints, setFormMaxPoints] = useState(32);

  const summary = useMemo(
    () => buildRecordSheetSummary(sessions, activeSet.id, selectedCycle),
    [sessions, activeSet.id, selectedCycle]
  );

  const cycleComparison = useMemo(() => {
    return [1, 2, 3, 4, 5, 6, 7].map((c) => ({
      cycle: c,
      targetDays: cycleProgress.targetDaysByCycle[c] ?? 1,
      ...buildRecordSheetSummary(sessions, activeSet.id, c),
    }));
  }, [sessions, activeSet.id, cycleProgress.targetDaysByCycle]);

  const handleExportCsv = () => {
    const header = [
      "Cycle",
      "Set",
      "Date of Session",
      "Minutes",
      "Number of Exercises",
      "Points Scored",
      "Maximum Points Available",
      "Score %",
    ];
    const rows = sessions
      .filter((s) => s.setId === activeSet.id)
      .map((s) => {
        const pct =
          s.maxPointsAvailable > 0
            ? ((s.pointsScored / s.maxPointsAvailable) * 100).toFixed(1)
            : "0.0";
        return [
          s.cycleNumber,
          `"${activeSet.name}"`,
          s.date,
          s.minutes,
          s.exercisesCount,
          s.pointsScored,
          s.maxPointsAvailable,
          `${pct}%`,
        ].join(",");
      });
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `woodpecker-records-${activeSet.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmitManual = (e: React.FormEvent) => {
    e.preventDefault();
    onAddSession({
      setId: activeSet.id,
      cycleNumber: selectedCycle,
      date: formDate,
      minutes: Math.max(1, formMinutes),
      exercisesCount: Math.max(1, formExercises),
      pointsScored: Math.max(0, formPoints),
      maxPointsAvailable: Math.max(1, formMaxPoints),
    });
    setShowAddForm(false);
  };

  return (
    <div className="page-container">
      <div className="page-hero">
        <div>
          <h1>Woodpecker Record Sheets</h1>
          <p>
            Digital replica of pages 390–391. Monitor your two core metrics per
            cycle: <strong>Speed Data</strong> (minutes &amp; exercises solved)
            and optional <strong>Scoring Data</strong> (first move + ✓ points).
          </p>
        </div>

        <div className="hero-actions">
          <button
            className="btn-subtle"
            onClick={() => setShowAddForm((v) => !v)}
          >
            <Plus size={16} />
            <span>Add Manual Session</span>
          </button>
          <button className="btn-subtle" onClick={onExportBackup} title="Save full solved puzzles & time log history JSON">
            <FileJson size={16} />
            <span>Backup JSON</span>
          </button>
          <button
            className="btn-subtle"
            onClick={() => fileInputRef.current?.click()}
            title="Restore solved puzzles & time logs from backup JSON"
          >
            <Upload size={16} />
            <span>Restore JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: "none" }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              file.text().then((txt) => {
                onImportBackup(txt);
                e.target.value = "";
              });
            }}
          />
          <button className="btn-gold" onClick={handleExportCsv}>
            <Download size={16} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Cycle Tabs */}
      <div className="cycle-tabs-bar">
        {[1, 2, 3, 4, 5, 6, 7].map((c) => {
          const count = sessions.filter(
            (s) => s.setId === activeSet.id && s.cycleNumber === c
          ).length;
          return (
            <button
              key={c}
              className={`cycle-tab-btn ${selectedCycle === c ? "active" : ""}`}
              onClick={() => setSelectedCycle(c)}
            >
              <span>Cycle {c}</span>
              {count > 0 && <span className="pill-count">{count}</span>}
            </button>
          );
        })}
      </div>

      {showAddForm && (
        <form className="panel-card manual-session-form" onSubmit={handleSubmitManual}>
          <h3>Log Manual Session for Cycle {selectedCycle}</h3>
          <div className="form-grid">
            <label>
              <span>Date of session</span>
              <input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                required
              />
            </label>
            <label>
              <span>Minutes</span>
              <input
                type="number"
                min={1}
                value={formMinutes}
                onChange={(e) => setFormMinutes(Number(e.target.value) || 1)}
                required
              />
            </label>
            <label>
              <span>Number of Exercises</span>
              <input
                type="number"
                min={1}
                value={formExercises}
                onChange={(e) => setFormExercises(Number(e.target.value) || 1)}
                required
              />
            </label>
            <label>
              <span>Points Scored</span>
              <input
                type="number"
                min={0}
                value={formPoints}
                onChange={(e) => setFormPoints(Number(e.target.value) || 0)}
                required
              />
            </label>
            <label>
              <span>Max Points Available</span>
              <input
                type="number"
                min={1}
                value={formMaxPoints}
                onChange={(e) => setFormMaxPoints(Number(e.target.value) || 1)}
                required
              />
            </label>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="btn-subtle"
              onClick={() => setShowAddForm(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn-gold">
              Save Session Row
            </button>
          </div>
        </form>
      )}

      {/* Official Sample Record Sheet Table */}
      <div className="panel-card record-sheet-paper">
        <div className="sheet-title-row">
          <div className="sheet-title">
            <FileSpreadsheet size={18} />
            <span>
              WOODPECKER CYCLE {selectedCycle} — {activeSet.name.toUpperCase()}
            </span>
          </div>
          <span className="target-days-pill">
            Target Window: {cycleProgress.targetDaysByCycle[selectedCycle] ?? 1}{" "}
            {(cycleProgress.targetDaysByCycle[selectedCycle] ?? 1) === 1
              ? "day"
              : "days"}
          </span>
        </div>

        <div className="table-scroll">
          <table className="record-table">
            <thead>
              <tr className="group-header">
                <th colSpan={4} className="group-speed">
                  Speed Data (main focus)
                </th>
                <th colSpan={4} className="group-scoring">
                  Scoring Data (optional)
                </th>
              </tr>
              <tr>
                <th>Date of session</th>
                <th>Minutes</th>
                <th>Number of Exercises</th>
                <th>Pace (s/puzzle)</th>
                <th>Points scored per session</th>
                <th>Maximum points available</th>
                <th>%</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {summary.rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="empty-row">
                    No sessions logged for Cycle {selectedCycle} yet. Solve
                    exercises in the Trainer and click &ldquo;Log Session&rdquo;, or
                    add a session manually above.
                  </td>
                </tr>
              ) : (
                summary.rows.map((row) => {
                  const pct =
                    row.maxPointsAvailable > 0
                      ? ((row.pointsScored / row.maxPointsAvailable) * 100).toFixed(
                          1
                        )
                      : "0.0";
                  const secPerEx =
                    row.exercisesCount > 0
                      ? Math.round((row.minutes * 60) / row.exercisesCount)
                      : 0;
                  return (
                    <tr key={row.id}>
                      <td className="tabular">{row.date}</td>
                      <td className="tabular">{row.minutes}</td>
                      <td className="tabular">{row.exercisesCount}</td>
                      <td className="tabular">{secPerEx}s</td>
                      <td className="tabular">{row.pointsScored}</td>
                      <td className="tabular">{row.maxPointsAvailable}</td>
                      <td className="tabular font-semibold">{pct}%</td>
                      <td>
                        <button
                          className="icon-btn danger"
                          title="Delete entry"
                          onClick={() => onDeleteSession(row.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="total-row">
                <td>Total</td>
                <td className="tabular">{summary.totalMinutes} min</td>
                <td className="tabular">{summary.totalExercises}</td>
                <td className="tabular">{summary.secPerPuzzle}s</td>
                <td className="tabular">{summary.totalPoints}</td>
                <td className="tabular">{summary.totalMaxPoints}</td>
                <td className="tabular">{summary.pct}%</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Cycle-over-Cycle Progression Overview */}
      <div className="panel-card">
        <div className="panel-title-group mb-12">
          <TrendingUp size={18} />
          <h2>Cycle-over-Cycle Speed &amp; Accuracy Comparison</h2>
        </div>

        <div className="table-scroll">
          <table className="record-table">
            <thead>
              <tr>
                <th>Cycle</th>
                <th>Target Days</th>
                <th>Sessions</th>
                <th>Total Minutes</th>
                <th>Exercises Logged</th>
                <th>Pace (sec/puzzle)</th>
                <th>Score %</th>
              </tr>
            </thead>
            <tbody>
              {cycleComparison.map((row) => (
                <tr key={row.cycle}>
                  <td>
                    <strong>Cycle {row.cycle}</strong>
                  </td>
                  <td className="tabular">{row.targetDays}d</td>
                  <td className="tabular">{row.rows.length}</td>
                  <td className="tabular">{row.totalMinutes}m</td>
                  <td className="tabular">{row.totalExercises}</td>
                  <td className="tabular">
                    {row.totalExercises > 0 ? `${row.secPerPuzzle}s` : "—"}
                  </td>
                  <td className="tabular">
                    {row.totalMaxPoints > 0 ? `${row.pct}%` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
