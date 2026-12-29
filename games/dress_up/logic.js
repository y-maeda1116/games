/**
 * きせかえの ルール（DOM に依存しない）。
 * ともだちの「おねがい」を読んで、そのとおりに着せると、ほしと あたらしい服が もらえる。
 * 好きに着せて遊んでもよく、おねがいは いつまでも待っている。
 */
const DressLogic = (() => {
  const isNode = typeof module !== 'undefined' && module.exports;
  const { pick } = isNode ? require('../../assets/js/dice') : window.Dice;
  const { ITEMS, COLORS, FRIENDS, SLOTS, itemOf, colorOf } = isNode ? require('./art') : window.DressArt;

  function createState(rng = Math.random) {
    const state = { friend: FRIENDS[0].id, place: 0, stars: 0, gifts: [], outfit: new Map(), wish: [] };
    state.wish = createWish(state, rng);
    return state;
  }

  const isOpen = (state, item) => !item.gift || state.gifts.includes(item.id);

  /** なれてくると、1つ→2つ→3つと ふえる */
  const wishSize = (stars) => 1 + Number(stars >= 3) + Number(stars >= 10);

  /** もう着ているものは たのまない（着せた しゅんかんに 分かるように） */
  function createWish(state, rng) {
    const slots = SLOTS.map((s) => s.id);
    return Array.from({ length: wishSize(state.stars) }, () => {
      const slot = slots.splice(Math.floor(rng() * slots.length), 1)[0];
      const item = pick(ITEMS.filter((i) => i.slot === slot && isOpen(state, i)), rng);
      const worn = state.outfit.get(slot);
      const colors = COLORS.filter((c) => !(worn && worn.item === item.id && worn.color === c.id));
      return { slot, item: item.id, color: pick(colors, rng).id };
    });
  }

  const wishWords = (wish) => wish.map((w) => `${colorOf(w.color).word} ${itemOf(w.item).name}`);

  /** 着せる。まったく同じものなら ぬぐ */
  function wear(state, itemId, colorId) {
    const { slot } = itemOf(itemId);
    const worn = state.outfit.get(slot);
    if (worn && worn.item === itemId && worn.color === colorId) state.outfit.delete(slot);
    else state.outfit.set(slot, { item: itemId, color: colorId });
  }

  const isDone = (state, w) => {
    const worn = state.outfit.get(w.slot);
    return Boolean(worn) && worn.item === w.item && worn.color === w.color;
  };
  const isGranted = (state) => state.wish.every((w) => isDone(state, w));

  /** おねがいが かなった。もらった服（もう全部あれば null）を返し、つぎの おねがいにする */
  function grant(state, rng = Math.random) {
    state.stars += 1;
    const closed = ITEMS.filter((i) => !isOpen(state, i));
    const gift = closed.length ? pick(closed, rng) : null;
    if (gift) state.gifts.push(gift.id);
    state.wish = createWish(state, rng);
    return gift;
  }

  const serialize = (state) => JSON.stringify({ ...state, outfit: [...state.outfit] });

  /** 保存がない・こわれているときは、はじめから */
  function restore(text, rng = Math.random) {
    const fresh = createState(rng);
    try {
      const saved = JSON.parse(text);
      const wearable = ({ item, color }) => Boolean(itemOf(item) && colorOf(color));
      const state = {
        friend: FRIENDS.some((f) => f.id === saved.friend) ? saved.friend : fresh.friend,
        place: Number.isInteger(saved.place) && saved.place >= 0 ? saved.place : 0,
        stars: Number.isInteger(saved.stars) && saved.stars >= 0 ? saved.stars : 0,
        gifts: saved.gifts.filter((id) => itemOf(id)),
        outfit: new Map(saved.outfit.filter(([slot, w]) => wearable(w) && itemOf(w.item).slot === slot)),
        wish: saved.wish.filter(wearable),
      };
      if (!state.wish.length || isGranted(state)) state.wish = createWish(state, rng);
      return state;
    } catch {
      return fresh;
    }
  }

  return { createState, isOpen, wishWords, wear, isDone, isGranted, grant, serialize, restore };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = DressLogic;
else window.DressLogic = DressLogic;
