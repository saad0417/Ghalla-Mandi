// How many kilos one unit weighs, the same as in the backend. A piece has no weight, so it is only counted in pieces.
export const kilos = { MAUND: 40, KG: 1, BAG_40KG: 40, BAG_50KG: 50, BAG_100KG: 100, QUINTAL: 100, TON: 1000, PIECE: undefined };

// The units a grain can be bought or sold in
export const unitsFor = (unit) => (unit === "PIECE" ? ["PIECE"] : Object.keys(kilos).filter((key) => kilos[key]));

// 4,000 for a maund is 100 for a kilo
export const convertRate = (rate, from, to) => Math.round(rate * kilos[to] / kilos[from] * 10000) / 10000;
