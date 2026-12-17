ZeNoX V11 - Website (ready to run)
============================================

HOW TO OPEN IT
Easiest: double-click index.html. It opens in your browser.
Or, as before: double-click "Run Website.bat" and the browser opens
at http://localhost:8080 (this way needs Bun, which is already on the
laptop). Close the black window to stop it.

THE LOOK
Dark terminal style: near-black background, sharp square corners,
thin lines, monospace text, moving pixel lights behind the big pixel "ZENOX" title and one
green accent colour. Press T (or the button next to Download) to flip
through colour themes: Tokyo Night, Blurple, Rose, Amber, Paper.

THINGS YOU CAN CHANGE
- Colours: the first lines of css/style.css (the :root block).
- Download button: when the installer is ready, make a "downloads"
  folder here, put the .exe in it, and write its path in the first
  lines of js/main.js (INSTALLER = "downloads/your-file.exe").
- Song: the top-bar play button plays audio/ambient.mp3 — swap
  that file to change the song.
- Text: everything is plain text inside index.html.

WHAT IS IN THIS FOLDER
- index.html        the website page
- css/style.css     the design
- js/main.js        dark/light switch, typing headline, song player, download button
- images/           ZeNoX logo and screenshot
- audio/            ambient.mp3 (played by the top-bar button)
- serve.ts          tiny local server (Bun)
- Run Website.bat   double-click to run on http://localhost:8080

NEW: press / (or the Search button) to jump to any part of the page.
Hover a letter of the big title to light it up.
