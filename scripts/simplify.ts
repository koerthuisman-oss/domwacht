// shared by the scripts that bake map geometry into the app

/**
 * a line with fewer points that stays within `tolerance` degrees of `line`
 * (ramer-douglas-peucker). 0.00005 degrees is about 5 meters
 */
export function simplify(
  line: Array<[number, number]>,
  tolerance: number,
): Array<[number, number]> {
  const first = line[0];
  const last = line.at(-1);

  if (!first || !last || line.length < 3) {
    return line;
  }

  let farthest = 0;
  let farthestIndex = 0;

  for (const [index, point] of line.entries()) {
    const away = offLine(point, first, last);

    if (away > farthest) {
      farthest = away;
      farthestIndex = index;
    }
  }

  if (farthest <= tolerance) {
    return [first, last];
  }

  return [
    ...simplify(line.slice(0, farthestIndex + 1), tolerance).slice(0, -1),
    ...simplify(line.slice(farthestIndex), tolerance),
  ];
}

/** how far `point` is from the line through `start` and `end` */
function offLine(point: [number, number], start: [number, number], end: [number, number]) {
  const [x, y] = point;
  const [x1, y1] = start;
  const [x2, y2] = end;
  const length = Math.hypot(x2 - x1, y2 - y1);

  if (length === 0) {
    return Math.hypot(x - x1, y - y1);
  }

  return Math.abs((y2 - y1) * x - (x2 - x1) * y + x2 * y1 - y2 * x1) / length;
}
