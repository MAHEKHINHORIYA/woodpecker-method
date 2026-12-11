# The Woodpecker Method — Interactive Chess Tactics Trainer

Private study & training web app implementing the 5-step **Woodpecker Method** (7 halving cycles across Easy, Intermediate, and Advanced tactical sets, record sheets, and tactical motif study).

## Run Anytime on Your Mac

```bash
./start.sh
```

Or manually:

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH"
npm run dev
```

Then open the local URL printed in the terminal (e.g. `http://127.0.0.1:5173`).

## Saving Your History
- Sign in with any email address (e.g. `player@woodpecker.local`) to isolate your solved puzzles, cycle progress, and session time logs per profile in `localStorage`.
- Use **Record Sheet → Backup JSON / Restore JSON** anytime to download or restore a portable `.json` backup file of your complete training history.

## Keeping This Private on GitHub
Make sure you push to a **Private** repository (`Visibility: Private`) on GitHub so book content stays strictly private for personal study.
