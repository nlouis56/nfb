import React, { useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocalStorage, parseNames, shuffle, parseCSV, type Snapshot } from "./utils";
import { Card, Pill, ProgressBar } from "./components";

// Name Battle - Tournament Picker (TypeScript + CSV import)
// --------------------------------------------------------
// Features
//  - Paste names or import from CSV (drag & drop or file picker)
//  - Tournament-style head‑to‑head chooser with rounds & byes
//  - Undo last pick, Reset, Shuffle, Export JSON
//  - Autosaves state to localStorage
//  - Framer Motion animations for delightful interactions

// ---------- App Component ----------

export default function NameBattleApp() {
  // Source text for names (also shown/edited in the textarea)
  const [namesText, setNamesText] = useLocalStorage<string>(
    "nb:namesText:ts",
    [
      "Luminéo",
      "BrightLoop",
      "NovaNest",
      "Paper Kite",
      "Sprout & Co",
      "Kindleworks",
      "Nimbus & Pine",
      "Salt + Cedar",
      "Fieldnote",
      "Hatchery",
      "Marble & Mint",
      "Copper Finch",
    ].join("\n")
  );

  // Tournament state
  const [pool, setPool] = useLocalStorage<string[]>("nb:pool:ts", []);
  const [winners, setWinners] = useLocalStorage<string[]>("nb:winners:ts", []);
  const [index, setIndex] = useLocalStorage<number>("nb:index:ts", 0);
  const [round, setRound] = useLocalStorage<number>("nb:round:ts", 0);
  const [champion, setChampion] = useLocalStorage<string | null>("nb:champion:ts", null);
  const [, setHistory] = useLocalStorage<Snapshot[]>("nb:history:ts", []);

  const sourceNames = useMemo(() => parseNames(namesText), [namesText]);
  const inTournament = round > 0 && !champion;

  const progress = useMemo(() => {
    if (!inTournament) return { currentPair: 0, pairsThisRound: 0 };
    const pairsThisRound = Math.floor(pool.length / 2);
    const currentPair = Math.min(Math.floor(index / 2) + 1, Math.max(pairsThisRound, 1));
    return { currentPair, pairsThisRound };
  }, [inTournament, pool.length, index]);

  function pushHistory() {
    setHistory((h) => [...h, { pool, winners, index, round, champion }]);
  }

  function popHistory() {
    setHistory((h) => {
      if (!h.length) return h;
      const prev = h[h.length - 1];
      setPool(prev.pool);
      setWinners(prev.winners);
      setIndex(prev.index);
      setRound(prev.round);
      setChampion(prev.champion);
      return h.slice(0, -1);
    });
  }

  function startTournament() {
    if (sourceNames.length < 2) {
      alert("Add at least 2 names to start.");
      return;
    }
    setPool(shuffle(sourceNames));
    setWinners([]);
    setIndex(0);
    setRound(1);
    setChampion(null);
    setHistory([]);
  }

  function resetAll() {
    setPool([]);
    setWinners([]);
    setIndex(0);
    setRound(0);
    setChampion(null);
    setHistory([]);
  }

  const currentA = pool[index];
  const currentB = pool[index + 1];

  function autoAdvanceIfOdd(nextWinners: string[], nextIndex: number, currentPool: string[]) {
    if (currentPool.length % 2 === 1 && nextIndex >= currentPool.length - 1) {
      const bye = currentPool[currentPool.length - 1];
      // Only add bye if not already in winners to prevent duplicates
      if (!nextWinners.includes(bye)) {
        nextWinners.push(bye);
      }
    }
  }

  function advanceBye(byeName: string) {
    if (!inTournament || !currentA) return;
    pushHistory();

    const nextWinners = winners.slice();
    nextWinners.push(byeName);

    // For bye situations, we move to the next index but skip autoAdvanceIfOdd
    // because we're manually handling the bye player
    const nextIndex = index + 2;

    if (nextIndex >= pool.length) {
      if (nextWinners.length === 1) {
        setChampion(nextWinners[0]);
        setPool([]);
        setWinners([]);
        setIndex(0);
        setRound((r) => r + 1);
      } else {
        setPool(nextWinners);
        setWinners([]);
        setIndex(0);
        setRound((r) => r + 1);
      }
    } else {
      setWinners(nextWinners);
      setIndex(nextIndex);
    }
  }

  function pick(winner: string) {
    if (!inTournament || !currentA || !currentB) return;
    pushHistory();

    const nextWinners = winners.slice();
    nextWinners.push(winner);

    const nextIndex = index + 2;

    // Only call autoAdvanceIfOdd if the next match won't be a bye
    // (we handle byes manually now)
    const willNextMatchBeBye = nextIndex === pool.length - 1 && pool.length % 2 === 1;
    if (!willNextMatchBeBye) {
      autoAdvanceIfOdd(nextWinners, nextIndex, pool);
    }

    if (nextIndex >= pool.length) {
      if (nextWinners.length === 1) {
        setChampion(nextWinners[0]);
        setPool([]);
        setWinners([]);
        setIndex(0);
        setRound((r) => r + 1);
      } else {
        setPool(nextWinners);
        setWinners([]);
        setIndex(0);
        setRound((r) => r + 1);
      }
    } else {
      setWinners(nextWinners);
      setIndex(nextIndex);
    }
  }

  const shareText = useMemo(() => (
    champion ? `My winner is "${champion}" after ${Math.max(round - 1, 1)} rounds in Name Battle!` : ""
  ), [champion, round]);

  function exportResults() {
    const data = { champion, roundsCompleted: Math.max(round - 1, 0), timestamp: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `name-battle-${Date.now()}.json`; a.click();
    URL.revokeObjectURL(url);
  }

  // ---------- CSV Import ----------

  async function handleCSVFile(file: File) {
    const text = await file.text();
    const cells = parseCSV(text);
    if (!cells.length) { alert("No values found in CSV."); return; }
    const combined = Array.from(new Set([...sourceNames, ...cells]));
    setNamesText("");
    setNamesText(combined.join("\n"));
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleCSVFile(file);
  }

  // ---------- JSX ----------

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white text-gray-900">
      {/* Top Bar */}
      <nav className="sticky top-0 z-10 border-b bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60">
        <div className="max-w-5xl mx-auto px-4 md:px-6 h-14 flex items-center gap-4">
            <button
            onClick={resetAll}
            className="flex items-center gap-2 hover:opacity-70 transition-opacity"
            >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gray-900 text-white text-sm font-bold">NFB</span>
            <span className="font-semibold tracking-tight">Name Finding Battle</span>
            </button>
          <div className="ml-auto flex items-center gap-2">
            {inTournament && (
              <>
                <Pill>Round {round}</Pill>
                <Pill>Match {progress.currentPair} / {Math.max(progress.pairsThisRound, 1)}</Pill>
              </>
            )}
          </div>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-4 md:px-6 py-8 md:py-12">
        <header className="mb-6 md:mb-10">
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Name Finding Battle</h1>
          <p className="text-gray-600 mt-2">Tournament-style picker for the name of your next idea. Type them out or import a CSV file to get started.</p>
        </header>

        {/* Setup Panel */}
        {round === 0 && !champion && (
          <section className="space-y-4">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={onDrop}
              className="border-2 border-dashed rounded-2xl p-4 md:p-6 text-center bg-gray-50"
            >
              <p className="text-sm text-gray-600">Paste names below or drop a CSV / click to pick a file</p>
              <div className="mt-3 flex items-center justify-center gap-2">
                <label className="cursor-pointer px-3 py-2 rounded-xl border bg-white hover:shadow inline-flex items-center gap-2">
                  <input type="file" accept=".csv,.txt" className="hidden" onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleCSVFile(file);
                  }} />
                  Import CSV
                </label>
                <Pill>{sourceNames.length} name{sourceNames.length === 1 ? "" : "s"}</Pill>
              </div>
            </div>

            <label className="block text-sm font-medium">Your name ideas</label>
            <textarea
              value={namesText}
              onChange={(e) => setNamesText(e.target.value)}
              className="w-full h-48 border rounded-xl p-3 focus:outline-none focus:ring focus:ring-gray-200"
              placeholder="One idea per line…"
            />

            <div className="flex flex-wrap items-center gap-2">
                <button
                onClick={() => setNamesText(Array.from(new Set(parseNames(namesText))).join("\n"))}
                className="px-4 py-2 rounded-xl border shadow-sm hover:shadow"
                title="Remove duplicates and clean up formatting"
                >Tidy list</button>
                <button
                onClick={() => setNamesText(shuffle(sourceNames).join("\n"))}
                className="px-4 py-2 rounded-xl border shadow-sm hover:shadow"
                title="Randomize the order of names"
                >Shuffle</button>
                <button
                onClick={() => setNamesText("")}
                className="px-4 py-2 rounded-xl border shadow-sm hover:shadow"
                title="Remove all names from the list"
                >Clear</button>
                <div className="ml-auto" />
                <button
                onClick={startTournament}
                className="px-5 py-3 rounded-xl bg-black text-white hover:opacity-90"
                title="Begin the tournament with current names"
                >Start Tournament</button>
            </div>
          </section>
        )}

        {/* Tournament Panel */}
        {inTournament && (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="ml-auto flex gap-2">
                <button onClick={popHistory} className="px-3 py-2 rounded-xl border hover:shadow">Undo</button>
                <button onClick={resetAll} className="px-3 py-2 rounded-xl border hover:shadow">Reset</button>
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={`${currentA}|${currentB}|${index}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6"
              >
                <Card onClick={() => currentA && (currentB ? pick(currentA) : advanceBye(currentA))} disabled={!currentA}>{currentA ?? "Waiting…"}</Card>
                <Card onClick={() => currentB && pick(currentB)} disabled={!currentB}>{currentB ?? "(bye)"}</Card>
              </motion.div>
            </AnimatePresence>

            <div className="flex justify-center">
              <button
                onClick={() => {
                  if (!inTournament || !currentA) return;

                  if (!currentB) {
                    // Handle bye situation - skip this player
                    pushHistory();
                    const nextIndex = index + 2;

                    if (nextIndex >= pool.length) {
                      if (winners.length === 1) {
                        setChampion(winners[0]);
                        setPool([]);
                        setWinners([]);
                        setIndex(0);
                        setRound((r) => r + 1);
                      } else if (winners.length === 0) {
                        // No winners at all, end tournament
                        setPool([]);
                        setWinners([]);
                        setIndex(0);
                        setRound(0);
                      } else {
                        setPool(winners);
                        setWinners([]);
                        setIndex(0);
                        setRound((r) => r + 1);
                      }
                    } else {
                      setIndex(nextIndex);
                    }
                    return;
                  }

                  // Handle normal match - skip both players
                  pushHistory();
                  const nextIndex = index + 2;
                  autoAdvanceIfOdd(winners, nextIndex, pool);

                  if (nextIndex >= pool.length) {
                    if (winners.length === 1) {
                      setChampion(winners[0]);
                      setPool([]);
                      setWinners([]);
                      setIndex(0);
                      setRound((r) => r + 1);
                    } else if (winners.length === 0) {
                      // No winners at all, end tournament
                      setPool([]);
                      setWinners([]);
                      setIndex(0);
                      setRound(0);
                    } else {
                      setPool(winners);
                      setWinners([]);
                      setIndex(0);
                      setRound((r) => r + 1);
                    }
                  } else {
                    setIndex(nextIndex);
                  }
                }}
                className="px-4 py-2 rounded-xl border hover:shadow text-sm text-gray-600"
              >
                {!currentB ? "Skip bye" : "None of these"}
              </button>
            </div>

            <ProgressBar value={progress.pairsThisRound ? (Math.min(progress.currentPair, progress.pairsThisRound) / progress.pairsThisRound) * 100 : 100} />
          </section>
        )}

        {/* Champion Panel */}
        {champion && (
          <section className="space-y-4">
            <div className="text-center py-10 border rounded-2xl bg-white">
              <div className="text-sm uppercase tracking-widest text-gray-500">Champion</div>
              <motion.div layout className="text-4xl md:text-5xl font-bold mt-2">{champion} 🏆</motion.div>
              <div className="mt-4 text-gray-600">Won after {Math.max(round - 1, 1)} round{Math.max(round - 1, 1) === 1 ? "" : "s"}.</div>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <button onClick={exportResults} className="px-4 py-2 rounded-xl border hover:shadow">Export JSON</button>
                <a
                  className="px-4 py-2 rounded-xl border hover:shadow"
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`}
                  target="_blank" rel="noreferrer"
                >Share on X</a>
                <button onClick={resetAll} className="px-4 py-2 rounded-xl border hover:shadow">Start Over</button>
              </div>
            </div>

            <div>
              <h2 className="font-semibold mb-2">Run again with the same names?</h2>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setChampion(null);
                    setRound(1);
                    setPool(shuffle(parseNames(namesText)));
                    setWinners([]);
                    setIndex(0);
                    setHistory([]);
                  }}
                  className="px-4 py-2 rounded-xl border hover:shadow"
                >New Bracket (shuffle)</button>
              </div>
            </div>
          </section>
        )}

        {/* Footer / Help */}
        <footer className="mt-12 text-sm text-gray-500">
          <details>
            <summary className="cursor-pointer">How to use Name Finding Battle</summary>
            <div className="mt-2 space-y-3">
              <div>
          <h4 className="font-medium text-gray-700">Getting Started</h4>
          <ul className="list-disc ml-5 mt-1 space-y-1">
            <li>Type your name ideas in the text area (one per line)</li>
            <li>Or import from a CSV file by dragging & dropping or clicking "Import CSV"</li>
            <li>Need at least 2 names to start a tournament</li>
          </ul>
              </div>
              <div>
          <h4 className="font-medium text-gray-700">Tournament Rules</h4>
          <ul className="list-disc ml-5 mt-1 space-y-1">
            <li>Names are randomly paired for head-to-head battles</li>
            <li>Click your preferred name from each pair</li>
            <li>Winners advance to the next round until one champion remains</li>
            <li>If there's an odd number, the last name gets a "bye" to the next round</li>
            <li>Use "None of these" to skip both options (neither advances)</li>
          </ul>
              </div>
              <div>
          <h4 className="font-medium text-gray-700">Tips</h4>
          <ul className="list-disc ml-5 mt-1 space-y-1">
            <li>Use "Undo" if you change your mind about a pick</li>
            <li>Results are automatically saved to your browser</li>
            <li>Export your winner as JSON or share on social media</li>
            <li>Run multiple tournaments with the same names using "New Bracket"</li>
          </ul>
              </div>
            </div>
          </details>
        </footer>
      </div>
    </div>
  );
}
