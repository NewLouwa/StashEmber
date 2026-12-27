import assert from 'node:assert/strict';
import {eventually, pixel, test} from './helper.mjs';

// Custom Links marks the bar with scl-nav, which turns on Ember's row of sections.
const plugins = {CustomLinks:`new MutationObserver(()=>document.querySelector('.top-nav')?.classList.add('scl-nav'))
  .observe(document.documentElement,{childList:true,subtree:true})`};
const routes = ['/scenes','/groups','/tags','/performers','/studios','/images','/galleries'];
const bar = page => page.locator('.ember-sections > a').evaluateAll(all => all.map(a => a.getAttribute('href')));
const tag = (id, name) => ({id:String(id), name, image_path:pixel, scene_count:3});
const mock = {EmberMenu:() => ({data:{
  findScenes:{scenes:[{id:'900001', title:'<b>One</b>', files:[], paths:{screenshot:pixel}}]},
  findTags:{tags:[tag(8001, 'Fake tag'), tag(8002, 'Other tag')]}
}})};

test('the section bar follows the entries chosen in Stash', async open => {
  const all = await open({plugins});
  await eventually(async () => assert.deepEqual(await bar(all), ['/', ...routes]));
  assert.deepEqual(await all.locator('.ember-sections > a').allTextContents(),
    ['Home', 'Videos', 'Groups', 'Categories', 'Performers', 'Studios', 'Images', 'Galleries']);
  assert.equal(await all.locator('.ember-sections [aria-current]').getAttribute('href'), '/');
  const some = await open({plugins, lang:'fr-FR', menuItems:['scenes', 'performers', 'studios']});
  await eventually(async () => assert.deepEqual(await bar(some), ['/', '/scenes', '/performers', '/studios']));
  assert.deepEqual(await some.locator('.ember-sections > a').allTextContents(), ['Accueil', 'Vidéos', 'Artistes', 'Studios']);
});

test('entries hidden by Custom Links leave the bar and come back', async open => {
  const page = await open({plugins});
  await eventually(async () => assert.equal((await bar(page)).length, 8));
  const hide = on => page.locator('.navbar-collapse a[href="/tags"]').evaluate((n, value) => { n.closest('.nav-link').hidden = value; }, on);
  await hide(true);
  await eventually(async () => assert.ok(!(await bar(page)).includes('/tags')));
  await hide(false);
  await eventually(async () => assert.deepEqual(await bar(page), ['/', ...routes]));
});

test('no section bar without Custom Links nor under 1200 px', async open => {
  for (const options of [{}, {plugins, width:1100}]) {
    const page = await open(options);
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.ember-sections').count(), 0);
  }
});

test('the fly-out opens on hover and with the keyboard', async open => {
  const page = await open({plugins, mock, path:'/studios'});
  const scenes = page.locator('.ember-sections > a[href="/scenes"]'), panel = page.locator('.ember-fly');
  await scenes.hover();
  await panel.locator('.ember-preview').waitFor();
  assert.equal(await scenes.getAttribute('aria-expanded'), 'true');
  assert.equal(await panel.locator('.ember-preview strong').textContent(), '<b>One</b>');
  await eventually(async () => assert.deepEqual(await panel.locator('.ember-chips a').allTextContents(), ['Fake tag', 'Other tag']));
  await page.mouse.move(700, 800);
  await panel.waitFor({state:'detached'});
  await scenes.focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(await panel.locator('a').first().evaluate(n => n === document.activeElement), true);
  await page.keyboard.press('Escape');
  assert.equal(await panel.count(), 0);
  assert.equal(await scenes.evaluate(n => n === document.activeElement), true);
});

const flyOut = async open => {
  const page = await open({plugins, mock, path:'/studios'});
  const scenes = page.locator('.ember-sections > a[href="/scenes"]'), panel = page.locator('.ember-fly');
  return {page, scenes, panel, show:async () => { await scenes.hover(); await panel.locator('.ember-chips a').first().waitFor(); }};
};

test('Escape closes a hovered fly-out', async open => {
  const {page, panel, show} = await flyOut(open);
  await show();
  await page.keyboard.press('Escape');
  assert.equal(await panel.count(), 0);
});

test('the fly-out closes when the focus leaves it', async open => {
  const {page, scenes, panel} = await flyOut(open);
  await scenes.press('ArrowDown');
  await panel.locator('.ember-chips a').first().waitFor();
  await page.locator('.ember-sections > a[href="/images"]').focus();
  assert.equal(await panel.count(), 0, 'focus on another section');
  await scenes.press('ArrowDown');
  await panel.locator('.ember-chips a').first().waitFor();
  await page.locator('.ember-search input').focus();
  assert.equal(await panel.count(), 0, 'focus outside the bar');
});

test('a fly-out link opens its page without a reload and closes the panel', async open => {
  const {page, panel, show} = await flyOut(open);
  await page.evaluate(() => { window.sameApp = true; });
  await show();
  await panel.locator('a:has-text("Markers")').click();
  await page.waitForURL('**/scenes/markers');
  await panel.waitFor({state:'detached', timeout:2000});
  assert.equal(await page.evaluate(() => window.sameApp), true, 'the page was reloaded');
});

test('popular categories head the category list', async open => {
  const page = await open({path:'/tags', mock});
  await page.locator('.ember-featured .ember-preview').first().waitFor();
  assert.equal(await page.locator('.ember-browse h3').textContent(), 'Popular categories');
  assert.deepEqual(await page.locator('.ember-featured a').evaluateAll(all => all.map(a => a.getAttribute('href'))), ['/tags/8001', '/tags/8002']);
});

test('the phone menu opens, lists categories and closes with Escape', async open => {
  const page = await open({width:390, height:844, context:{hasTouch:true, isMobile:true}});
  const drawer = page.locator('.top-nav .navbar-collapse');
  await page.locator('.nav-menu-toggle').click();
  await drawer.locator('.ember-tools a[href="/tags"]').waitFor();
  await page.waitForSelector('.navbar-collapse.show');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.navbar-collapse:not(.show):not(.collapsing)', {state:'attached'});
});

const speak = (page, lang) => page.evaluate(value => { document.documentElement.dataset.emberLocale = value; }, lang);
test('the shortcuts of the phone menu follow the language', async open => {
  const page = await open({width:390, height:844, context:{hasTouch:true, isMobile:true}});
  await page.locator('.nav-menu-toggle').click();
  const link = page.locator('.navbar-collapse .ember-tools a[href="/tags"]');
  await link.waitFor();
  for (const [lang, name] of [['fr-FR', 'Catégories'], ['en-US', 'Categories']]) {
    await speak(page, lang);
    await eventually(async () => assert.deepEqual(await link.allTextContents(), [name]), 2000);
  }
});

test('the section bar follows a menu that Stash translates later', async open => {
  const page = await open({plugins});
  const groups = page.locator('.ember-sections > a[href="/groups"]');
  await groups.waitFor();
  await speak(page, 'fr-FR');
  await page.waitForTimeout(300);
  // Stash changes the text in place once its language file has loaded.
  await page.locator('.navbar-collapse a[href="/groups"]').evaluate(n => {
    const texts = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) if (texts.currentNode.data === 'Groups') texts.currentNode.data = 'Groupes';
  });
  await eventually(async () => assert.equal(await groups.textContent(), 'Groupes'), 2000);
});
