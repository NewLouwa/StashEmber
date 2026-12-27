import assert from 'node:assert/strict';
import {copies, eventually, firstId, pixel, test} from './helper.mjs';

const phone = {width:390, height:844, context:{hasTouch:true, isMobile:true}};
/** The visible buttons that something else covers at their center. */
const covered = buttons => buttons.evaluateAll(all => all.filter(n => {
  const r = n.getBoundingClientRect(), hit = r.width && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return r.width && !n.contains(hit);
}).map(n => n.title || n.textContent || n.className));

test('phones keep selection actions below the top bar', async (open, t) => {
  if (!await firstId('scenes')) return t.skip('no scene in this library');
  const page = await open({...phone, path:'/scenes', mock:{FindScenes:copies(12)}});
  await page.locator('.scene-card').last().waitFor();
  await page.locator('.scene-card .card-check').first().click({force:true});
  const actions = page.locator('.filtered-list-toolbar.has-selection button');
  await actions.first().waitFor();
  await page.evaluate(() => scrollTo(0, 900));
  await eventually(async () => assert.ok(await page.evaluate(() => scrollY) > 500));
  await eventually(async () => assert.deepEqual(await covered(actions), []));
});

test('phones open the filters below the top bar', async open => {
  const drawer = await open({...phone, path:'/scenes'});
  await drawer.locator('.sidebar-toggle-button, .filtered-list-toolbar button:has(.fa-filter)').first().click();
  await drawer.locator('.sidebar button').first().waitFor();
  await eventually(async () => {
    const [bar, box] = await Promise.all(['.top-nav', '.sidebar'].map(s => drawer.locator(s).first().boundingBox()));
    assert.ok(box.x >= 0 && box.y >= bar.y + bar.height - 1, `the drawer starts at ${box.y}, under the bar`);
  });
});

test('edit forms are plain Stash forms, and the banner comes back', async (open, t) => {
  for (const kind of ['performers', 'studios', 'tags']) {
    const id = await firstId(kind);
    if (!id) { t.diagnostic('no ' + kind + ' in this library'); continue; }
    const page = await open({path:`/${kind}/${id}`, ready:'.ember-pick'});
    const extras = page.locator('.detail-header :is(.ember-artwork,.ember-pick,.ember-metrics)');
    await page.locator('.ember-pick').waitFor();
    await page.locator('.detail-header button.edit').first().click();
    await page.locator('.detail-header.edit form').first().waitFor();
    assert.deepEqual(await extras.evaluateAll(all => all.filter(n => n.getClientRects().length).map(n => n.className)), [], kind);
    await page.locator('.detail-header.edit button:has-text("Cancel")').first().click();
    await page.locator('.ember-pick').waitFor();
  }
});

test('the menu opens below the bar on small tablets and landscape phones', async open => {
  for (const [width, height] of [[600, 900], [720, 450]]) {
    const page = await open({width, height});
    await page.locator('.nav-menu-toggle').click();
    await page.waitForSelector('.navbar-collapse.show');
    await eventually(async () => {
      const [bar, menu] = await Promise.all(['.top-nav', '.navbar-collapse'].map(s => page.locator(s).first().boundingBox()));
      assert.ok(menu.y >= bar.y + bar.height - 1 && menu.y < height, `${width}x${height}: the menu starts at ${menu.y}`);
    });
  }
});

test('category pages do not keep room for a hidden image', async (open, t) => {
  const id = await firstId('tags');
  if (!id) return t.skip('no category in this library');
  for (const [settings, most] of [[{plainHeaders:true}, 210], [{}, 250]]) {
    const page = await open({...phone, path:'/tags/' + id, ready:'.ember-pick', settings});
    await page.locator('.detail-header h2').first().waitFor();
    await eventually(async () => {
      const [header, title] = await Promise.all(['.detail-header', '.detail-header h2'].map(s => page.locator(s).first().boundingBox()));
      assert.ok(header.height <= most, `the header is ${header.height} px high`);
      assert.ok(title.x < 30, `the title starts at ${title.x}`);
    });
  }
});

test('the filters of a performer page stay below its header at the end of the page', async (open, t) => {
  const id = await firstId('performers');
  if (!id) return t.skip('no performer in this library');
  const page = await open({path:'/performers/' + id + '/scenes', mock:{FindScenes:copies(40)}});
  await page.locator('.scene-card').last().waitFor();
  const panel = page.locator('.detail-body .sidebar-pane:not(.hide-sidebar) .sidebar');
  if (!await panel.count()) await page.locator('.detail-body .sidebar-toggle-button').first().click();
  await panel.waitFor();
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.locator('.sticky.detail-header').waitFor();
  await eventually(async () => {
    const [header, box] = await Promise.all(['.sticky.detail-header', '.detail-body .sidebar'].map(s => page.locator(s).first().boundingBox()));
    assert.ok(box.y >= header.y + header.height - 1, `the filters start at ${box.y}, the header ends at ${header.y + header.height}`);
  });
});

test('the keyboard focus shows on player buttons', async (open, t) => {
  const id = await firstId('scenes');
  if (!id) return t.skip('no scene in this library');
  const page = await open({path:'/scenes/' + id, ready:'.scene-player-container'});
  await page.locator('.vjs-play-control').waitFor({state:'attached'});
  await page.keyboard.press('Tab');
  await page.locator('.vjs-play-control').evaluate(n => n.focus());
  assert.match(await page.locator('.vjs-play-control').evaluate(n => getComputedStyle(n).outline), /2px/);
});

test('the keyboard focus stays bright on a history arrow at its end', async open => {
  const row = Array.from({length:12}, (_, i) => ({id:String(i + 1), title:'Scene', rating100:null, play_count:1, resume_time:40, files:[{basename:'x', duration:100}], paths:{screenshot:pixel}}));
  const home = await open({mock:{EmberHistory:() => ({data:{findScenes:{count:12, scenes:row}}})}});
  const previous = home.locator('.ember-history button[aria-disabled=true]').first();
  await previous.waitFor();
  await home.keyboard.press('Tab');
  await previous.focus();
  const style = await previous.evaluate(n => { const s = getComputedStyle(n); return [s.opacity, s.outlineStyle]; });
  assert.deepEqual(style, ['1', 'solid']);
});
