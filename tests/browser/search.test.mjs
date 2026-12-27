import assert from 'node:assert/strict';
import {copies, eventually, firstId, test} from './helper.mjs';

const top = '.top-nav .ember-search input';
const native = '.filtered-list-toolbar .search-term-input input:visible, .sidebar-search-container input:visible';
const lists = {
  '/scenes':['FindScenes','Search videos','Rechercher des vidéos'],
  '/scenes/markers':['FindSceneMarkers','Search markers','Rechercher des marqueurs'],
  '/groups':['FindGroups','Search movies','Rechercher des films'],
  '/tags':['FindTagsForList','Search categories','Rechercher des catégories'],
  '/performers':['FindPerformers','Search performers','Rechercher des artistes'],
  '/studios':['FindStudios','Search studios','Rechercher des studios'],
  '/images':['FindImages','Search images','Rechercher des images'],
  '/galleries':['FindGalleries','Search galleries','Rechercher des galeries']
};
const scoped = page => page.waitForSelector('html.ember-scoped');
const placeholder = (page, text) => eventually(async () => assert.equal(await page.locator(top).getAttribute('placeholder'), text));
// Stash's player takes the focus once it is ready, also from a field in use.
const settled = (page, path) => path === '/' ? null : page.waitForFunction(() => document.activeElement.closest('.VideoPlayer'));
const pathOf = page => new URL(page.url()).pathname;
const searched = (page, name, q) => eventually(() =>
  assert.ok(page.calls.some(c => c.name === name && c.variables.filter?.q === q), name + ' did not search ' + q));

for (const [path, [query, en, fr]] of Object.entries(lists)) test('one scoped search bar on ' + path, async open => {
  const page = await open({path});
  await scoped(page);
  await placeholder(page, en);
  assert.ok(await page.locator(top).isVisible());
  assert.equal(await page.locator(native).count(), 0);
  await page.locator(top).fill('zq');
  await searched(page, query, 'zq');
  await page.locator(top).press('Enter');
  await eventually(() => assert.equal(new URL(page.url()).searchParams.get('q'), 'zq'));
  assert.equal(pathOf(page), path);
  await page.evaluate(() => { document.documentElement.dataset.emberLocale = 'fr-FR'; });
  await placeholder(page, fr);
});

test('Home searches videos', async open => {
  const page = await open();
  await placeholder(page, 'Search videos');
  assert.equal(await page.locator('html.ember-scoped').count(), 0);
  await page.locator(top).fill('zq & é');
  await page.locator(top).press('Enter');
  await page.waitForURL(url => url.pathname === '/scenes' && url.searchParams.get('q') === 'zq & é');
  await scoped(page);
  assert.equal(await page.locator(top).inputValue(), 'zq & é');
});

test('a linked search fills the bar, and clearing it searches again', async open => {
  const page = await open({path:'/studios?q=zq'});
  await scoped(page);
  await eventually(async () => assert.equal(await page.locator(top).inputValue(), 'zq'));
  await page.locator(top).fill('');
  await eventually(() => assert.equal(new URL(page.url()).searchParams.get('q'), null));
});

test('Back restores the previous list and its search', async open => {
  const page = await open({path:'/scenes?q=zq'});
  await scoped(page);
  await page.locator('.top-nav a[href="/tags"]:visible').first().click();
  await placeholder(page, 'Search categories');
  await eventually(async () => assert.equal(await page.locator(top).inputValue(), ''));
  await page.goBack();
  await placeholder(page, 'Search videos');
  await eventually(async () => assert.equal(await page.locator(top).inputValue(), 'zq'));
});

test('/ focuses the bar on every page and stays a character in fields', async open => {
  const page = await open({path:'/tags'});
  await scoped(page);
  const focused = () => page.locator(top).evaluate(n => n === document.activeElement);
  await page.keyboard.press('/');
  assert.ok(await focused());
  assert.equal(await page.locator(top).inputValue(), '');
  await page.keyboard.press('/');
  assert.equal(await page.locator(top).inputValue(), '/');
  const scene = await firstId('scenes');
  for (const path of ['/', ...scene ? ['/scenes/' + scene] : []]) {
    const other = await open({path});
    await settled(other, path);
    await other.locator(top).waitFor();
    await other.keyboard.press('/');
    assert.ok(await other.locator(top).evaluate(n => n === document.activeElement), path);
  }
});

test('a studio tab is searched on its own page', async (open, t) => {
  const id = await firstId('studios');
  if (!id) return t.skip('no studio in this library');
  const page = await open({path:'/studios/' + id + '/scenes'});
  await scoped(page);
  await placeholder(page, 'Search this page');
  await page.locator(top).fill('zq');
  await searched(page, 'FindScenes', 'zq');
  assert.match(pathOf(page), /^\/studios\//);
});

test('the native field stays where the top bar is hidden', async open => {
  const tablet = await open({path:'/scenes', width:800});
  await tablet.locator(native).first().waitFor();
  assert.ok(!await tablet.locator(top).isVisible());
  const hidden = await open({path:'/scenes', settings:{hideSearch:true}});
  await hidden.waitForSelector('html.ember-no-search');
  await hidden.locator(native).first().waitFor();
  assert.ok(!await hidden.locator(top).isVisible());
});

test('tablets search from an icon away from lists', async (open, t) => {
  const scene = await firstId('scenes');
  for (const path of ['/', ...scene ? ['/scenes/' + scene] : []]) {
    const page = await open({path, width:800});
    await settled(page, path);
    const icon = page.locator('.ember-phone-search');
    assert.ok(!await page.locator(top).isVisible());
    await icon.click();
    await page.locator(top).fill('zq');
    await page.locator(top).press('Enter');
    await page.waitForURL(url => url.pathname === '/scenes' && url.searchParams.get('q') === 'zq');
    await page.locator(native).first().waitFor();
    await eventually(async () => assert.ok(!await icon.isVisible(), 'the list has its own field'));
  }
});

test('a search without result says so, until it finds something', async open => {
  const page = await open({path:'/studios'});
  await scoped(page);
  const note = page.locator('.ember-no-results');
  await page.locator('.studio-card').first().waitFor();
  assert.equal(await note.count(), 0);
  await page.locator(top).fill('zqzq');
  await note.waitFor();
  assert.equal(await note.textContent(), 'No results for “zqzq”');
  assert.equal(await note.getAttribute('role'), 'status');
  await page.locator(top).fill('');
  await page.locator('.studio-card').first().waitFor();
  await note.waitFor({state:'detached'});
  const linked = await open({path:'/tags?q=zqzq', lang:'fr-FR'});
  await linked.locator('.ember-no-results:has-text("Aucun résultat pour « zqzq »")').waitFor();
});

test('phones open the bar from its icon and close it with Escape', async open => {
  const page = await open({path:'/scenes', width:390, height:844, context:{hasTouch:true, isMobile:true}});
  const icon = page.locator('.ember-phone-search');
  await scoped(page);
  assert.ok(!await page.locator(top).isVisible());
  await icon.click();
  assert.equal(await icon.getAttribute('aria-expanded'), 'true');
  await page.locator(top).fill('zq');
  await searched(page, 'FindScenes', 'zq');
  await page.keyboard.press('Escape');
  assert.ok(!await page.locator(top).isVisible());
  await page.waitForSelector('.ember-phone-search.ember-active');
});

// Two searches with the same results, one without: Stash shows an earlier search from its cache.
const results = {FindScenes:request => request.variables.filter?.q === 'none' ? copies(0)(request) : copies(3)(request)};
for (const [name, terms] of Object.entries({
  'back from an empty one':['none', 'one', 'none', 'one'],
  'with the same videos':['one', 'none', 'two', 'one']
})) test('the list title follows a repeated search ' + name, async open => {
  const page = await open({path:'/scenes', mock:results}), title = page.locator('.ember-browse h3');
  await scoped(page);
  await page.locator('.scene-card').first().waitFor();
  for (const term of terms) {
    await page.locator(top).fill(term);
    await eventually(() => assert.equal(new URL(page.url()).searchParams.get('q'), term));
    if (term === 'none') await page.locator('.ember-no-results').waitFor();
    else await page.locator('.scene-card').first().waitFor();
    await page.waitForTimeout(200);
  }
  await eventually(async () => assert.deepEqual(await title.allTextContents(), ['one · Videos']), 2000);
});

test('the galleries list has one name', async open => {
  for (const [lang, name] of [['en-US', 'Galleries'], ['fr-FR', 'Albums photo']]) {
    const page = await open({path:'/galleries?q=a', lang, mock:{FindGalleries:async ({real}) => {
      return real({filter:{per_page:1}});
    }}});
    await page.locator('.gallery-card').first().waitFor();
    await eventually(async () => assert.equal(await page.locator('.ember-browse h3').textContent(), 'a · ' + name));
  }
});
