import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Board2D } from "./Board2D";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_D4_FEN = "rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1";

function mountInSizedContainer(size: number) {
  const host = document.createElement("div");
  host.style.width = `${size}px`;
  host.style.height = `${size}px`;
  document.body.appendChild(host);

  return render(
    <Board2D
      fen={START_FEN}
      playerColor="white"
      lastMove={null}
      checkSquare={null}
      canDrag={true}
      onMove={() => true}
      boardId="test-board"
    />,
    { container: host },
  );
}

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("Board2D — Square width regression", () => {
  it.each([
    ["desktop", 640],
    ["tablet", 480],
    ["mobile", 360],
  ])("renders at %s width (%ipx) without 'Square width not found'", async (_label, size) => {
    const errors: unknown[] = [];
    const errSpy = vi.spyOn(console, "error").mockImplementation((...args) => {
      errors.push(args);
    });

    const view = mountInSizedContainer(size);

    // Let ResizeObserver microtask + react-chessboard effects flush.
    await new Promise((r) => setTimeout(r, 50));

    view.rerender(
      <Board2D
        fen={AFTER_D4_FEN}
        playerColor="white"
        lastMove={{ from: "d2", to: "d4", san: "d4" }}
        checkSquare={null}
        canDrag={true}
        onMove={() => true}
        boardId="test-board"
      />,
    );

    await new Promise((r) => setTimeout(r, 50));

    const flat = errors.map((a) => JSON.stringify(a)).join("\n");
    expect(flat).not.toMatch(/Square width not found/i);
    expect(flat).not.toMatch(/\[Board2D\] Board container has zero size/);

    errSpy.mockRestore();
  });
});
