import React, { useMemo, useState } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import {
  BookOpen,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Compass,
  Play,
} from "lucide-react";
import { ALL_MOTIFS, BOARD_THEMES, formatSolutionFigurines } from "../state/woodpecker";
import { BoardThemeName } from "../types";

interface BookGuideProps {
  boardTheme: BoardThemeName;
  onStartTraining: () => void;
}

const CHESS_SYMBOLS = [
  { sym: "²", meaning: "White is slightly better" },
  { sym: "³", meaning: "Black is slightly better" },
  { sym: "±", meaning: "White has a clear advantage" },
  { sym: "µ", meaning: "Black has a clear advantage" },
  { sym: "+–", meaning: "White has a decisive advantage" },
  { sym: "–+", meaning: "Black has a decisive advantage" },
  { sym: "=", meaning: "Equal position" },
  { sym: "©", meaning: "With counterplay" },
  { sym: "„", meaning: "With compensation" },
  { sym: "÷", meaning: "Unclear position" },
  { sym: "✓", meaning: "+1 Woodpecker scoring follow-up move" },
];

export const BookGuide: React.FC<BookGuideProps> = ({
  boardTheme,
  onStartTraining,
}) => {
  const [selectedMotifIdx, setSelectedMotifIdx] = useState(0);
  const [step, setStep] = useState(0);

  const motif = ALL_MOTIFS[selectedMotifIdx];
  const theme = BOARD_THEMES[boardTheme];

  const motifFens = useMemo(() => {
    const out: string[] = [motif.fen];
    const c = new Chess(motif.fen);
    for (const mv of motif.moves) {
      try {
        c.move(mv);
        out.push(c.fen());
      } catch {
        break;
      }
    }
    return out;
  }, [motif]);

  const currentFen = motifFens[Math.min(step, motifFens.length - 1)] ?? motif.fen;
  const stm = motif.fen.split(" ")[1] === "b" ? "black" : "white";

  const handleSelectMotif = (idx: number) => {
    setSelectedMotifIdx(idx);
    setStep(0);
  };

  return (
    <div className="page-container">
      <div className="page-hero">
        <div>
          <h1>Book Instructions &amp; Tactical Motifs</h1>
          <p>
            Official 5-Step Woodpecker Method guidelines and all 13 tactical
            motif examples from Hans Tikkanen &amp; Axel Smith&apos;s workbook.
          </p>
        </div>
        <button className="btn-gold" onClick={onStartTraining}>
          <Play size={16} />
          <span>Go to Trainer</span>
        </button>
      </div>

      {/* The Five Steps Summary */}
      <div className="panel-card">
        <div className="panel-title-group mb-12">
          <BookOpen size={18} />
          <h2>The Woodpecker Method in Five Steps (Pages 26–29)</h2>
        </div>

        <div className="five-steps-grid">
          <div className="rule-step">
            <div className="rule-num">Step 1</div>
            <h4>Cycle 1 (~4 Weeks)</h4>
            <p>
              Solve your chosen set of exercises (e.g., 250 for working amateurs,
              or 984 / 1,128 for ambitious tournament players) over roughly 4 weeks.
            </p>
          </div>
          <div className="rule-step">
            <div className="rule-num">Step 2</div>
            <h4>Rest &ge; 1 Full Day</h4>
            <p>
              Take at least one clear day (up to one week) away from tactics
              before restarting the set.
            </p>
          </div>
          <div className="rule-step">
            <div className="rule-num">Step 3</div>
            <h4>Cycle 2 (&le; 2 Weeks)</h4>
            <p>
              Solve the exact same set again in half the time. Continue
              calculating key defensive follow-up lines, not just the first move.
            </p>
          </div>
          <div className="rule-step">
            <div className="rule-num">Step 4</div>
            <h4>Repeat &amp; Halve Days</h4>
            <p>
              Rest and repeat Cycles 3–7, halving target days each round
              (rounded up for odd days: 28 → 14 → 7 → 4 → 2 → 1).
            </p>
          </div>
          <div className="rule-step">
            <div className="rule-num">Step 5</div>
            <h4>1-Day Mastery or 7 Cycles</h4>
            <p>
              Completion occurs when you finish the entire set in a single day or
              after 7 cycles. Cycles 6–7 switch to Speed Mode (pattern spotting).
            </p>
          </div>
        </div>
      </div>

      {/* Interactive 13 Tactical Motifs Showcase */}
      <div className="panel-card">
        <div className="panel-title-group mb-12">
          <Compass size={18} />
          <h2>Summary of Tactical Motifs (Interactive Examples)</h2>
        </div>

        <div className="motifs-layout">
          <div className="motif-list">
            {(["Threats", "Defensive Tactics", "Special Themes"] as const).map(
              (cat) => (
                <div key={cat} className="motif-category-group">
                  <div className="motif-cat-label">{cat}</div>
                  {ALL_MOTIFS.map((m, idx) =>
                    m.category === cat ? (
                      <button
                        key={m.id}
                        className={`motif-item-btn ${
                          selectedMotifIdx === idx ? "active" : ""
                        }`}
                        onClick={() => handleSelectMotif(idx)}
                      >
                        <span>{m.name}</span>
                        <span className="motif-idx">#{m.id}</span>
                      </button>
                    ) : null
                  )}
                </div>
              )
            )}
          </div>

          <div className="motif-viewer">
            <div className="motif-board-wrap">
              <Chessboard
                options={{
                  id: `motif-board-${motif.id}`,
                  position: currentFen,
                  boardOrientation: stm,
                  darkSquareStyle: { backgroundColor: theme.dark },
                  lightSquareStyle: { backgroundColor: theme.light },
                  allowDragging: false,
                  showNotation: true,
                }}
              />
            </div>

            <div className="motif-details">
              <div className="level-pill level-easy">{motif.category}</div>
              <h3>{motif.name}</h3>
              <div className="motif-game-title">{motif.title}</div>
              <p className="motif-summary">{motif.summary}</p>

              <div className="stepper-controls">
                <button
                  className="icon-btn"
                  onClick={() => setStep(0)}
                  disabled={step === 0}
                >
                  <ChevronFirst size={16} />
                </button>
                <button
                  className="icon-btn"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  disabled={step === 0}
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="step-counter">
                  Move {step} / {motifFens.length - 1}
                </span>
                <button
                  className="icon-btn"
                  onClick={() =>
                    setStep((s) => Math.min(motifFens.length - 1, s + 1))
                  }
                  disabled={step >= motifFens.length - 1}
                >
                  <ChevronRight size={16} />
                </button>
                <button
                  className="icon-btn"
                  onClick={() => setStep(motifFens.length - 1)}
                  disabled={step >= motifFens.length - 1}
                >
                  <ChevronLast size={16} />
                </button>
              </div>

              <div className="book-solution-text">
                {formatSolutionFigurines(motif.solution)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Key to Chess Symbols */}
      <div className="panel-card">
        <h2 className="mb-12">Key to Symbols (Book Notation)</h2>
        <div className="symbols-grid">
          {CHESS_SYMBOLS.map((item) => (
            <div key={item.sym} className="symbol-cell">
              <span className="sym-glyph">{item.sym}</span>
              <span className="sym-desc">{item.meaning}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
