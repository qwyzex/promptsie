# Promptsie

Promptsie is a simple, browser-based teleprompter. Write or paste a script, set a comfortable pace, then switch to a clear reading view with a fixed focus line.

## Features

- Separate **Script** and **Prompter** views
- Automatic script saving in your browser
- Adjustable pace in lines per minute and adjustable text size
- Mirrored text for glass teleprompters
- Fullscreen reading mode with a fixed reading line
- Spacebar playback, pause, and reset controls
- Light and dark themes, with your theme choice saved on this device

Scripts and theme preferences are stored locally in the browser. Promptsie does not send them to a server.

## Run locally

Install the dependencies and start the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To create and run a production build:

```bash
npm run build
npm run start
```

## Use Promptsie

1. Enter or paste your script in the **Script** view. It saves as you type.
2. Adjust the reading pace and text size. Turn on **Mirror text** if your setup uses a teleprompter mirror.
3. Select **Prompter** or **Open Prompter** to switch to the reading view.
4. Press **Start reading** or the spacebar to play or pause. Use the reset button to return to the beginning, or fullscreen for a distraction-free view.
5. Use the theme control in the header to switch between light and dark mode. Promptsie follows your system theme until you choose one.

## Built with

Promptsie uses Next.js, React, TypeScript, and Sass.
