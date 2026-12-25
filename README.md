# 🎮 Fun Games for Kids

A modern collection of interactive browser-based games designed specifically for young children (ages 5+). Built with vanilla HTML, CSS, and JavaScript featuring a beautiful, accessible design system.

## ✨ Features

- 🎨 **Modern Design System** - Clean, professional UI with consistent styling
- 📱 **Fully Responsive** - Works perfectly on desktop, tablet, and mobile
- ♿ **Accessible** - Designed with accessibility best practices
- 🚀 **Fast & Lightweight** - No external dependencies, loads instantly
- 🏠 **Easy Navigation** - Home button in every game for seamless experience

## 🌐 Live Demo

**Play now:** [https://game.maeda.coffee/](https://game.maeda.coffee/)

## 🚩 Today's Adventure

The home page picks three games a day, one of each kind. Playing all three opens a treasure chest, and the treasures fill a map. Nothing is ever lost by skipping a day, and progress stays on the device.

## 🎯 Games Collection

### 🧩 **Puzzle & Memory Games**
- **🃏 Matching Game (えあわせ)** - Find pairs: animals, hiragana with katakana, or sums with their answers
- **🧩 Jigsaw Puzzle** - Drag and drop pieces to complete beautiful pictures
- **🔺 Shape Puzzle (かたちパズル)** - Turn and join triangles and squares. The same pieces become a fish, a cat, a house and more
- **⚖️ Measuring Shop (はかりやさん)** - Compare weights on a balance, line up blocks, slide a ruler and read a dial scale to help the customers
- **🗾 Japan Map Puzzle (にほんちずパズル)** - Put the 47 prefectures in place, region by region, and collect what each is famous for
- **🔍 Spot the Difference (まちがいさがし)** - Find what changed between two pictures. The pictures are different every time

### 🎨 **Creative Games**
- **🎨 Drawing Game (おえかき)** - Draw freely, get an idea of what to draw, or trace hiragana
- **👗 Dress-Up Game (きせかえ)** - Read a friend's wish, find the clothes in the right color, and get new ones as presents

### 🎵 **Action & Rhythm Games**
- **🎵 Rhythm Game (リズムで えんそう)** - Tap the falling notes and play well-known old melodies yourself
- **🔨 Whack-a-Mole (もぐらたたき)** - Tap the moles, find the hiragana that was called, or tap the answer to a sum
- **🕳️ Hungry Hole** - Move the hole, swallow the town and outgrow the computer players
- **🐍 Hungry Snake** - Eat fruit, grow long and don't bump into the other snakes
- **🎬 Story Maker (おはなしづくり)** - Build a sentence and watch it happen. Swapping particles (が, は, を, に) changes who does what to whom
- **🚂 Word Train (ことばつなぎ)** - Play shiritori with pictures. Every word you link adds a car to your train
- **🐾 Animal Explorer (いきものたんけん)** - Follow footprints, listen for calls, spot camouflage and light up the night to find 20 animals, then learn about them
- **🥚 Learning Quiz (まいにち たまごクイズ)** - Hiragana, katakana, kanji, arithmetic and clocks in Japanese. Find one egg a day; it hatches tomorrow
- **🏪 My Little Shop (おみせやさん)** - Read the order, count coins and give change in Japanese. The shop grows as you sell
- **🌦️ Weather Trip (おてんきしらべ)** - Turn a forecast into a graph, read it to pack the right number of things, then see the trip happen. Also keeps a graph of the real weather outside

### 🎲 **Strategy Games**
- **🤖 Robot Commands (めいれいロボット)** - Line up cards to bring the robot home. Teaches sequencing, fixing mistakes and loops
- **⚫ Othello (オセロ)** - The squares where you can play light up
- **♟️ Shogi (しょうぎ)** - Tap a piece to see its reading and how it moves

## 🚀 Quick Start

### For Players
1. Visit the [live demo](https://game.maeda.coffee/)
2. Click on any game card to start playing
3. Use the 🏠 Home button to return to the main menu

### For Developers
```bash
# Clone the repository
git clone https://github.com/y-maeda1116/games.git

# Open in browser
cd games
open index.html
```

## 📁 Project Structure

```
games/
├── index.html                    # Main landing page
├── assets/                       # Shared resources
│   ├── css/
│   │   └── common.css           # Modern design system
│   └── images/                  # Game assets
└── games/                       # Individual games
    ├── drawing/                 # Each game has:
    │   ├── index.html          # - Game page
    │   ├── style.css           # - Custom styles
    │   └── script.js           # - Game logic
    ├── puzzle/
    ├── matching/
    └── ... (one folder per game)
```

## 🛠️ Technology Stack

- **Frontend**: Vanilla HTML5, CSS3, JavaScript (ES6+)
- **Styling**: CSS Custom Properties, Flexbox, Grid
- **Fonts**: Inter (Google Fonts)
- **Icons**: Unicode Emojis
- **Hosting**: GitHub Pages (deployed by `.github/workflows/deploy.yml`, which builds `_site/` with `npm run site:build` on every push to `main`)

## 🎨 Design System

- **Colors**: Modern palette with CSS custom properties
- **Typography**: Inter font family for readability
- **Spacing**: Consistent spacing scale (0.25rem - 3rem)
- **Components**: Reusable button, card, and input styles
- **Responsive**: Mobile-first approach with breakpoints

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

### Development Guidelines
- Follow the existing code style
- Use the common CSS design system
- Ensure mobile responsiveness
- Test across different browsers
- Add appropriate comments

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

## 🙏 Acknowledgments

- Designed with ❤️ for children's learning and entertainment
- Built using modern web standards and best practices
- Inspired by classic games adapted for digital play

---

**Made with ❤️ for amazing kids!** 🌟
