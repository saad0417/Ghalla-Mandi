// How many kilos one unit weighs. A piece has no weight, so it is only counted in pieces.
export const kilosIn = {
    MAUND: 40, KG: 1, BAG_40KG: 40, BAG_50KG: 50,
    BAG_100KG: 100, QUINTAL: 100, TON: 1000, PIECE: null
};

export const canConvert = (from, to) => from === to || Boolean(kilosIn[from] && kilosIn[to]);

export const convertQuantity = (quantity, from, to) => from === to ? quantity : quantity * kilosIn[from] / kilosIn[to];
