import assert from 'node:assert/strict';
import {artworkServer, base, eventually, firstId, pixel, test} from './helper.mjs';

const png = {name:'cover.png', mimeType:'image/png', buffer:Buffer.from(pixel.split(',')[1], 'base64')};
const editor = page => page.locator('dialog.ember-art-editor');
async function openEditor(open, t, options = {}) {
  const kind = options.kind || 'tags', id = await firstId(kind);
  if (!id) return t.skip('no ' + kind + ' in this library');
  const page = await open({path:`/${kind}/${id}`, ready:'.ember-pick', ...options});
  await page.locator('.ember-pick').click();
  await editor(page).waitFor();
  return {page, id, dialog:editor(page), save:editor(page).locator('button:has-text("Save")'), info:editor(page).locator('> p')};
}

test('a local cover is saved, shown after a reload and reset', async (open, t) => {
  const art = artworkServer(), ui = await openEditor(open, t, {art});
  if (!ui) return;
  const {page, id, dialog, save} = ui, key = 'tags/' + id;
  assert.ok(await save.isDisabled());
  await dialog.locator('input[type=file]').setInputFiles(png);
  await dialog.locator('.ember-art-preview img').waitFor();
  await save.click();
  await dialog.waitFor({state:'detached'});
  const cover = '.detail-header > .ember-artwork.is-custom img';
  await page.locator(cover).waitFor({state:'attached'});
  assert.equal(JSON.parse((await art({action:'read', keys:[key]})).data.runPluginOperation)[key], pixel);

  const again = await open({path:'/tags/' + id, ready:'.ember-pick', art, lang:'fr-FR'});
  await again.locator(cover).waitFor({state:'attached'});
  await again.locator('.ember-pick:has-text("Choisir la couverture")').click();
  const reset = again.locator('button:has-text("Couverture graphique")'), asked = [];
  let agree = false;
  again.on('dialog', d => { asked.push(d.message()); return agree ? d.accept() : d.dismiss(); });
  await editor(again).locator('.ember-art-preview img').waitFor();
  await reset.click();
  assert.match(asked[0], /Supprimer l’image enregistrée pour tous/);
  assert.ok(await editor(again).isVisible());
  assert.equal(JSON.parse((await art({action:'read', keys:[key]})).data.runPluginOperation)[key], pixel, 'refused: the cover stays');
  agree = true;
  await reset.click();
  await editor(again).waitFor({state:'detached'});
  await eventually(async () => assert.equal(await again.locator('.ember-artwork.is-custom').count(), 0));
  assert.equal(JSON.parse((await art({action:'read', keys:[key]})).data.runPluginOperation)[key], null);
});

test('refused files and links keep Save disabled', async (open, t) => {
  const ui = await openEditor(open, t);
  if (!ui) return;
  // The image itself is fine: only the address may be the reason to refuse it.
  await ui.page.context().route(url => url.hostname === 'images.test', route => route.fulfill({contentType:'image/png', body:png.buffer}));
  const {dialog, save, info} = ui, file = dialog.locator('input[type=file]');
  const says = text => eventually(async () => assert.match(await info.textContent(), text));
  await file.setInputFiles({...png, buffer:Buffer.alloc(8 * 1024 * 1024 + 1)});
  await says(/Maximum 8 MB/);
  await file.setInputFiles({name:'fake.png', mimeType:'image/png', buffer:Buffer.from('<script>')});
  await says(/Image unavailable/);
  for (const url of ['http://images.test/a.png', 'javascript:alert(1)', 'data:image/svg+xml;base64,PHN2Zy8+', 'https://user@images.test/a.png', 'https://:pass@images.test/a.png', 'nonsense']) {
    await info.evaluate(n => { n.textContent = ''; });
    await dialog.locator('input[type=url]').fill(url);
    await dialog.locator('button:has-text("Preview")').click();
    await says(/Image unavailable/);
    assert.ok(await save.isDisabled(), url);
  }
});

test('a refused save says that a cover already exists', async (open, t) => {
  const ui = await openEditor(open, t, {art:args => ({data:{runPluginOperation:args.action === 'save' ? 'false' : JSON.stringify({[args.keys[0]]:null})}})});
  if (!ui) return;
  await ui.dialog.locator('input[type=file]').setInputFiles(png);
  await ui.save.click();
  await eventually(async () => assert.match(await ui.info.textContent(), /Already saved on server/));
  assert.ok(await ui.dialog.isVisible());
});

test('a server failure keeps the editor open', async (open, t) => {
  const real = artworkServer();
  const ui = await openEditor(open, t, {art:args => args.action === 'save' ? {errors:[{message:'simulated'}]} : real(args)});
  if (!ui) return;
  await ui.dialog.locator('input[type=file]').setInputFiles(png);
  await ui.save.click();
  await eventually(async () => assert.match(await ui.info.textContent(), /Server save failed/));
  assert.ok(await ui.dialog.isVisible());
  await ui.dialog.locator('button:has-text("Cancel")').click();
  await ui.dialog.waitFor({state:'detached'});
});

// Stash's Content-Security-Policy (connect-src 'self') blocks fetch() for external images.
test('an HTTPS link that can be previewed can be saved', async (open, t) => {
  const art = artworkServer(), ui = await openEditor(open, t, {art});
  if (!ui) return;
  await ui.page.context().route('https://images.test/**', route => route.fulfill({contentType:'image/png', body:png.buffer, headers:{'Access-Control-Allow-Origin':'*'}}));
  await ui.dialog.locator('input[type=url]').fill('https://images.test/a.png');
  await ui.dialog.locator('button:has-text("Preview")').click();
  await ui.dialog.locator('.ember-art-preview img').waitFor();
  await ui.save.click();
  await ui.dialog.waitFor({state:'detached', timeout:2000});
  const key = 'tags/' + ui.id;
  assert.match(JSON.parse((await art({action:'read', keys:[key]})).data.runPluginOperation)[key], /^data:image\/webp;base64,/);
});

const coverReads = page => page.calls.filter(c => c.variables.args?.action === 'read').flatMap(c => c.variables.args.keys);
test('only the covers near the screen are read', async (open, t) => {
  const page = await open({path:'/tags?perPage=40', height:600});
  const cards = page.locator('.tag-card');
  await cards.first().waitFor();
  const total = await cards.count();
  if (total < 40) return t.skip('fewer than 40 categories in this library');
  await eventually(() => assert.ok(coverReads(page).length));
  await page.waitForTimeout(300);
  const read = coverReads(page).length;
  assert.ok(read < total, read + ' covers read for ' + total + ' cards');
});

test('covers already read are kept from one page to the next', async (open, t) => {
  if (!await firstId('tags') || !await firstId('studios')) return t.skip('no category or studio in this library');
  const page = await open({path:'/tags', mock:{EmberMenu:() => ({data:{findTags:{tags:[]}}})}}), cards = page.locator('.tag-card');
  await cards.first().locator('.ember-artwork').waitFor({state:'attached'});
  await eventually(() => assert.ok(coverReads(page).length));
  await page.locator('.top-nav a[href="/studios"]:visible').first().click();
  await page.locator('.studio-card').first().waitFor();
  await page.goBack();
  await cards.first().locator('.ember-artwork').waitFor({state:'attached'});
  await page.waitForTimeout(300);
  const read = coverReads(page);
  assert.equal(new Set(read).size, read.length, 'a cover was read twice');
});

test('Back closes the editor with its page', async (open, t) => {
  if (!await firstId('performers')) return t.skip('no performer in this library');
  const page = await open({path:'/performers'});
  await page.locator('.performer-card a').first().click();
  await page.locator('.ember-pick').click();
  await editor(page).waitFor();
  await page.goBack();
  await page.waitForURL(url => url.pathname === '/performers');
  await editor(page).waitFor({state:'detached', timeout:2000});
});

test('performer banners fall back to scene stills', async (open, t) => {
  const id = await firstId('performers');
  if (!id) return t.skip('no performer in this library');
  const page = await open({path:'/performers/' + id, ready:'.ember-pick', mock:{
    BannerScenes:() => ({data:{findScenes:{scenes:Array.from({length:5}, () => ({paths:{screenshot:pixel}}))}}})}});
  assert.equal(await page.locator('.ember-pick').textContent(), 'Banner');
  await eventually(async () => assert.equal(await page.locator('.ember-artwork > img').count(), 5));
});

test('the installed plugin answers artwork reads through Stash', async () => {
  // Read only, but still a mutation for GraphQL: this is the request Ember sends on every category page.
  const response = await fetch(base + '/graphql', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({
    query:'mutation($args:Map!){runPluginOperation(plugin_id:"stash-ember",args:$args)}', variables:{args:{action:'read', keys:['tags/9223372036854775807']}}})});
  const {data, errors} = await response.json();
  assert.equal(errors, undefined);
  assert.deepEqual([data.runPluginOperation].map(r => typeof r === 'string' ? JSON.parse(r) : r), [{'tags/9223372036854775807':null}]);
});

/** Goes from the categories to the studios and back, without a reload. */
async function away(page) {
  await page.locator('.top-nav a[href="/studios"]:visible').first().click();
  await page.locator('.studio-card').first().waitFor();
  await page.goBack();
  await page.locator('.tag-card .ember-artwork').first().waitFor({state:'attached'});
  await page.waitForTimeout(400);
}
const fewTags = {EmberMenu:() => ({data:{findTags:{tags:[]}}}),
  async FindTagsForList({real}) { const answer = await real({filter:{per_page:5}}); answer.data.findTags.count = answer.data.findTags.tags.length; return answer; }};

test('a cover changed on another device comes back after a minute', async (open, t) => {
  if (!await firstId('tags') || !await firstId('studios')) return t.skip('no category or studio in this library');
  let cover = pixel;
  const page = await open({path:'/tags', mock:fewTags, art:args => ({data:{runPluginOperation:JSON.stringify(Object.fromEntries(args.keys.map(k => [k, cover])))}})});
  const custom = page.locator('.tag-card .ember-artwork.is-custom');
  await custom.first().waitFor({state:'attached'});
  cover = null;
  await away(page);
  assert.ok(await custom.count(), 'read again within the minute');
  await page.evaluate(() => { const now = Date.now; Date.now = () => now() + 61000; });
  await away(page);
  await eventually(async () => assert.equal(await custom.count(), 0));
});

test('large covers do not all stay in memory', async (open, t) => {
  if (!await firstId('studios')) return t.skip('no studio in this library');
  // Five of them exceed the 48 MB that Ember keeps.
  const large = 'data:image/png;base64,' + Buffer.concat([png.buffer, Buffer.alloc(8e6)]).toString('base64');
  const page = await open({path:'/tags', mock:fewTags, art:args => ({data:{runPluginOperation:JSON.stringify(Object.fromEntries(args.keys.map(k => [k, large])))}})});
  const cards = await page.locator('.tag-card').first().waitFor().then(() => page.locator('.tag-card').count());
  if (cards < 5) return t.skip('fewer than 5 categories in this library');
  await eventually(async () => assert.equal(await page.locator('.tag-card .ember-artwork.is-custom').count(), cards), 10000);
  const before = coverReads(page).length;
  await away(page);
  const again = coverReads(page).length - before;
  assert.ok(again > 0 && again < cards, again + ' of ' + cards + ' large covers read again');
});

test('a link that shows but cannot be copied says so', async (open, t) => {
  const art = artworkServer(), sent = [];
  const ui = await openEditor(open, t, {lang:'fr-FR', art:args => { sent.push(args.action); return art(args); }});
  if (!ui) return;
  // This host allows another site only: the preview works, the copy does not.
  await ui.page.context().route('https://images.test/**', route => route.fulfill({contentType:'image/png', body:png.buffer, headers:{'Access-Control-Allow-Origin':'https://other.test'}}));
  await ui.dialog.locator('input[type=url]').fill('https://images.test/a.png');
  await ui.dialog.locator('button:has-text("Aperçu")').first().click();
  await ui.dialog.locator('.ember-art-preview img').waitFor();
  await ui.dialog.locator('button:has-text("Enregistrer")').click();
  await eventually(async () => assert.match(await ui.info.textContent(), /n’a pas pu être copiée/));
  assert.ok(!sent.includes('save'));
});
