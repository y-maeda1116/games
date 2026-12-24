/**
 * リズムゲームの きょくと ルール（DOM に依存しない）。
 * 音符は きょくの メロディーそのもの。タッチが合うと その音が鳴り、自分で ひいているように聞こえる。
 * きょくは すべて、著作権が切れているか、作者のわからない むかしからの歌。
 */
const RhythmLogic = (() => {
  // 音のなまえと高さ（Hz）。「ソ-」は低いソ
  const PITCHES = new Map([
    ['ソ-', 196], ['ド', 261.63], ['レ', 293.66], ['ミ', 329.63], ['ファ', 349.23], ['ソ', 392], ['ラ', 440],
  ]);

  // 1行が4拍×n。「ミ:2」は2拍ぶん のばす。数字がなければ1拍
  const SONGS = [
    {
      id: 'kirakira', name: 'きらきらぼし', icon: '⭐',
      lines: ['ド ド ソ ソ ラ ラ ソ:2', 'ファ ファ ミ ミ レ レ ド:2', 'ソ ソ ファ ファ ミ ミ レ:2',
        'ソ ソ ファ ファ ミ ミ レ:2', 'ド ド ソ ソ ラ ラ ソ:2', 'ファ ファ ミ ミ レ レ ド:2'],
    },
    {
      id: 'mary', name: 'メリーさんの ひつじ', icon: '🐑',
      lines: ['ミ レ ド レ ミ ミ ミ:2', 'レ レ レ:2 ミ ソ ソ:2', 'ミ レ ド レ ミ ミ ミ ミ', 'レ レ ミ レ ド:4'],
    },
    {
      id: 'chou', name: 'ちょうちょう', icon: '🦋',
      lines: ['ソ ミ ミ:2 ファ レ レ:2', 'ド レ ミ ファ ソ ソ ソ:2', 'ソ ミ ミ ミ ファ レ レ レ', 'ド ミ ソ ソ ミ ミ ミ:2',
        'レ レ レ レ レ ミ ファ:2', 'ミ ミ ミ ミ ミ ファ ソ:2', 'ソ ミ ミ ミ ファ レ レ レ', 'ド ミ ソ ソ ミ ミ ミ:2'],
    },
    {
      id: 'jingle', name: 'ジングルベル', icon: '🔔',
      lines: ['ミ ミ ミ:2 ミ ミ ミ:2', 'ミ ソ ド:1.5 レ:0.5 ミ:4', 'ファ ファ ファ:1.5 ファ:0.5 ファ ミ ミ ミ:0.5 ミ:0.5', 'ミ レ レ ミ レ:2 ソ:2',
        'ミ ミ ミ:2 ミ ミ ミ:2', 'ミ ソ ド:1.5 レ:0.5 ミ:4', 'ファ ファ ファ:1.5 ファ:0.5 ファ ミ ミ ミ:0.5 ミ:0.5', 'ソ ソ ファ レ ド:4'],
    },
    {
      id: 'yorokobi', name: 'よろこびの うた', icon: '🎻',
      lines: ['ミ ミ ファ ソ ソ ファ ミ レ', 'ド ド レ ミ ミ:1.5 レ:0.5 レ:2', 'ミ ミ ファ ソ ソ ファ ミ レ', 'ド ド レ ミ レ:1.5 ド:0.5 ド:2',
        'レ レ ミ ド レ ミ:0.5 ファ:0.5 ミ ド', 'レ ミ:0.5 ファ:0.5 ミ レ ド レ ソ-:2',
        'ミ ミ ファ ソ ソ ファ ミ レ', 'ド ド レ ミ レ:1.5 ド:0.5 ド:2'],
    },
  ];

  // bpm: 1分の拍数 / fall: 音符が落ちてくる秒数 / window: 早い・おそいを ゆるす秒数
  // rest: これより つまった音符は、出さずに じどうで鳴らす（小さい子の おてつだい）
  const LEVELS = new Map([
    ['easy', { lanes: 2, bpm: 80, fall: 2.8, window: 0.4, rest: 0.5 }],
    ['medium', { lanes: 3, bpm: 96, fall: 2.3, window: 0.3, rest: 0.4 }],
    ['hard', { lanes: 4, bpm: 116, fall: 1.8, window: 0.22, rest: 0 }],
  ]);
  const LEAD = 1; // 最初の音符が出るまでの秒数

  function parse(song) {
    return song.lines.flatMap((line) => line.split(' ').map((token) => {
      const [pitch, beats = '1'] = token.split(':');
      return { pitch, beats: Number(beats) };
    }));
  }

  /** 音の高さの順に、左から レーンをわりあてる */
  function laneOf(notes, lanes) {
    const used = [...PITCHES.keys()].filter((p) => notes.some((n) => n.pitch === p));
    return (pitch) => Math.floor((used.indexOf(pitch) * lanes) / used.length);
  }

  /** time は、線にぴったり重なる時刻（秒） */
  function createPlay(song, levelName) {
    const level = LEVELS.get(levelName);
    const parsed = parse(song);
    const lane = laneOf(parsed, level.lanes);
    const beat = 60 / level.bpm;
    let time = LEAD + level.fall;
    let lastShown = -Infinity;
    const notes = parsed.map(({ pitch, beats }) => {
      const auto = time - lastShown < level.rest;
      const note = {
        time, lane: lane(pitch), label: pitch.replace('-', ''), hz: PITCHES.get(pitch),
        seconds: beats * beat, state: auto ? 'auto' : 'wait',
      };
      if (!auto) lastShown = time;
      time += beats * beat;
      return note;
    });
    return { level, notes, beat, now: 0, end: time + 0.6 };
  }

  /** 時間をすすめて、起きたことを返す: { played: じどうで鳴る音符, passed: 通りすぎた音符 } */
  function advance(play, dt) {
    play.now += dt;
    const played = play.notes.filter((n) => n.state === 'auto' && n.time <= play.now);
    const passed = play.notes.filter((n) => n.state === 'wait' && n.time + play.level.window < play.now);
    played.forEach((n) => { n.state = 'done'; });
    passed.forEach((n) => { n.state = 'passed'; });
    return { played, passed };
  }

  /** レーンをタッチした。合っていれば その音符を返す。合っていなくても 何も へらない */
  function hit(play, lane) {
    const note = play.notes.find((n) => n.state === 'wait' && n.lane === lane && Math.abs(n.time - play.now) <= play.level.window);
    if (!note) return null;
    note.state = 'hit';
    return note;
  }

  const isOver = (play) => play.now >= play.end;

  /** ほしは 1〜3。さいごまで きいたら かならず1つ もらえる */
  function result(play) {
    const hits = play.notes.filter((n) => n.state === 'hit').length;
    const total = hits + play.notes.filter((n) => n.state === 'passed').length;
    const rate = total ? hits / total : 0;
    return { hits, total, stars: 1 + Number(rate >= 0.6) + Number(rate >= 0.9) };
  }

  return { SONGS, LEVELS, PITCHES, parse, createPlay, advance, hit, isOver, result };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = RhythmLogic;
else window.RhythmLogic = RhythmLogic;
