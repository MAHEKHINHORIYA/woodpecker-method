import React, { useMemo, useState } from "react";
import { CheckCircle2, Filter, Play, Search, AlertTriangle } from "lucide-react";
import { CycleProgress, Puzzle, PuzzleLevel } from "../types";
import { ALL_PUZZLES } from "../state/woodpecker";

interface PuzzleBrowserProps {
  cycleProgress: CycleProgress;
  onJumpToPuzzleId: (puzzleId: number) => void;
}

const SECTIONS = Array.from(new Set(ALL_PUZZLES.map((p) => p.section)));

export const PuzzleBrowser: React.FC<PuzzleBrowserProps> = ({
  cycleProgress,
  onJumpToPuzzleId,
}) => {
  const [query, setQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState<"all" | PuzzleLevel>("all");
  const [sectionFilter, setSectionFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "solved" | "unsolved" | "traps"
  >("all");
  const [page, setPage] = useState(0);

  const pageSize = 48;
  const curAttempts =
    cycleProgress.attemptsByCycle[cycleProgress.currentCycle] ?? {};

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_PUZZLES.filter((p: Puzzle) => {
      if (levelFilter !== "all" && p.level !== levelFilter) return false;
      if (sectionFilter !== "all" && p.section !== sectionFilter) return false;
      if (statusFilter === "solved" && !curAttempts[p.id]) return false;
      if (statusFilter === "unsolved" && curAttempts[p.id]) return false;
      if (statusFilter === "traps" && !p.redHerring) return false;
      if (!q) return true;
      return (
        String(p.id) === q ||
        `#${p.id}`.includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.section.toLowerCase().includes(q)
      );
    });
  }, [query, levelFilter, sectionFilter, statusFilter, curAttempts]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = filtered.slice(
    safePage * pageSize,
    safePage * pageSize + pageSize
  );

  return (
    <div className="page-container">
      <div className="page-hero">
        <div>
          <h1>Complete 1,128 Exercise Index</h1>
          <p>
            Every diagram reinstated from Wilhelm Steinitz (#1) through Magnus
            Carlsen (#1128). Search by puzzle number, champion, event, or
            difficulty level.
          </p>
        </div>
        <div className="index-count-badge">
          Showing {filtered.length} of 1,128 puzzles
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="panel-card filters-bar">
        <div className="search-input-wrap">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search #number, player (e.g. Tal, Fischer, Kasparov), event or year..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </div>

        <div className="filter-selects">
          <label className="filter-item">
            <Filter size={14} />
            <select
              value={levelFilter}
              onChange={(e) => {
                setLevelFilter(e.target.value as "all" | PuzzleLevel);
                setPage(0);
              }}
            >
              <option value="all">All Levels (1,128)</option>
              <option value="easy">Easy (#1–222)</option>
              <option value="intermediate">Intermediate (#223–984)</option>
              <option value="advanced">Advanced (#985–1128)</option>
            </select>
          </label>

          <select
            value={sectionFilter}
            onChange={(e) => {
              setSectionFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="all">All World Champions (20)</option>
            {SECTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(
                e.target.value as "all" | "solved" | "unsolved" | "traps"
              );
              setPage(0);
            }}
          >
            <option value="all">All Statuses</option>
            <option value="unsolved">Unsolved in Cycle {cycleProgress.currentCycle}</option>
            <option value="solved">Solved in Cycle {cycleProgress.currentCycle}</option>
            <option value="traps">Red Herrings / Traps (6)</option>
          </select>
        </div>
      </div>

      {/* Puzzle Cards Grid */}
      <div className="browser-grid">
        {pageItems.map((p) => {
          const attempt = curAttempts[p.id];
          return (
            <button
              key={p.id}
              className={`browser-card ${attempt ? "solved" : ""}`}
              onClick={() => onJumpToPuzzleId(p.id)}
            >
              <div className="browser-card-top">
                <span className="puzzle-number">#{p.id}</span>
                <div className="browser-badges">
                  <span className={`level-pill level-${p.level}`}>
                    {p.level}
                  </span>
                  {p.redHerring && (
                    <span className="trap-pill" title="Book Red Herring">
                      <AlertTriangle size={11} />
                    </span>
                  )}
                  {attempt && (
                    <span className="solved-check" title="Completed this cycle">
                      <CheckCircle2 size={14} />
                    </span>
                  )}
                </div>
              </div>

              <div className="browser-title">{p.title}</div>

              <div className="browser-card-bottom">
                <span>
                  {p.sideToMove === "w" ? "△ White" : "▼ Black"} · {p.maxPoints}{" "}
                  pts max
                </span>
                <span className="launch-link">
                  <Play size={12} /> Solve
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="pagination-bar">
          <button
            className="btn-subtle"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            Previous Page
          </button>
          <span>
            Page {safePage + 1} of {totalPages}
          </span>
          <button
            className="btn-subtle"
            disabled={safePage + 1 >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
          >
            Next Page
          </button>
        </div>
      )}
    </div>
  );
};
