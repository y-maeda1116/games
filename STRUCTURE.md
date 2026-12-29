# ファイル構成

## フォルダ構造

```
games/
├── index.html                    # トップページ
├── README.md                     # プロジェクト説明
├── AGENTS.md                     # エージェント情報
├── CNAME                         # GitHub Pages設定
├── STRUCTURE.md                  # このファイル
├── assets/                       # 共通リソース
│   ├── css/
│   │   ├── common.css           # 共通スタイル（ホームボタンなど）
│   │   ├── kids.css             # ひらがなのゲームの共通スタイル（kids.js と組）
│   │   └── arena.css            # hole と snake の共通スタイル
│   ├── js/
│   │   ├── kids.js              # 画面の部品・読み上げ・お祝い（ゲームの script.js から使う）
│   │   ├── dice.js              # くじ引き（えらぶ・まぜる。ゲームの logic.js から使う。DOM に依存しない）
│   │   ├── arena.js             # 音と、上から見下ろすゲーム（hole・snake）の部品
│   │   ├── i18n.js              # 日本語と英語の切りかえ（文は assets/lang/）
│   │   ├── adventure.js         # きょうの ぼうけん（3つの えらび方・たから・保存。DOM に依存しない）
│   │   ├── play-log.js          # ゲームで「あそんだ」を見つけて、スタンプと ぼうけんに しるしをつける
│   │   ├── play-history.js      # 遊んだ時間と、問題が1回でできたかの記録（書くのは play-log.js）
│   │   ├── players.js           # 子供ごとの記録。ゲームの保存は ここを通す
│   │   ├── player-picker.js     # トップページの「だれが あそぶ？」（見た目は css/players.css）
│   │   └── home.js              # トップページの画面（見た目は css/adventure.css）
│   └── images/                  # 画像ファイル
│       └── puzzle_game/         # パズルゲーム画像
├── parents/                      # おうちのひとページ（logic.js がまとめ方、script.js が画面。記録は読むだけ）
└── games/                       # ゲームフォルダ
    ├── drawing/                 # お絵描きゲーム
    │   ├── index.html
    │   ├── style.css
    │   └── script.js
    ├── puzzle/                  # パズルゲーム
    │   ├── index.html
    │   ├── style.css
    │   └── script.js
    ├── matching/                # マッチングゲーム
    │   ├── index.html
    │   ├── style.css
    │   └── script.js
    ├── dress_up/                # 着せ替えゲーム
    │   ├── index.html
    │   ├── style.css
    │   └── script.js
    ├── othello/                 # オセロゲーム
    │   ├── index.html
    │   ├── style.css
    │   └── script.js
    ├── shogi/                   # 将棋ゲーム
    │   ├── index.html
    │   ├── style.css
    │   ├── logic.js             # 駒の動き・反則・コンピューターの手の選び方（DOM に依存しない）
    │   └── script.js
    ├── spot_the_difference/     # 間違い探しゲーム
    │   ├── index.html
    │   ├── style.css
    │   └── script.js
    ├── rhythm/                  # リズムゲーム
    │   ├── index.html
    │   ├── style.css
    │   └── script.js
    ├── whack_a_mole/           # モグラ叩きゲーム
    │   ├── index.html
    │   ├── style.css
    │   └── script.js
    ├── hole/                    # もぐもぐホール（assets の arena.js / arena.css を使う）
    │   ├── index.html
    │   ├── style.css
    │   ├── logic.js             # ルール（DOM に依存しない）
    │   └── script.js            # 描画と画面
    ├── snake/                   # もぐもぐスネーク（構成は hole と同じ）
    ├── robot/                   # めいれいロボット（stages.js が面、logic.js がルールと解き方、art.js が絵）
    ├── story/                   # おはなしづくり（words.js がことば、logic.js が文のきまり、scenes.js が動き、art.js が絵）
    ├── word_train/              # ことばつなぎ（しりとり）
    │   ├── index.html
    │   ├── style.css
    │   ├── words.js             # ことばと絵。ことばを足すときの きまりも ここ
    │   ├── logic.js             # しりとりの きまり・出題・保存（DOM に依存しない）
    │   └── script.js            # 画面
    ├── shop/                    # おみせやさん（お客さんの絵は dress_up/art.js を使う）
    │   ├── index.html
    │   ├── style.css
    │   ├── logic.js             # 注文・お金・お店の成長（DOM に依存しない）
    │   ├── art.js               # お金とお店の絵
    │   └── script.js            # 画面
    ├── weather/                 # おてんきしらべ（logic.js が よほうと もんだい、art.js が おてんきと けしきの絵。ともだちは dress_up/art.js）
    ├── animal_explorer/         # いきものたんけん
    │   ├── index.html
    │   ├── style.css
    │   ├── animals.js           # いきものと クイズ。足すときは 資料で たしかめる
    │   ├── logic.js             # かくれ場所・こえの大きさ・出題・保存（DOM に依存しない）
    │   ├── art.js               # いきもの・あしあと・けしきの絵
    │   └── script.js            # 画面
    ├── shape_puzzle/            # かたちパズル（pictures.js が えのデータ、logic.js が形の判定と解き方）
    ├── measure/                 # はかりやさん（logic.js が問題と てんびんの きまり、art.js が目もりの絵、cards.js が ずかんと その資料）
    ├── japan_map/               # にほんちずパズル
    │   ├── index.html
    │   ├── style.css
    │   ├── shapes.js            # 都道府県の形（Natural Earth から作成）
    │   ├── prefectures.js       # なまえ・ちほう・ゆうめいな もの
    │   ├── art.js               # ゆうめいな ものの絵
    │   ├── logic.js             # はめる判定とクイズ（DOM に依存しない）
    │   └── script.js            # 画面
    └── learning_quiz/          # まいにち たまごクイズ
        ├── index.html
        ├── style.css
        ├── questions.js         # 問題づくり（DOM に依存しない）
        ├── logic.js             # 進みぐあい・保存（DOM に依存しない）
        ├── friends.js           # ともだち・たまご・問題の絵（SVG / HTML の文字列）
        └── script.js            # 画面
```

## 共通の部品

同じ処理をゲームごとに書かず、次のものを使う。

| したいこと | 使うもの |
| --- | --- |
| 記録を読む・残す（失敗しても止まらない） | `Players.load(key)` / `Players.save(key, text)` |
| 1つ選ぶ・いくつか選ぶ・まぜる | `Dice.pick` / `Dice.sample` / `Dice.shuffle` |
| 要素やボタンを作る | `Kids.make` / `Kids.makeText` / `Kids.makeButton` |
| 画面を切りかえる（`data-screen`） | `Kids.showScreen` |
| アニメーションをはじめからやり直す | `Kids.replay` |
| 声で読む | `Kids.setupSpeakButton`（ボタン）/ `Kids.speakUnlessMuted`（自動） |
| できたときのお祝い | `Kids.celebrate` |
| お店に来るお客さんの服 | `DressArt.randomOutfit` |

`learning_quiz/questions.js` だけは `Dice` を使わない。種からその日の問題を決めているので、まぜ方を変えると問題も変わる。

おうちのひとページ（`parents/index.html`）は、いくつかのゲームの `logic.js` を読み込む。それらが使う共通ファイルを増やしたら、`parents/index.html` にも足す。
