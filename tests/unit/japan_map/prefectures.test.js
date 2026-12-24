/**
 * @jest-environment node
 */
'use strict';

const { LIST, REGIONS } = require('../../../games/japan_map/prefectures');
const { PICTURES } = require('../../../games/japan_map/art');

// ゲームのデータとは別に、住所データ（Geolonia 住所データの都道府県名と読み）から写した一覧
const OFFICIAL = `北海道 ホッカイドウ/青森県 アオモリケン/岩手県 イワテケン/宮城県 ミヤギケン/秋田県 アキタケン/山形県 ヤマガタケン/福島県 フクシマケン
茨城県 イバラキケン/栃木県 トチギケン/群馬県 グンマケン/埼玉県 サイタマケン/千葉県 チバケン/東京都 トウキョウト/神奈川県 カナガワケン
新潟県 ニイガタケン/富山県 トヤマケン/石川県 イシカワケン/福井県 フクイケン/山梨県 ヤマナシケン/長野県 ナガノケン/岐阜県 ギフケン/静岡県 シズオカケン/愛知県 アイチケン
三重県 ミエケン/滋賀県 シガケン/京都府 キョウトフ/大阪府 オオサカフ/兵庫県 ヒョウゴケン/奈良県 ナラケン/和歌山県 ワカヤマケン
鳥取県 トットリケン/島根県 シマネケン/岡山県 オカヤマケン/広島県 ヒロシマケン/山口県 ヤマグチケン
徳島県 トクシマケン/香川県 カガワケン/愛媛県 エヒメケン/高知県 コウチケン
福岡県 フクオカケン/佐賀県 サガケン/長崎県 ナガサキケン/熊本県 クマモトケン/大分県 オオイタケン/宮崎県 ミヤザキケン/鹿児島県 カゴシマケン/沖縄県 オキナワケン`
  .split(/[/\n]/).map((entry) => entry.split(' '));

const toHiragana = (text) => text.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));

describe('都道府県のデータ', () => {
  test('47この なまえと読みが、住所データと同じ順でそろっている', () => {
    expect(OFFICIAL).toHaveLength(47);
    expect(LIST.map((p) => [p.kanji, p.name])).toEqual(OFFICIAL.map(([kanji, kana]) => [kanji, toHiragana(kana)]));
    expect(LIST.map((p) => p.code)).toEqual(OFFICIAL.map((_, i) => i + 1));
  });

  test('どの県も、ちょうど1つの ちほうに入る', () => {
    expect(REGIONS.flatMap((r) => r.codes).sort((a, b) => a - b)).toEqual(LIST.map((p) => p.code));
    expect(Object.fromEntries(REGIONS.map((r) => [r.id, r.codes.length])))
      .toEqual({ shikoku: 4, chugoku: 5, kinki: 7, kanto: 7, tohoku: 7, kyushu: 8, chubu: 9 });
  });

  test('ゆうめいな ものは ぜんぶちがい、絵も47まいある（クイズの答えが1つに決まる）', () => {
    expect(new Set(LIST.map((p) => p.famous)).size).toBe(47);
    expect(new Set(PICTURES).size).toBe(47);
    PICTURES.forEach((svg) => expect(svg).not.toMatch(/undefined|NaN|https?:|<text/));
  });

  test('ことばは ひらがなと カタカナだけ', () => {
    [...LIST.flatMap((p) => [p.name, p.famous]), ...REGIONS.map((r) => r.name)]
      .forEach((word) => expect(word).toMatch(/^[ぁ-んァ-ヶー・ ]+$/));
  });
});
