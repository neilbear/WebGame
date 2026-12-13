// 牌庫：master 是本局擁有的全部卡；每波開始時洗成抽牌堆並抽滿手牌。
let uidCounter = 0;

export function makeCard(id, plus = false) {
  uidCounter += 1;
  return { uid: `c${uidCounter}`, id, plus };
}

export function shuffle(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function startWavePile(master, rng, handSize) {
  const pile = { draw: shuffle(master, rng), discard: [], hand: [] };
  fillHand(pile, rng, handSize);
  return pile;
}

export function drawOne(pile, rng) {
  if (!pile.draw.length) {
    if (!pile.discard.length) return null;
    pile.draw = shuffle(pile.discard, rng);
    pile.discard = [];
  }
  const card = pile.draw.shift();
  pile.hand.push(card);
  return card;
}

export function fillHand(pile, rng, handSize) {
  while (pile.hand.length < handSize) {
    if (!drawOne(pile, rng)) break;
  }
}

export function playFromHand(pile, uid) {
  const index = pile.hand.findIndex((card) => card.uid === uid);
  if (index < 0) return null;
  const [card] = pile.hand.splice(index, 1);
  pile.discard.push(card);
  return card;
}

export function peekNext(pile) {
  return pile.draw[0] ?? pile.discard[0] ?? null;
}
