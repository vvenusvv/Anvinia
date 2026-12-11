# Anvinia reels

Ready-to-post videos (1080×1920, 30 fps, silent audio track; add trending audio inside each app).

| Folder | Captions | For |
|---|---|---|
| `instagram-threads_EN-TradChinese/` | English on top, Traditional Chinese below | Instagram Reels, Threads |
| `xiaohongshu_SimpChinese-EN/` | Simplified Chinese on top, English below | Xiaohongshu |

Each folder has `00-master-full-reel` (41 s), four short clips (spending, habits, health, knowledge; 10–15 s) and two cover images: `cover-9x16.png` (full) and `cover-3x4-grid.png` (centre crop for the profile grid).

Look: the newspaper (paper, ink rules, red accent) around a phone showing the app's real light-mode screens from the seeded demo data. The Apple Pay tap and the share sheet are drawn, the rest are screenshots of the running app.

## Captions (confirmed)

| # | English | 繁體中文 | 简体中文 |
|---|---|---|---|
| Intro | My Digital Personal Assistant | 我的電子個人秘書 | 我的电子个人秘书 |
| 1 | One message is all I check in the morning. | 早上起來，只看一則訊息就夠了 | 早上起来，只看一条信息就够了 |
| 2 | Today's weather, to-dos, and habits are all right here. | 今天的天氣、待辦事項和習慣，都在這裡 | 今天的天气、待办事项和习惯，都在这里 |
| 3 | No more flipping between pages. This one page has everything. | 不用來回切換頁面，這一頁就有所有資料 | 不用来回切换页面，这一页就有所有资料 |
| 4 | One tap, one pick, and my spending is logged. | 一拍、一選，我的消費就記錄好了 | 一拍、一选，我的消费就记录好了 |
| 5 | Check in and see how many days in a row I've kept my habits. | 打卡，看看習慣連續了多少天 | 打卡，看看习惯连续了多少天 |
| 6 | Health data syncs every night, so trends are clear at a glance. | 每晚自動同步健康數據，趨勢一眼看懂 | 每晚自动同步健康数据，趋势一眼看懂 |
| 7 | Turn any link into notes and flashcards, effortlessly. | 輕輕鬆鬆，把連結變成筆記和 Flashcards | 轻轻松松，把链接变成笔记和 Flashcards |
| 8 | Automatically saved to Obsidian. | 自動幫我存進 Obsidian | 自动帮我存进 Obsidian |
| 9 | A web app that needs almost no effort from me: Anvinia. | 幾乎不用我操作的網頁應用：Anvinia | 几乎不用我操作的网页应用：Anvinia |

Clips reuse these captions: spending = #4, habits = #5, health = #6, knowledge = #7 and #8; each has a short intro (title) and the end card (#9).

## Re-making a video

Needs Node, Playwright (Chromium), ffmpeg and the two Chinese fonts: `npm install @fontsource/noto-sans-tc @fontsource/noto-sans-sc` in `src/`.

1. Run the app with demo data (`npm run db:seed`, `npm run dev -- -p 3100`), then `node capture.cjs` (real screens into `assets/`; it ticks "Run 5k" for the before/after) and `node meta2.cjs`.
2. `node check.cjs` confirms every caption fits in both languages and every screenshot is 716 px wide inside the phone.
3. `node cap.cjs <tc|sc> <master|spend|habit|health|know> 30` writes frames to `frames/`, then `ffmpeg -framerate 30 -i frames/<name>/%04d.jpg -c:v libx264 -crf 18 -pix_fmt yuv420p out.mp4`.
4. Edit text in `reel.js` (`EN`, `TC`, `SC`) and timings in `D` and `CLIPS`.

`gen.ts`, `build-mock.cjs` and `shoot-obs.cjs` build the Discord and Obsidian mockups from the app's real briefing renderers.
