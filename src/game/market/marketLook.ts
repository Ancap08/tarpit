interface Cloth {
  cloth: string;
  hem: string;
}

export interface MarketLook {
  ground: [string, string, string, string];
  meadow: [string, string];
  shore: [string, string];
  water: [string, string, string, string, string, string, string];
  sky: [string, string, string];
  cloth: [Cloth, Cloth, Cloth];
}

const linen = { cloth: '#ca9a4b', hem: '#8f6337' };
const red = { cloth: '#c94833', hem: '#9f3529' };
const sea = { cloth: '#307d72', hem: '#245449' };
const indigo = { cloth: '#4d6e9a', hem: '#384e74' };
const lilac = { cloth: '#8b658a', hem: '#614567' };
const sage = { cloth: '#81884a', hem: '#54633a' };
const brass = { cloth: '#d3a04b', hem: '#90612c' };
const crimson = { cloth: '#a8324a', hem: '#722136' };

const looks: Readonly<Partial<Record<number, MarketLook>>> = {
  1: {
    ground: ['#a0a24c', '#7c934d', '#5b854e', '#4c7652'],
    meadow: ['#1b573c68', '#e2d07568'], shore: ['#556445', '#c0ae74'],
    water: ['#96c8a7', '#5db2a4', '#288895', '#26758b', '#286c84', '#287f8a', '#4a9f9d'],
    sky: ['#b8e1c37a', '#67bdaf66', '#36688a65'], cloth: [red, linen, sea],
  },
  2: {
    ground: ['#898658', '#757b56', '#586c56', '#435b52'],
    meadow: ['#383f5b66', '#c5b47b68'], shore: ['#505a56', '#b5a397'],
    water: ['#a2b7ad', '#789aa5', '#5b7f9c', '#506a8d', '#475d80', '#597996', '#7798a4'],
    sky: ['#c5cbd66b', '#adabc067', '#3a436f65'], cloth: [lilac, indigo, linen],
  },
  4: {
    ground: ['#a59d4d', '#89914d', '#638550', '#497648'],
    meadow: ['#174b4a90', '#ddd07580'], shore: ['#596c42', '#d8bf7c'],
    water: ['#82c7ba', '#54aead', '#258993', '#166d80', '#16677b', '#1f8490', '#53afad'],
    sky: ['#8bd3c36b', '#5ab5c067', '#185d796d'], cloth: [sea, red, linen],
  },
  5: {
    ground: ['#849587', '#748776', '#56776e', '#3d6060'],
    meadow: ['#253f5d7f', '#c2c6a75e'], shore: ['#4c6361', '#b3c0ab'],
    water: ['#8bcabe', '#4ba5ac', '#297d98', '#235b7d', '#224d74', '#2c7390', '#4f9aa5'],
    sky: ['#bce3dc7f', '#66afc16b', '#142c576b'], cloth: [indigo, sage, linen],
  },
  6: {
    ground: ['#99915d', '#7d8356', '#617356', '#4a6651'],
    meadow: ['#304b427a', '#d1bd7066'], shore: ['#495448', '#a6a184'],
    water: ['#9bbaa7', '#779f98', '#567f80', '#446d73', '#365e69', '#507b80', '#759b93'],
    sky: ['#b4d2bf7a', '#72a89973', '#22475a60'], cloth: [sage, linen, red],
  },
  7: {
    ground: ['#b7a66d', '#a09764', '#7f8863', '#637a65'],
    meadow: ['#66503a7d', '#dfca9374'], shore: ['#6b7252', '#e6cd8f'],
    water: ['#bcd5ad', '#8fb9a6', '#669f9b', '#4d8a91', '#407883', '#588d88', '#89b5a0'],
    sky: ['#f4dfb877', '#96cab883', '#4e737469'], cloth: [lilac, sea, linen],
  },
  8: {
    ground: ['#ba9058', '#9d8559', '#78754f', '#5b684b'],
    meadow: ['#624c4263', '#e7bb7489'], shore: ['#696249', '#d2a675'],
    water: ['#98b4a2', '#73a39c', '#4e8a90', '#3f7482', '#39687e', '#4e8091', '#72a0a5'],
    sky: ['#e1c6a77d', '#6eacac6b', '#313c615a'], cloth: [red, brass, sage],
  },
  9: {
    ground: ['#988250', '#85804d', '#646a4e', '#465649'],
    meadow: ['#3d352b7e', '#c9a9736e'], shore: ['#535849', '#b2a181'],
    water: ['#92b3a6', '#6c9d9b', '#4c8291', '#386a80', '#315970', '#507b88', '#769d9d'],
    sky: ['#c7d2aa78', '#6aa39d63', '#1e385667'], cloth: [indigo, sage, brass],
  },
  10: {
    ground: ['#67704c', '#566b55', '#425e5c', '#304756'],
    meadow: ['#202b4e8e', '#b4a56566'], shore: ['#425750', '#9d8970'],
    water: ['#729f9a', '#4b8990', '#316e87', '#2b5778', '#254765', '#3f657d', '#668b94'],
    sky: ['#c6c4d56b', '#7297ba77', '#141d5067'], cloth: [crimson, brass, indigo],
  },
};

export function marketLook(level: number): MarketLook | undefined {
  return looks[level];
}
