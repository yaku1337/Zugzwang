import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Board3D } from "./Board3D";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_D4_FEN = "rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("Board3D — Square width regression", () => {
  it("rerenders after a move without throwing 'Square width not found'", async () => {
    const errors: unknown[] = [];
    const errSpy = vi.spyOn(console, "error").mockImplementation((...args) => {
      errors.push(args);
    });

    const view = render(
      <Board3D
        fen={START_FEN}
        playerColor="white"
        lastMove={null}
        checkSquare={null}
        canDrag={true}
        onMove={() => true}
        boardId="test-board-3d"
      />,
    );

    await new Promise((r) => setTimeout(r, 50));

    view.rerender(
      <Board3D
        fen={AFTER_D4_FEN}
        playerColor="white"
        lastMove={{ from: "d2", to: "d4", san: "d4" }}
        checkSquare={null}
        canDrag={true}
        onMove={() => true}
        boardId="test-board-3d"
      />,
    );

    await new Promise((r) => setTimeout(r, 50));

    const flat = errors.map((a) => JSON.stringify(a)).join("\n");
    expect(flat).not.toMatch(/Square width not found/i);

    errSpy.mockRestore();
  });
});
