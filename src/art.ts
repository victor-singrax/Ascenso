export function skyline() {
  const c = document.querySelector("canvas")!.getContext("2d")!;
  function box(x: number, y: number, w: number, h: number, col: string) {
    c.fillStyle = col;
    c.fillRect(Math.floor(x), Math.floor(y), w, h);
  }
  box(0, 0, 248, 98, "#77c5ae");
  c.fillStyle = "#fff1b3";
  c.beginPath();
  c.arc(163, 36, 23, 0, 7);
  c.fill();
  for (let i = 0; i < 25; i++)
    box((i * 49) % 248, (i * 7) % 49, 5 + (i % 18), 1, "#c3e3bf");
  for (let j = 0; j < 3; j++)
    for (let x = 0; x < 248; x += 3)
      box(
        x,
        48 +
          j * 18 -
          12 * Math.sin(x / 22 + j) -
          5 * Math.sin(x / 6) -
          Math.abs(x - 152) * 0.17,
        3,
        100,
        ["#529a8f", "#336e6b", "#21474a"][j],
      );
  for (const [x, y, w] of [
    [0, 19, 27],
    [25, 38, 13],
    [37, 56, 37],
    [73, 68, 30],
    [205, 44, 23],
    [226, 25, 24],
    [184, 61, 17],
    [117, 77, 40],
  ]) {
    box(x, y, w, 98, "#12272b");
    box(x + 3, y - 6, 5, 6, "#12272b");
    box(x + 4, y - 15, 1, 15, "#12272b");
    for (let i = 3; i < w - 3; i += 5)
      box(x + i, y + 4, 2, 3, i % 3 ? "#f5c978" : "#417473");
  }
  for (let x = 0; x < 248; x++)
    box(x, 17 + 37 * Math.sin((Math.PI * x) / 248), 1, 1, "#12272b");
  box(0, 88, 248, 10, "#12272b");
}
