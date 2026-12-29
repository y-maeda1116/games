let spoken;
let voices;
let voicesChanged;

function load() {
  document.body.innerHTML = '<button id="soundButton" aria-pressed="true"></button><button id="speak"></button>';
  jest.isolateModules(() => require('../../../assets/js/kids'));
  return window.Kids;
}

beforeEach(() => {
  spoken = [];
  voices = [{ lang: 'en-US' }, { lang: 'ja_JP' }];
  window.speechSynthesis = {
    getVoices: () => voices,
    addEventListener: (type, callback) => { voicesChanged = callback; },
    cancel: jest.fn(),
    speak: (words) => spoken.push(words.text),
  };
  window.SpeechSynthesisUtterance = function Utterance(text) { this.text = text; };
});
afterEach(() => {
  delete window.speechSynthesis;
  delete window.SpeechSynthesisUtterance;
});

test('makeText は 記号を そのまま文字として出す', () => {
  const element = load().makeText('span', 'word', '<b>');
  expect(element.outerHTML).toBe('<span class="word">&lt;b&gt;</span>');
});

test('makeButton は 名前と、押したときの うごきを付ける', () => {
  const onTap = jest.fn();
  const button = load().makeButton('coin', '<i></i>', '10えん', onTap);
  button.click();
  expect(button.getAttribute('aria-label')).toBe('10えん');
  expect(onTap).toHaveBeenCalledTimes(1);
  expect(load().makeButton('coin', 'とる').hasAttribute('aria-label')).toBe(false);
});

test('音を消しているときは、自動では読まない。ボタンを押したら読む', () => {
  const Kids = load();
  Kids.setupSpeakButton(document.getElementById('speak'), () => 'もういちど');
  Kids.speakUnlessMuted('あり');
  document.getElementById('soundButton').setAttribute('aria-pressed', 'false');
  Kids.speakUnlessMuted('りす');
  expect(spoken).toEqual(['あり']);
  document.getElementById('speak').click();
  expect(spoken).toEqual(['あり', 'もういちど']);
});

test('日本語の声がない間は、読み上げボタンを出さない', () => {
  voices = [];
  const Kids = load();
  const button = document.getElementById('speak');
  Kids.setupSpeakButton(button, () => 'あ');
  expect(button.hidden).toBe(true);
  voices = [{ lang: 'ja-JP' }];
  voicesChanged();
  expect(button.hidden).toBe(false);
});

test('読み上げのない端末でも 動く', () => {
  delete window.speechSynthesis;
  const Kids = load();
  Kids.setupSpeakButton(document.getElementById('speak'), () => 'あ');
  Kids.speakUnlessMuted('あ');
  expect(document.getElementById('speak').hidden).toBe(true);
});
