/** おうちのひとページの画面。まとめ方は logic.js。子供の記録は読むだけで、書きかえない */
(() => {
  const Report = window.ParentReport;
  const Players = window.Players;
  const History = window.PlayHistory;
  const { minutes, dateText } = Report;
  const $ = (id) => document.getElementById(id);

  let child = Players.current().id;

  function element(tag, className, text = '', children = []) {
    const e = document.createElement(tag);
    e.className = className;
    e.textContent = text;
    e.append(...children);
    return e;
  }

  const readerOf = (id) => (key) => {
    try { return localStorage.getItem(Players.keyFor(id, key)); } catch { return null; }
  };

  /** 2人以上のときだけ、見る子を えらべる */
  function showChildren() {
    const all = Players.all();
    $('children').hidden = all.length < 2;
    $('children').replaceChildren(...all.map((player) => {
      const button = element('button', 'child', `${Players.labelOf(player)}${player.resting ? '（おやすみ中）' : ''}`);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(player.id === child));
      button.addEventListener('click', () => {
        child = player.id;
        show();
        $('children').querySelector('[aria-pressed="true"]').focus();
      });
      return button;
    }));
  }

  function showWeek(history) {
    const week = Report.weekOf(history, window.Adventure.dayOf(new Date()));
    const most = Math.max(...week.map((day) => day.seconds ?? 0), 1);
    const total = week.reduce((sum, day) => sum + (day.seconds ?? 0), 0);
    $('week-total').textContent = history.games.size ? `合計 ${minutes(total)}` : 'まだ時間の記録がありません';
    $('week').replaceChildren(...week.map(({ day, label, seconds }) => {
      const bar = element('span', 'bar');
      bar.style.height = `${((seconds ?? 0) / most) * 100}%`;
      const value = element('span', 'value', seconds === null ? '－' : seconds > 0 && seconds < 60 ? '1分未満' : minutes(seconds));
      return element('li', '', '', [element('span', 'column', '', [value, bar]), element('span', 'day', dateText(day)), element('span', 'day', label)]);
    }));
    $('week-note').textContent = history.since
      ? `時間と問題の記録は ${dateText(history.since)} から始まっています。それより前の分は残っていません（－）。`
      : '時間と問題の記録は、次に遊んだときから残ります。それより前の分は、下の「ゲームごとの記録」に出る進みぐあいだけ分かります。';
  }

  function skillRow({ name, total, right }) {
    const meter = element('span', 'meter', '', [element('i', '')]);
    meter.firstChild.style.width = `${(right / total) * 100}%`;
    meter.setAttribute('aria-hidden', 'true');
    return element('li', 'skill', '', [element('b', '', name), element('span', 'count', `${total}問中 ${right}問を1回で`), meter]);
  }

  function showSkills({ good, steady, hard, few }) {
    const groups = [['🌟 得意', 'good', good], ['🌱 練習中', 'steady', steady], ['🤝 苦戦中（一緒にやると安心）', 'hard', hard]]
      .filter(([, , rows]) => rows.length > 0)
      .flatMap(([title, className, rows]) => [element('h3', '', title), element('ul', `skill-list ${className}`, '', rows.map(skillRow))]);
    if (groups.length === 0) groups.push(element('p', '', `まだ判断できるだけの記録がありません。1つの分野で${Report.MIN}問遊ぶと、ここに出ます。`));
    if (few.length > 0) {
      groups.push(element('h3', '', '⏳ まだ分からないこと'),
        element('p', 'note', `${few.map((row) => `${row.name}（${row.total}問）`).join('、')}。${Report.MIN}問たまると判断します。`));
    }
    $('skills').replaceChildren(...groups);
  }

  /** 見ている子の記録で遊べるように、その子に替えてから開く。おやすみ中の子では開かない */
  function playButton(game) {
    const button = element('button', 'play', `${game.icon} ${game.name}で遊ぶ`);
    button.type = 'button';
    button.addEventListener('click', () => {
      if (child !== Players.current().id && !Players.choose(child)) return;
      window.location.href = `../games/${game.id}/`;
    });
    return button;
  }

  function showPlans(plans) {
    const resting = Players.all().find((player) => player.id === child).resting;
    $('plans-section').hidden = plans.length === 0;
    $('plans').replaceChildren(...plans.map(({ game, title, text }) => element('li', '', '', [
      element('b', '', title), element('p', '', text), resting ? element('p', '', `${game.icon} ${game.name}`) : playButton(game),
    ])));
  }

  function showReviews(reviews) {
    $('reviews-section').hidden = reviews.length === 0;
    $('reviews').replaceChildren(...reviews.map(({ text, done }) => element('li', '', '', [element('span', '', text), element('b', '', done)])));
  }

  function showGames({ played, unplayed }) {
    $('games').replaceChildren(...(played.length ? played.map((game) => element('li', '', '', [
      element('span', 'icon', game.icon),
      element('div', '', '', [
        element('b', '', game.name),
        element('p', 'time', game.last ? `${minutes(game.seconds)}・最後に遊んだ日 ${dateText(game.last)}` : '前に遊んでいます（時間の記録はありません）'),
        ...game.progress.map((text) => element('p', '', text)),
      ]),
    ])) : [element('li', '', 'まだ記録がありません。')]));
    $('unplayed').textContent = unplayed.length ? `まだ記録のないゲーム: ${unplayed.map((game) => game.name).join('、')}` : '';
  }

  function show() {
    if (!Players.all().some((player) => player.id === child)) child = Players.current().id;
    const read = readerOf(child);
    const history = History.restore(read(History.SAVE_KEY));
    const skills = Report.skillsOf(history);
    const games = Report.gamesOf(history, read);
    showChildren();
    showWeek(history);
    showSkills(skills);
    showPlans(Report.plansOf(skills, games.unplayed));
    showReviews(Report.reviewsOf(read));
    showGames(games);
  }

  show();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) show(); });
})();
