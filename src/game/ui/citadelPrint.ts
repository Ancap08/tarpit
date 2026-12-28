import type Phaser from 'phaser';

/** A small, static woodcut for the first page. All shapes share the original
 * illustration slot. No texture fetch or frame callback on the title. */
export function drawCitadelPrint(g: Phaser.GameObjects.Graphics, cx: number, y: number, width: number, height: number) {
  const s = Math.min(width / 300, height / 120);
  const left = cx - 150 * s, top = y + (height - 120 * s) / 2;
  const ink = 0x193934, fir = 0x31584b, moss = 0x789068, pale = 0xb3b88a;
  const brass = 0xe7a74b, cream = 0xffe3a3, red = 0xa13428, shadow = 0x60362c;
  const shape = (colour: number, ...xy: number[]) => {
    const points = [];
    for (let i = 0; i < xy.length; i += 2) points.push({ x: left + xy[i] * s, y: top + xy[i + 1] * s });
    g.fillStyle(colour).fillPoints(points, true);
  };
  const box = (c: number, x: number, y: number, w: number, h: number) =>
    g.fillStyle(c).fillRect(left + x * s, top + y * s, w * s, h * s);
  const dot = (c: number, x: number, y: number, r: number) =>
    g.fillStyle(c).fillCircle(left + x * s, top + y * s, r * s);

  // The pass behind the sun, with gaps in the ridges for the road.
  dot(0xf4b653, 131, 52, 40);
  for (const [x, y, w] of [[72, 27, 43], [80, 30, 20], [143, 39, 40], [61, 41, 45]]) {
    shape(0xfff9eb, x, y, x + w, y, x + w - 15, y + 2, x + 7, y + 2);
  }
  shape(0xd8c69a, 9, 78, 44, 49, 55, 55, 81, 35, 117, 65, 135, 56, 147, 63, 178, 37, 201, 61, 244, 37, 289, 79);
  shape(0xffedc6, 62, 50, 81, 35, 99, 50, 84, 43, 82, 47, 78, 43);
  shape(pale, 7, 85, 48, 60, 67, 61, 95, 46, 119, 66, 138, 73, 162, 61, 218, 74, 265, 54, 294, 86, 195, 95, 94, 94);
  shape(moss, 18, 90, 90, 65, 123, 76, 152, 71, 218, 54, 281, 87, 185, 109, 90, 107);

  const tower = (x: number, y: number, w: number, h: number) => {
    box(ink, x, y, w, h);
    box(0xcc8550, x + 1, y + 1, w * .46, h - 2);
    box(shadow, x + w * .46, y + 1, w * .32, h - 2);
    box(ink, x - 1, y - 2, w + 2, 4);
    box(brass, x - 1, y - 2, w * .55, 1.4);
    for (let i = 0; i < 3; i++) {
      box(ink, x - 1 + i * (w - 2) / 2, y - 6, 4, 5);
      box(brass, x - 1 + i * (w - 2) / 2, y - 6, 2, 4);
    }
    box(ink, x + 3, y + 5, 2, 6);
    box(cream, x + w * .6, y + 5, 1.6, 4);
  };
  box(ink, 198, 3, 1.5, 19);
  shape(red, 199, 4, 210, 7, 227, 5, 221, 10, 226, 14, 213, 16, 199, 12);
  shape(brass, 204, 7, 207, 10, 209, 8, 211, 11, 214, 9, 213, 13, 205, 12);
  tower(186, 26, 25, 40);
  tower(212, 38, 15, 30);
  box(ink, 160, 51, 73, 24);
  box(shadow, 161, 53, 67, 19);
  for (let x = 162; x < 229; x += 7) box(ink, x, 47, 4, 6);
  tower(153, 47, 16, 33);
  tower(226, 45, 17, 35);
  tower(176, 48, 30, 31);
  dot(ink, 191, 65, 8);
  box(ink, 183, 65, 16, 13);
  dot(brass, 191, 66, 5);
  box(brass, 186, 66, 10, 10);
  for (let x = 188; x <= 194; x += 3) box(ink, x, 61, 1, 5);
  shape(fir, 66, 101, 120, 89, 160, 72, 198, 72, 234, 66, 288, 88, 256, 102, 198, 113, 109, 111);
  shape(cream, 186, 72, 196, 72, 167, 84, 188, 90, 195, 95, 192, 101, 159, 113, 118, 112, 177, 98, 179, 94, 152, 86, 155, 82);
  shape(brass, 118, 112, 177, 98, 179, 94, 181, 98, 145, 113);

  const pine = (x: number, y: number, h: number, c: number) => {
    const w = h * .24;
    shape(c, x, y - h, x + w * .7, y - h * .48, x + w * .4, y - h * .53,
      x + w, y - 3, x + 1, y - 5, x + 1, y, x - 1, y, x - 1, y - 5,
      x - w, y - 3, x - w * .4, y - h * .53, x - w * .7, y - h * .48);
  };
  for (const [x, y, h] of [[16, 89, 31], [32, 89, 50], [44, 84, 29], [108, 95, 18], [126, 89, 28],
    [139, 84, 23], [243, 82, 23], [256, 86, 41], [279, 91, 35]]) pine(x, y, h, fir);
  shape(ink, 0, 89, 44, 79, 87, 85, 109, 99, 141, 106, 112, 115, 58, 107);
  shape(ink, 165, 116, 214, 97, 226, 86, 258, 81, 300, 91, 251, 105);
  for (const [x, y, h] of [[23, 94, 49], [42, 91, 28], [231, 97, 29], [268, 94, 55], [288, 93, 22]]) pine(x, y, h, ink);

  // Bronze field gun, brass bands and a flash over the valley.
  shape(shadow, 44, 88, 71, 70, 79, 79, 54, 93);
  shape(ink, 49, 67, 82, 56, 87, 68, 55, 84);
  shape(brass, 52, 68, 81, 58, 82, 60, 53, 71);
  shape(ink, 78, 55, 84, 53, 90, 69, 84, 71);
  shape(brass, 78, 56, 80, 55, 86, 70, 84, 71);
  dot(ink, 65, 82, 14);
  dot(brass, 65, 82, 11);
  dot(shadow, 65, 82, 9);
  for (let i = 0; i < 8; i++) {
    const dx = 9 * Math.cos(i * Math.PI / 4), dy = 9 * Math.sin(i * Math.PI / 4);
    shape(brass, 65 + dx - dy / 10, 82 + dy + dx / 10, 65 + dx + dy / 10, 82 + dy - dx / 10, 65, 82);
  }
  dot(ink, 65, 82, 4);
  dot(cream, 65, 82, 2);
  shape(0xd45022, 89, 55, 95, 45, 96, 51, 114, 43, 101, 55, 110, 56, 92, 62);
  shape(cream, 89, 56, 104, 50, 94, 58, 91, 60);
  dot(ink, 122, 42, 3.5);
  dot(cream, 121, 41, 1);
}
