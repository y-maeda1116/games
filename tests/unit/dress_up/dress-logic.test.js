/**
 * @jest-environment node
 */
'use strict';

const Logic = require('../../../games/dress_up/logic');
const Art = require('../../../games/dress_up/art');
const { seededRng } = require('../helpers/seeded-rng');

const giftCount = Art.ITEMS.filter((i) => i.gift).length;
const fulfil = (state) => state.wish.forEach((w) => {
  if (!Logic.isDone(state, w)) Logic.wear(state, w.item, w.color);
});

describe('おねがい', () => {
  test('60回つづけて、いつも 持っている服だけで かなえられ、服はすべて もらえる', () => {
    for (let seed = 0; seed < 30; seed++) {
      const rng = seededRng(seed);
      const state = Logic.createState(rng);
      const got = [];
      for (let i = 0; i < 60; i++) {
        expect(Logic.isGranted(state)).toBe(false);
        expect(new Set(state.wish.map((w) => w.slot)).size).toBe(state.wish.length);
        state.wish.forEach((w) => {
          expect(Art.itemOf(w.item).slot).toBe(w.slot);
          expect(Logic.isOpen(state, Art.itemOf(w.item))).toBe(true);
          expect(Logic.isDone(state, w)).toBe(false);
        });
        fulfil(state);
        expect(Logic.isGranted(state)).toBe(true);
        const gift = Logic.grant(state, rng);
        if (gift) got.push(gift.id);
      }
      expect(state.stars).toBe(60);
      expect(new Set(got).size).toBe(giftCount);
      expect(got).toHaveLength(giftCount);
      expect(state.wish).toHaveLength(3);
    }
  });

  test('ことばは ひらがなと カタカナだけ', () => {
    [...Art.ITEMS.map((i) => i.name), ...Art.COLORS.map((c) => c.word), ...Art.FRIENDS.map((f) => f.name)]
      .forEach((word) => expect(word).toMatch(/^[ぁ-んァ-ヶー ]+$/));
  });
});

describe('着せる・保存する', () => {
  test('同じ服で同じ色なら ぬぎ、色がちがえば 着がえる', () => {
    const state = Logic.createState(seededRng(1));
    Logic.wear(state, 'cap', 'red');
    Logic.wear(state, 'cap', 'blue');
    expect(state.outfit.get('hat')).toEqual({ item: 'cap', color: 'blue' });
    Logic.wear(state, 'cap', 'blue');
    expect(state.outfit.has('hat')).toBe(false);
  });

  test('保存して読みこむと 同じになる', () => {
    const state = Logic.createState(seededRng(2));
    fulfil(state);
    Logic.grant(state, seededRng(3));
    expect(Logic.restore(Logic.serialize(state))).toEqual(state);
  });

  test.each([null, '', '{', '{}', '[]', '{"gifts":[],"outfit":[["hat",{"item":"x","color":"red"}]],"wish":[{"item":"cap","color":"y"}]}'])(
    'こわれた保存（%s）でも はじめられる', (text) => {
      const state = Logic.restore(text, seededRng(4));
      expect(state.wish).toHaveLength(1);
      expect(state.outfit.size).toBe(0);
    });

  test('どの ともだちにも、すべての服を かける', () => {
    Art.FRIENDS.forEach((f) => Art.ITEMS.forEach((item) => {
      const svg = Art.drawFriend(f.id, new Map([[item.slot, { item: item.id, color: 'red' }]]));
      expect(svg).not.toMatch(/undefined|NaN/);
      expect(svg.length).toBeGreaterThan(Art.drawFriend(f.id, new Map()).length);
    }));
  });
});
