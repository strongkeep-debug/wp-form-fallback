// Local check only. Chrome never opens the links or loads the external form.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const { readFileSync } = require('node:fs');

async function run() {
    const chrome = process.env.CHROME_PATH ||
        path.join(process.env.PROGRAMFILES || '/usr', 'Google/Chrome/Application/chrome.exe');
    const browser = await chromium.launch({ executablePath: chrome, headless: true });
    try {
        for (const javaScriptEnabled of [false, true]) {
            const context = await browser.newContext({ javaScriptEnabled, offline: true });
            try {
                context.setDefaultTimeout(5000);
                const requests = [];
                const page = await context.newPage();
                page.on('request', request => requests.push(request.url()));
                const source = readFileSync(path.join(__dirname, 'example.html'), 'utf8');
                const urls = JSON.parse(readFileSync(path.join(__dirname, 'targets.json')));
                for (const width of [240, 320, 360, 390, 430, 768, 1280]) {
                    await page.setViewportSize({width, height: 700});
                    for (const size of [16, 32]) {
                        await page.setContent('<!doctype html><html lang="en"><meta charset="utf-8">' +
                            '<meta name="viewport" content="width=device-width, initial-scale=1">' +
                            '<title>Request a quote</title><style>body{font-size:' + size +
                            'px}</style><main>' + source + '</main></html>');
                        const links = page.getByRole('link');
                        assert.equal(await links.count(), 2);
                        const first = links.nth(0), second = links.nth(1);
                        for (const [index, link] of [first, second].entries()) {
                            assert.equal(await link.getAttribute('href'), urls[index]);
                            assert.equal(await link.getAttribute('target'), null);
                            assert.ok((await link.innerText()).trim().length > 5);
                        }
                        assert.ok(await page.evaluate(() =>
                            document.documentElement.scrollWidth <= window.innerWidth));
                        await first.focus();
                        await page.keyboard.press('Tab');
                        assert.ok(await second.evaluate(el => document.activeElement === el));
                        await page.keyboard.press('Shift+Tab');
                        assert.ok(await first.evaluate(el => document.activeElement === el));
                    }
                }
                assert.deepEqual(requests, []);
                console.log('14 layouts passed, JavaScript enabled:', javaScriptEnabled);
            } finally { await context.close(); }
        }
    } finally { await browser.close(); }
}
run().catch(err => {console.error(err); process.exitCode = 1;});
