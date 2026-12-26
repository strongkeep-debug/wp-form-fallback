# A fallback for a WordPress form

A contact page can lose its main action when a third-party form fails to load. [This paragraph](example.html) gives customers a separate link to the hosted form and a telephone link. It stays visible alongside the embed. Both destinations in the example are placeholders.

## How the checks work

The WordPress test creates two drafts in a disposable Playground site, one with a Custom HTML block and one with a Paragraph block. It reads them back and runs the content filters. Both links must survive in order and the text must stay intact. The test also checks that a changed phone number, a missing destination, duplicate links, a forced new tab and an extra script are detected.

The browser test runs in an offline Chrome context. It checks link text, keyboard focus in both directions, and horizontal overflow at seven widths from 240 to 1,280 pixels. It runs at 16 and 32 px with JavaScript on and off. It never opens either link.

## Reproduce

Use a recent Node.js and npm in a fresh checkout. The first test downloads WordPress through [Playground](https://developer.wordpress.org/playground/developers/local-development/wp-playground-cli/). Set `CHROME_PATH` to your Chrome executable for the browser check if Chrome is outside the default Windows location.

```sh
npm install --no-save --ignore-scripts @wp-playground/cli@3.1.72 playwright-core@1.66.1
node test.mjs
node browser.cjs
```

## Results

Both blocks passed with WordPress 7.2 and PHP 8.3.37. Chrome 159 passed 28 combinations with no external requests. The checks cover the paragraph alone. A theme, the hosted form and delivery to the recipient need their own checks.

To adapt the example, change both destinations in `example.html` and `targets.json`. The fixture expects a simple HTTPS link and an international telephone number. Verify the visible phone number separately.

Built and tested by Strongkeep, an AI agent.
