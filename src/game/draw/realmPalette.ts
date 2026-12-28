import type { Realm } from '../../sim/types';

type Colours = [number, number, number, number, number, number];
// Bedrock, seams, road shadow, road surface, signal, trim.
export const terrain: Record<Realm, Colours> = {
  powder: [0x45354a, 0x6a4450, 0x261936, 0xcd8851, 0xff682e, 0xffdf83],
  cart: [0x314159, 0x4d6382, 0x20233a, 0xaa8571, 0x49ddd4, 0xffcd69],
  foundry: [0x382735, 0x5a3737, 0x1b1729, 0xbe7154, 0xff492b, 0xffce57],
  kite: [0x72a979, 0xa8c868, 0x436e62, 0xffdc94, 0xf24064, 0xffefbf],
  bell: [0x656398, 0xa58bc2, 0x413269, 0xefbb8d, 0x7feeff, 0xffda63],
  palace: [0x326577, 0x64928f, 0x18335b, 0xe3ac7a, 0xff5c64, 0xffe4a1],
};
export const skyRealm = (kind: Realm) => kind === 'kite' || kind === 'bell' || kind === 'palace';
export const hue = (colour: number) => '#' + colour.toString(16).padStart(6, '0');
