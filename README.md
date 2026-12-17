# Zephyrus Writer

Zephyrus Writer is a self-contained static website with a dark terminal-inspired interface. It runs directly in a browser and does not require a build step.

## Run locally

Open `index.html` in a browser, or use the included local server:

```text
bun serve.ts
```

Then visit `http://localhost:8080`. Windows users can also double-click `Run Website.bat` when Bun is installed.

## Deploy with GitHub Pages

This repository includes a GitHub Actions workflow in `.github/workflows/deploy-pages.yml`.

1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, select **GitHub Actions**.
4. Push to `main` again, or run the **Deploy to GitHub Pages** workflow from the Actions tab.

The workflow publishes the repository root as a static site. No dependencies or secrets are required.

## Customize

- Edit `index.html` for page content.
- Edit `css/style.css` for colors and layout.
- Edit `js/main.js` for interactions.
- Replace `audio/ambient.mp3` to change the ambient track.
- Replace files in `images/` to update the visuals.

## License

Add the license that applies to your content before publishing this repository.

