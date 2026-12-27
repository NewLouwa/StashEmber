import assert from 'node:assert/strict';
import {base, copies, eventually, firstId, pixel, test} from './helper.mjs';

const id = base && await firstId('scenes');
const studio = {id:'7001', name:'Fake <b>studio</b>', image_path:pixel};
const tags = Array.from({length:7}, (_, i) => ({id:String(8001 + i), name:'Fake tag ' + (i + 1)}));

/** The watch page of a real scene, with simulated studio, performers, tags and recommendations. */
async function watch(open, {scene = {}, others = 0, ...options} = {}) {
  const page = await open({path:'/scenes/' + id, ready:'.scene-player-container', ...options, mock:{
    async FindScene({real}) {
      const answer = await real(), found = answer.data.findScene;
      const [tag] = found.tags;
      Object.assign(found, {
        studio:{...found.studio, parent_studio:null, stash_ids:[], aliases:[], tags:[], __typename:'Studio', ...studio},
        performers:[], tags:tags.map(t => ({...tag, __typename:'Tag', ...t}))}, scene);
      return answer;
    },
    FindScenes:copies(others),
    ...options.mock
  }});
  return page;
}
const watchTest = (name, options, fn) => {
  if (!fn) [options, fn] = [{}, options];
  test(name, options, (open, t) => id ? fn(open, t) : t.skip('no scene in this library'));
};
const actions = '.ember-watch-actions', share = actions + ' button:has-text("Share")', timeline = '.ember-scrub';
async function toolsVisible(page) {
  await page.locator(share).waitFor();
  await page.locator('.ember-category-list a').first().waitFor();
  assert.equal(await page.locator(actions).count(), 1);
}
const discovery = body => ({discovery:`window.StashDiscovery={version:1,claimScenePage(id){(window.claims??=[]).push(id);return()=>window.claims.pop()},
  async getSceneRecommendations(id){${body}}};dispatchEvent(new Event('stash-discovery:ready'))`});
const picks = (similar, forYou) => { const list = (from, n) => JSON.stringify(Array.from({length:n}, (_, i) => ({id:String(from + i)})));
  return `return {sceneId:String(id),similar:${list(900001, similar)},forYou:${list(900001 + similar, forYou)}}`; };

watchTest('actions, categories and shelves with videos of the same studio', async open => {
  const page = await watch(open, {others:9});
  await toolsVisible(page);
  assert.equal(await page.locator('.ember-rail > a').count(), 2);
  assert.equal(await page.locator('.ember-more > a').count(), 6);
  assert.equal(await page.locator('.ember-rail h5').textContent(), 'Same studio');
  const link = page.locator(actions + ' > a');
  assert.equal(await link.getAttribute('href'), '/studios/7001');
  assert.equal(await link.locator('span').textContent(), studio.name);
  const names = page.locator('.ember-category-list a');
  assert.deepEqual(await names.allTextContents(), tags.slice(0, 5).map(t => t.name));
  assert.match(await names.first().getAttribute('href'), /8001/);
  await page.locator('.ember-category-list button', {hasText:'+2'}).click();
  assert.equal(await names.count(), 7);
  await page.locator('.ember-category-list button', {hasText:'Less'}).click();
  assert.equal(await names.count(), 5);
});

watchTest('actions stay without recommendation, studio or performer', async open => {
  for (const scene of [{}, {studio:null}]) {
    const page = await watch(open, {scene});
    await toolsVisible(page);
    assert.equal(await page.locator('.ember-shelf').count(), 0);
    assert.equal(await page.locator(actions + ' > a').count(), scene.studio === null ? 0 : 1);
  }
});

watchTest('a video without category shows no category list', async open => {
  const page = await watch(open, {scene:{tags:[]}});
  await page.locator(share).waitFor();
  assert.equal(await page.locator('.ember-category-list').count(), 0);
});

watchTest('French labels', async open => {
  const page = await watch(open, {lang:'fr-FR', others:9});
  await page.locator(actions + ' button:has-text("Partager")').waitFor();
  assert.equal(await page.locator(timeline).textContent(), 'Chronologie');
  assert.equal(await page.locator('.ember-rail h5').textContent(), 'Du même studio');
  await page.locator('.ember-info-toggle:has-text("Informations de la vidéo")').waitFor();
});

watchTest('Share copies the plain link', async open => {
  const page = await watch(open, {init:() => {
    Object.defineProperty(navigator, 'share', {value:undefined});
    Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text => { window.copied = text; }}});
  }});
  await page.locator(share).click();
  await page.locator(actions + ' button:has-text("Link copied")').waitFor();
  assert.equal(await page.evaluate(() => window.copied), base + '/scenes/' + id);
});

watchTest('Share uses the system sheet, and shows the link when copying is refused', async open => {
  const sheet = await watch(open, {init:() => Object.defineProperty(navigator, 'share', {value:async data => { window.shared = data; }})});
  await sheet.locator(share).click();
  assert.equal(await sheet.evaluate(() => window.shared.url), base + '/scenes/' + id);
  // Plain http on a local network has no clipboard API: Ember copies through a field, unless that is refused too.
  const plain = await watch(open, {init:() => {
    Object.defineProperty(navigator, 'share', {value:undefined});
    Object.defineProperty(navigator, 'clipboard', {value:undefined});
    document.execCommand = () => false;
    window.prompt = (text, url) => { window.asked = url; };
  }});
  await plain.locator(share).click();
  assert.equal(await plain.evaluate(() => window.asked), base + '/scenes/' + id);
});

watchTest('Timeline shows and hides the scrubber', async (open, t) => {
  const page = await watch(open);
  await toolsVisible(page);
  if (!await page.locator('.scrubber-wrapper').waitFor({state:'attached', timeout:3000}).then(() => true, () => false))
    return t.skip('the first scene has no sprite');
  const scrubber = page.locator('.scrubber-wrapper');
  assert.ok(!await scrubber.isVisible());
  for (const on of [true, false]) {
    await page.locator(timeline).click();
    assert.equal(await page.locator(timeline).getAttribute('aria-pressed'), String(on));
    assert.equal(await scrubber.isVisible(), on);
  }
});

watchTest('video information folds the native tabs', async open => {
  const page = await watch(open);
  const toggle = page.locator('.ember-info-toggle'), panel = page.locator('.scene-tabs > .tab-content');
  await toggle.waitFor();
  assert.ok(!await panel.isVisible());
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  assert.ok(await panel.isVisible());
  assert.equal(await toggle.getAttribute('aria-controls'), await panel.getAttribute('id'));
});

watchTest('Discovery: both sections, similar only, nothing, error', async open => {
  const sections = page => page.locator('[data-discovery-section]').evaluateAll(all =>
    all.map(n => n.dataset.discoverySection + ':' + n.querySelectorAll('a').length));
  for (const [body, others, expected] of [[picks(3, 2), 5, ['similar:3', 'forYou:2']], [picks(3, 0), 3, ['similar:3']], [picks(0, 0), 0, []]]) {
    const page = await watch(open, {others, plugins:discovery(body)});
    await eventually(async () => assert.deepEqual(await sections(page), expected));
    await toolsVisible(page);
    assert.deepEqual(await page.evaluate(() => window.claims), [id]);
  }
  const failed = await watch(open, {others:9, plugins:discovery('throw Error()')});
  await failed.locator('.ember-rail h5:has-text("Same studio")').waitFor();
  await toolsVisible(failed);
  assert.deepEqual(await failed.evaluate(() => window.claims), []);
});

watchTest('a scene query error keeps the actions and offers a retry', async open => {
  const page = await watch(open, {plugins:discovery(picks(1, 1)), mock:{FindScenes:() => ({errors:[{message:'simulated'}]})}});
  await page.locator('button:has-text("Retry")').waitFor();
  await toolsVisible(page);
});

watchTest('Movies Toolkit queue replaces the recommendations', async open => {
  const queue = {gid:'9001', name:'Fake movie', ids:[id, '900002'], items:[{id, title:'One', duration:65}, {id:'900002', title:'Two', duration:5}]};
  const page = await watch(open, {others:9, plugins:{MoviesToolkit:'window.sent=[];addEventListener("movies:queue-command",e=>sent.push(e.detail))'},
    init:`sessionStorage.setItem('moviesQueue', ${JSON.stringify(JSON.stringify(queue))})`,
    mock:{EmberMovie:() => ({data:{findGroup:{id:'9001', name:'Fake movie', studio:null, tags:[], scenes:[]}}})}});
  const parts = page.locator('.ember-parts > a');
  await eventually(async () => assert.deepEqual(await parts.locator('> span').allTextContents(), ['One', 'Two']));
  assert.equal(await parts.first().getAttribute('aria-current'), 'step');
  assert.equal(await page.locator('.ember-film small').first().textContent(), 'Scene 1 / 2');
  assert.equal(await parts.first().locator('time').textContent(), '1:05');
  await toolsVisible(page);
  await parts.last().click();
  await page.locator('button:has-text("Exit movie")').click();
  assert.deepEqual(await page.evaluate(() => window.sent.map(x => ({...x}))), [{action:'play', id:'900002'}, {action:'stop', id:undefined}]);
});

watchTest('hover previews play unless motion is reduced', async open => {
  for (const [settings, reducedMotion, expected] of [[{}, 'no-preference', 1], [{reduceMotion:true}, 'no-preference', 0], [{}, 'reduce', 0]]) {
    const page = await watch(open, {others:3, settings, context:{reducedMotion}});
    await page.locator('.ember-shelf a').first().hover();
    await page.waitForTimeout(400);
    assert.equal(await page.locator('.ember-hover-preview').count(), expected);
  }
});

watchTest('the native player layout is left alone', async open => {
  const page = await watch(open, {others:9, settings:{nativeWatch:true}});
  await page.locator('.scene-tabs .tab-content').waitFor();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.ember-watch-actions, .ember-shelf, .ember-rail, .ember-info-toggle, .ember-info-layout').count(), 0);
  const [info, player] = await Promise.all(['.scene-tabs', '.scene-player-container'].map(s => page.locator(s).boundingBox()));
  assert.ok(info.x < player.x, 'Stash shows the details on the left');
});
