/** @jest-environment node */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const load = (lang) => JSON.parse(fs.readFileSync(path.resolve(__dirname, `../../../assets/lang/${lang}.json`), 'utf8'));
const keysOf = (value, prefix = '') => (typeof value === 'string' ? [prefix] : Object.entries(value).flatMap(([key, child]) => keysOf(child, `${prefix}.${key}`)));

// 予備の言語（英語）は待たずに画面を出すので、どちらの言葉にも同じ文がいる
test('日本語と英語に、同じ文が そろっている', () => {
  expect(keysOf(load('ja')).sort()).toEqual(keysOf(load('en')).sort());
});
