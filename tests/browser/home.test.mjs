import assert from 'node:assert/strict';
import {base, copies, eventually, firstId, pixel, test} from './helper.mjs';

const film = (id, resume, extra) => ({id:String(id), title:'Scene ' + id, rating100:null, play_count:1, resume_time:resume,
  files:[{basename:id + '.mp4', duration:100}], paths:{screenshot:pixel}, ...extra});
const page1 = rows => ({data:{findScenes:{count:rows.length, scenes:rows}}});
const history = (resume, again) => ({EmberHistory:({variables}) => page1(variables.f.sort === 'last_played_at' ? resume : again)});
const row = kind => `.ember-history[data-history="${kind}"]`;

test('Continue watching and Watch again pick the right scenes', async open => {
  const page = await open({mock:history(
    [film(1, 40), film(2, 96), film(3, 0), film(4, 10, {files:[]}), film(5, 94.9, {title:''})],
    [film(6, 0, {rating100:80}), film(7, 0, {rating100:79}), film(8, 50, {rating100:100}), film(9, 0, {rating100:90, play_count:0}), film(10, 99, {rating100:90})])});
  const hrefs = kind => page.locator(row(kind) + ' a').evaluateAll(all => all.map(a => a.getAttribute('href')));
  await page.locator(row('again')).waitFor();
  assert.deepEqual(await hrefs('resume'), ['/scenes/1?t=40', '/scenes/5?t=94.9']);
  assert.deepEqual(await hrefs('again'), ['/scenes/6?t=0.01', '/scenes/10?t=0.01']);
  const first = page.locator(row('resume') + ' a').first();
  assert.equal(await first.locator('small').textContent(), 'Time left · 1:00');
  assert.equal(await first.locator('i').evaluate(n => n.style.width), '40%');
  assert.equal(await page.locator(row('resume') + ' a > span').last().textContent(), '5.mp4');
  assert.match(await page.locator(row('again') + ' small').last().textContent(), /4\.5\/5/);
});

test('history stops at 12 scenes, scrolls with arrows and speaks French', async open => {
  const page = await open({lang:'fr-FR', mock:history(Array.from({length:20}, (_, i) => film(i + 1, 40)), [])});
  await page.locator(row('resume')).waitFor();
  assert.equal(await page.locator(row('resume') + ' h3').textContent(), 'Reprendre la lecture');
  assert.equal(await page.locator(row('resume') + ' a').count(), 12);
  assert.equal(await page.locator(row('again')).count(), 0);
  const next = page.locator(row('resume') + ' button').last(), track = page.locator('.ember-history-track');
  await next.click();
  await eventually(async () => assert.ok(await track.evaluate(n => n.scrollLeft) > 0));
  await eventually(async () => assert.ok(await page.locator(row('resume') + ' button').first().isEnabled()));
});

test('no history: hidden by the setting, empty, or in error', async open => {
  const hidden = await open({settings:{hideHistory:true}, mock:history([film(1, 40)], [])});
  await hidden.waitForTimeout(400);
  assert.equal(await hidden.locator('.ember-history').count(), 0);
  assert.ok(!hidden.calls.some(c => c.name === 'EmberHistory'));
  const failing = await open({mock:{EmberHistory:({variables}) => variables.f.sort === 'rating' ? page1([film(2, 0, {rating100:100})]) : {errors:[{message:'simulated'}]}}});
  await failing.locator(row('again')).waitFor();
  assert.equal(await failing.locator(row('resume')).count(), 0);
});

test('a scene is resumed where it was left', async (open, t) => {
  const id = await firstId('scenes');
  if (!id) return t.skip('no scene in this library');
  const page = await open({mock:history([film(id, 2, {files:[{basename:'x', duration:7}]})], [])});
  await page.locator(row('resume') + ' a').click();
  await page.waitForURL(base + '/scenes/' + id + '?t=2');
});

test('history links open without reloading Stash, except in a new tab', async (open, t) => {
  const id = await firstId('scenes');
  if (!id) return t.skip('no scene in this library');
  const page = await open({mock:history([film(id, 2, {files:[{basename:'x', duration:7}]})], [])});
  const link = page.locator(row('resume') + ' a');
  await page.evaluate(() => { window.sameApp = true; });
  const [tab] = await Promise.all([page.context().waitForEvent('page'), link.click({modifiers:['ControlOrMeta']})]);
  await tab.close();
  assert.equal(new URL(page.url()).pathname, '/');
  await link.click();
  await page.waitForURL(base + '/scenes/' + id + '?t=2');
  await page.locator('.scene-player-container').waitFor();
  assert.equal(await page.evaluate(() => window.sameApp), true);
  await page.goBack();
  await link.waitFor();
});

const classes = {compactGrid:'ember-dense', plainHeaders:'ember-plain', hideSearch:'ember-no-search', reduceMotion:'ember-still'};
test('display settings switch their own class only', async open => {
  const on = page => page.evaluate(all => all.filter(c => document.documentElement.classList.contains(c)), Object.values(classes));
  assert.deepEqual(await on(await open()), []);
  for (const [setting, name] of Object.entries(classes)) {
    const page = await open({settings:{[setting]:true}});
    assert.deepEqual(await on(page), [name], setting);
  }
});

test('Compact grid shows five scenes per row instead of four', async (open, t) => {
  if (!await firstId('scenes')) return t.skip('no scene in this library');
  const perRow = async settings => {
    const page = await open({path:'/scenes', width:1600, settings, mock:{FindScenes:copies(12)}});
    await page.locator('.scene-card').last().waitFor();
    return page.locator('.scene-card').evaluateAll(all => all.filter(n => n.offsetTop === all[0].offsetTop).length);
  };
  assert.equal(await perRow({}), 4);
  assert.equal(await perRow({compactGrid:true}), 5);
});

test('a part of Ember that fails does not stop the others', async open => {
  // Only the shared covers watch 400 px around the screen.
  const page = await open({mock:history([film(1, 40)], []), init:() => {
    const Observer = window.IntersectionObserver;
    window.IntersectionObserver = function (run, options) {
      if (options?.rootMargin === '400px') throw Error('simulated');
      return new Observer(run, options);
    };
  }});
  await page.locator(row('resume')).waitFor();
});
