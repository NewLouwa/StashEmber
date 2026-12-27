import assert from 'node:assert/strict';
import {copies, eventually, firstId, test} from './helper.mjs';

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
