/** だれが あそぶ？: いままでの記録が消えず、子供ごとに分かれること */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../../..');
/** ページを開き直したときと同じように、読み込み直す */
const open = () => {
  jest.resetModules();
  return require('../../../assets/js/players.js');
};
const dump = () => Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)]));
const OLD = { shopSave: '{"v":1,"coins":3}', playedGames: '["games/shop/"]', snakeBest: '42', arenaSound: 'off', gameLanguage: 'ja' };

beforeEach(() => {
  localStorage.clear();
  Object.entries(OLD).forEach(([key, value]) => localStorage.setItem(key, value));
});
afterEach(() => jest.restoreAllMocks());

const RABBIT = { animal: 'rabbit', name: 'みみ' };
const DOG = { animal: 'dog', name: '' };

test('1人だけのときは、いままでの記録をそのまま使い、何も書き足さない', () => {
  const Players = open();
  expect(Players.getItem('shopSave')).toBe(OLD.shopSave);
  expect(Players.needsChoice()).toBe(false);
  expect(Players.active()).toHaveLength(1);
  window.dispatchEvent(new Event('pagehide'));
  expect(dump()).toEqual(OLD);
});

test('2人めを足しても、いままでの記録は1文字も変わらず、さいしょの子が使う', () => {
  const Players = open();
  expect(Players.add(DOG, RABBIT)).toBe(true);
  const { players, ...rest } = dump();
  expect(rest).toEqual(OLD);
  expect(JSON.parse(players).list.map((p) => p.id)).toEqual(['p1', 'p2']);
  expect(Players.current()).toMatchObject({ id: 'p1', ...RABBIT });

  Players.choose('p2');
  expect(Players.nameOf(Players.current())).toBe('いぬ');
  expect(Players.getItem('shopSave')).toBeNull();
  Players.setItem('shopSave', 'dog');
  expect(open().getItem('shopSave')).toBe('dog'); // ほかのページでも同じ子
  expect(dump()).toMatchObject(OLD);

  Players.choose('p1');
  expect(open().getItem('shopSave')).toBe(OLD.shopSave);
});

test('保存できないときは足さず、いままでの記録で遊べる', () => {
  const Players = open();
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
  expect(Players.add(DOG, RABBIT)).toBe(false);
  expect(Players.active()).toHaveLength(1);
  expect(Players.getItem('shopSave')).toBe(OLD.shopSave);
});

test('端末の保存がまったく使えなくても、読み込める', () => {
  jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied'); });
  const Players = open();
  expect(Players.active()).toHaveLength(1);
  expect(Players.choose('p1')).toBe(true);
});

test.each(['', '{"v":1,"list":', 'null', '[]', '{"list":7}', '{"current":"p9","list":[null,{"id":"x"},{"id":"p1","animal":"dragon","name":5}]}'])(
  '一覧が こわれても（%s）、どの子の記録も見つけられ、つぎの子と まざらない', (broken) => {
    let Players = open();
    Players.add(DOG, RABBIT);
    Players.choose('p2');
    Players.setItem('shopSave', 'dog');
    localStorage.setItem('players', broken);
    Players = open();
    expect(Players.active().map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(Players.getItem('shopSave')).toBe(OLD.shopSave);
    Players.add({ animal: 'cat', name: '' });
    expect(Players.choose('p3')).toBe(true);
    expect(Players.getItem('shopSave')).toBeNull();
    Players.choose('p2');
    expect(Players.getItem('shopSave')).toBe('dog');
  },
);

test('おやすみにしても記録は消えず、もどすと つづきから遊べる。さいごの1人は おやすみにできない', () => {
  const Players = open();
  Players.add(DOG, RABBIT);
  const before = dump();
  expect(Players.rest('p1', true)).toBe(true);
  expect(Players.current().id).toBe('p2');
  expect(Players.choose('p1')).toBe(false);
  expect(Players.rest('p2', true)).toBe(false);
  expect(Players.rest('p1', false)).toBe(true);
  Players.choose('p1');
  expect(Players.getItem('shopSave')).toBe(OLD.shopSave);
  expect(dump()).toMatchObject({ ...before, players: expect.any(String) });
});

test('えらべるのは6人まで。あだ名は8文字まで', () => {
  const Players = open();
  Players.add({ animal: 'dog', name: '  あいうえおかきくけこ ' }, RABBIT);
  expect(Players.active()[1].name).toBe('あいうえおかきく');
  for (let i = 0; i < 4; i++) expect(Players.add(DOG)).toBe(true);
  expect(Players.add(DOG)).toBe(false);
  expect(Players.active()).toHaveLength(6);
});

test('だれが遊ぶかは、2人以上で、30分より長く あいたときだけ きく', () => {
  let now = 1e12;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  const Players = open();
  Players.add(DOG, RABBIT);
  expect(Players.needsChoice()).toBe(true);
  Players.choose('p2');
  expect(Players.needsChoice()).toBe(false);
  now += 29 * 60 * 1000;
  expect(open().needsChoice()).toBe(false);
  now += 2 * 60 * 1000;
  expect(open().needsChoice()).toBe(true);
});

test('ほかのタブで子供が替わっても、開いているページの記録は前の子のまま', () => {
  const game = open();
  game.add(DOG, RABBIT);
  const other = open();
  other.choose('p2');
  game.setItem('snakeBest', '50');
  expect(localStorage.getItem('snakeBest')).toBe('50');
  expect(other.getItem('snakeBest')).toBeNull();
});

test('load と save は、保存できない設定でも 止まらない', () => {
  const Players = open();
  Players.save('snakeBest', '70');
  expect(Players.load('snakeBest')).toBe('70');
  expect(Players.load('まだない')).toBeNull();
  jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
  expect(Players.load('snakeBest')).toBeNull();
  expect(() => Players.save('snakeBest', '80')).not.toThrow();
});

describe('どのゲームも', () => {
  const games = fs.readdirSync(path.join(ROOT, 'games'));
  test.each(games)('%s は players.js を先に読み込み、localStorage を直接使わない', (game) => {
    const html = fs.readFileSync(path.join(ROOT, 'games', game, 'index.html'), 'utf8');
    const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => path.basename(m[1])).filter((name) => name !== 'i18n.js');
    expect(scripts[0]).toBe('players.js');
    for (const file of fs.readdirSync(path.join(ROOT, 'games', game)).filter((name) => name.endsWith('.js'))) {
      expect(fs.readFileSync(path.join(ROOT, 'games', game, file), 'utf8')).not.toMatch(/localStorage/);
    }
  });
});

test('日本語と英語に同じ文があり、日本語に漢字を使わない', () => {
  const [ja, en] = ['ja', 'en'].map((lang) => JSON.parse(fs.readFileSync(path.join(ROOT, `assets/lang/${lang}.json`), 'utf8')).players);
  expect(Object.keys(ja)).toEqual(Object.keys(en));
  expect(JSON.stringify(ja)).not.toMatch(/[一-龠]/);
});
