'use strict';
const path = require('node:path');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
async function check() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, headless: true });
  const errors = [];
  try {
    const page = await browser.newPage({ offline: true });
    page.setDefaultTimeout(18000);
    page.on('pageerror', error => errors.push(error.message));
    const activeLayer = name => page.waitForFunction(expected => {
      const images = document.querySelectorAll('#bed img');
      return images.length === 1 && images[0].complete && images[0].naturalWidth > 0 &&
        images[0].src.endsWith('/' + expected + '.png');
    }, name);
    await page.goto(pathToFileURL(path.resolve(__dirname, '../wallpaper/index.html')).href);
    await page.waitForSelector('#scene.ready');
    await activeLayer('d-reader');
    assert.equal(await page.inputValue('#language'), 'en');
    for (const [width, height] of [[1440,810],[412,892],[800,450]]) {
      const prefix = width > height ? 'd-' : 'p-';
      await page.setViewportSize({width,height});
      await activeLayer(prefix + 'reader');
      await page.click('#open');
      const rect = await page.locator('#panel').boundingBox();
      const dock = await page.locator('#dock').boundingBox();
      assert(rect.y > 0 && rect.y + rect.height < dock.y && height - dock.y - dock.height >= 75);
      for (const language of ['zh','en']) {
        await page.selectOption('#language', language);
        const choices = await page.locator('#actor option').allTextContents();
        assert.deepEqual(choices, [language === 'zh' ? '晚读' : 'Night Reader','D.Va']);
        for (const i of [2,3,4,1]) {
          await page.click('#tabs button:nth-child(' + i + ')');
          assert.deepEqual(await page.locator('#panel').boundingBox(), rect);
          assert.deepEqual(await page.locator('#dock').boundingBox(), dock);
        }
      }
      await page.selectOption('#actor', 'dva');
      await activeLayer(prefix + 'dva');
      await page.click('#exit');
      await page.click('#keylamp');
      await activeLayer(prefix + 'dva-off');
      await page.click('#keyperson');
      await activeLayer(prefix + 'empty-off');
      await page.evaluate(() => window.wallpaperPropertyListener.applyUserProperties({
        actor:{value:'removed'}, lamp:{value:true}, person:{value:true}, dock:{value:true}
      }));
      await activeLayer(prefix + 'reader');
    }
    assert.deepEqual(errors, []);
    console.log('Offline browser and Wallpaper Engine property callbacks passed.');
  } finally {
    await browser.close();
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
