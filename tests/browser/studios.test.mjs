import assert from 'node:assert/strict';
import {artworkServer, base, eventually, firstId, gql, pixel, test} from './helper.mjs';

const path = '/plugins/ember-studios', ready = '.esm-review article';
const studio = (id, name, scene_count = 0) => ({id:String(id), name, scene_count});
const person = (id, name, alias_list = []) => ({id:String(id), name, alias_list});
const missing = studios => ({data:{findStudios:{studios}}});
const portraits = (people, blank = []) => () => ({data:{findPerformers:{performers:people}, blank:{performers:blank.map(id => ({id}))}}});
const review = {
  EmberMissing:() => missing([studio(7001, 'Zoé Martin (OnlyFans)'), studio(7002, 'Other <i>'), studio(7003, 'No Portrait')]),
  EmberPortraits:portraits([person(1, 'Zoe M', ['zoé-martin']), person(2, 'No Portrait'), person(3, 'Someone Else')], ['2'])
};
const card = (page, id) => page.locator(`.esm-list article:has(a[href="/studios/${id}"])`);
const titles = page => page.locator('.esm-title').allTextContents();

test('names are matched to local portraits, best first', async open => {
  const page = await open({path, ready, mock:review});
  assert.deepEqual(await titles(page), ['Zoé Martin (OnlyFans)', 'No Portrait', 'Other <i>']);
  assert.equal(await page.locator('.esm-review header strong').textContent(), '3 without a logo');
  assert.deepEqual(await card(page, 7001).locator('.esm-person > span:first-of-type').allTextContents(), ['Zoe MName or alias']);
  assert.equal(await card(page, 7003).locator('.esm-person').count(), 0, 'a performer without a portrait is not offered');
  await page.locator('.esm-tools input').fill('other');
  assert.deepEqual(await titles(page), ['Other <i>']);
  await page.locator('.esm-tools input').fill('zzz');
  await page.locator('.esm-list:has-text("No matching studios.")').waitFor();
});

test('a kept preview is remembered by the server and can be reviewed again', async open => {
  const art = artworkServer(), page = await open({path, ready, art, mock:review});
  await card(page, 7002).locator('button:has-text("Keep icon")').click();
  await eventually(async () => assert.equal((await titles(page)).length, 2));
  const again = await open({path, ready, art, mock:review});
  assert.ok(!(await titles(again)).includes('Other <i>'));
  await again.locator('.esm-tools select').selectOption({label:'Kept as default · 1'});
  await card(again, 7002).locator('button:has-text("Review again")').click();
  await again.locator('.esm-tools option:has-text("Kept as default · 0")').waitFor({state:'attached'});
});

test('a failed or unavailable save keeps the studio in the list', async open => {
  const art = artworkServer();
  const failing = await open({path, ready, mock:review, art:args => args.action === 'reviewKeep' ? {errors:[{message:'simulated'}]} : art(args)});
  await card(failing, 7002).locator('button:has-text("Keep icon")').click();
  await failing.locator('.esm-info:has-text("Could not save your choice.")').waitFor();
  assert.equal((await titles(failing)).length, 3);
  const down = await open({path, ready, mock:review, art:() => ({errors:[{message:'simulated'}]})});
  assert.ok(await card(down, 7002).locator('button:has-text("Keep icon")').isDisabled());
});

test('a portrait becomes the logo only after confirmation, and only if still missing', async open => {
  for (const [now, saved] of [[[studio(7001, 'Zoé Martin (OnlyFans)')], 1], [[studio(7001, 'Renamed')], 0]]) {
    const page = await open({path, ready, mock:{...review,
      EmberCheck:() => missing(now)}});
    await page.context().route('**/performer/1/image', route => route.fulfill({contentType:'image/png', body:Buffer.from(pixel.split(',')[1], 'base64')}));
    await card(page, 7001).locator('.esm-person').click();
    const dialog = page.locator('dialog.esm-dialog');
    await dialog.waitFor();
    assert.ok(!page.calls.some(c => c.name === 'EmberLogo'));
    await dialog.locator('button:has-text("Use as studio logo")').click();
    if (saved) {
      await page.locator('.esm-info:has-text("logo saved")').waitFor();
      assert.equal(await card(page, 7001).count(), 0);
    } else await dialog.locator('p:has-text("Studio changed.")').waitFor();
    assert.deepEqual(page.calls.filter(c => c.name === 'EmberLogo').map(c => c.variables.input), saved ? [{id:'7001', image:pixel}] : []);
  }
});

test('manual search, pages of twelve and French', async open => {
  const page = await open({path, ready, lang:'fr-FR', mock:{...review,
    EmberMissing:() => missing(Array.from({length:30}, (_, i) => studio(7100 + i, 'Studio ' + String(i + 1).padStart(2, '0'))))}});
  assert.equal(await page.locator('.esm-review h1').textContent(), 'Revue des studios');
  assert.equal(await page.locator('.esm-review footer span').textContent(), '1–12 / 30');
  for (const range of ['13–24 / 30', '25–30 / 30']) {
    await page.locator('.esm-review footer button').last().click();
    assert.equal(await page.locator('.esm-review footer span').textContent(), range);
  }
  assert.ok(await page.locator('.esm-review footer button').last().isDisabled());
  const last = card(page, 7129);
  await last.locator('input').fill('some');
  await last.locator('.esm-results button').click();
  await last.locator('.esm-person:has-text("Recherche manuelle")').waitFor();
});

test('the studio list links to the review', async open => {
  const page = await open({path:'/studios'});
  await page.locator('.esm-launch:has-text("Review studios")').click();
  await page.waitForURL(base + path);
});

// Stash's Content-Security-Policy (img-src data: *) refuses blob: images.
test('studios without a logo show stills of their scenes', async (open, t) => {
  const id = await firstId('scenes');
  if (!id) return t.skip('no scene in this library');
  const {findScene} = await gql('query($id:ID!){findScene(id:$id){id paths{screenshot vtt sprite}}}', {id});
  const scene = {...findScene, studio:{id:'7001'}, performers:[]};
  const page = await open({path, ready, mock:{...review,
    EmberMissing:() => missing([studio(7001, 'With scenes', 2)]),
    EmberStudioStill:() => ({data:{s7001:{scenes:[scene, {...scene, id:'900001'}]}}})}});
  await page.locator('.esm-default:not(:has-text("Loading"))').waitFor();
  assert.equal(await page.locator('.esm-default .esm-cell').count(), 2);
});

test('a logo added in Stash replaces the stills', async (open, t) => {
  const id = await firstId('scenes');
  if (!id || !await firstId('studios')) return t.skip('no scene or studio in this library');
  const {findScene} = await gql('query($id:ID!){findScene(id:$id){id paths{screenshot vtt sprite}}}', {id});
  const page = await open({path:'/studios', mock:{
    async FindStudios({real}) {
      const answer = await real();
      answer.data.findStudios.studios.splice(1);
      Object.assign(answer.data.findStudios.studios[0], {id:'7001', scene_count:1, image_path:base + '/studio/7001/image?t=1&default=true'});
      return answer;
    },
    EmberMissing:() => missing([studio(7001, 'With a scene', 1)]),
    EmberStudioStill:() => ({data:{s7001:{scenes:[{...findScene, studio:{id:'7001'}, performers:[]}]}}})}});
  const stills = page.locator('.studio-card .esm-grid'), logo = page.locator('img.studio-card-image');
  await stills.waitFor({state:'attached'});
  await logo.evaluate(n => { n.src = '/studio/7001/image?t=2'; });
  await page.waitForTimeout(500);
  assert.equal(await stills.count(), 0);
  assert.ok(!await logo.evaluate(n => n.classList.contains('esm-original')));
});

test('the review keeps the keyboard focus and says what was done', async open => {
  const page = await open({path, ready, mock:review});
  const focused = () => page.evaluate(() => document.activeElement.textContent);
  await card(page, 7003).locator('button:has-text("Keep icon")').press('Enter');
  await page.locator('.esm-info[role=status]:has-text("No Portrait · icon kept")').waitFor();
  assert.equal(await focused(), 'Other <i>', 'the focus goes to the card that took its place');
  const portrait = card(page, 7001).locator('.esm-person');
  await portrait.press('Enter');
  await page.locator('dialog.esm-dialog').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('dialog.esm-dialog').waitFor({state:'detached'});
  assert.ok(await portrait.evaluate(n => n === document.activeElement));
});

test('the review has its own page title, removed when leaving', async open => {
  for (const [lang, name, studios] of [['en-US', 'Studio review', /^Studios \|/], ['fr-FR', 'Revue des studios', /^Studios \|/]]) {
    const page = await open({path:'/studios', lang, mock:review}), title = text => eventually(async () => assert.match(await page.title(), text));
    await title(studios);
    await page.locator('.esm-launch').click();
    await title(new RegExp('^' + name + ' \\| '));
    await page.goBack();
    await title(studios);
  }
});

test('the stills of a studio page fill their cells', async (open, t) => {
  const id = await firstId('scenes'), own = await firstId('studios');
  if (!id || !own) return t.skip('no scene or studio in this library');
  const {findScene} = await gql('query($id:ID!){findScene(id:$id){id paths{screenshot vtt sprite}}}', {id});
  const scenes = Array.from({length:4}, (_, i) => ({...findScene, id:String(900001 + i), studio:{id:own}, performers:[]}));
  const page = await open({path:'/studios/' + own, ready:'.ember-pick', mock:{
    async FindStudio({real}) {
      const answer = await real();
      answer.data.findStudio.image_path = base + '/studio/' + own + '/image?t=1&default=true';
      return answer;
    },
    EmberStudioStill:() => ({data:{['s' + own]:{scenes}}})}});
  const cells = page.locator('#studio-page .detail-header .esm-cell');
  await cells.last().waitFor();
  const sizes = await cells.evaluateAll(all => all.map(n => [n, n.firstChild].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })));
  assert.equal(sizes.length, 4);
  for (const [cell, image] of sizes) assert.deepEqual(image, cell);
});
