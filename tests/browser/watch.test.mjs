import assert from 'node:assert/strict';
import {base, copies, eventually, firstId, gql, pixel, test} from './helper.mjs';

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

watchTest('Share copies over plain HTTP, then gets its label back', async open => {
  const page = await watch(open, {init:() => {
    Object.defineProperty(navigator, 'share', {value:undefined});
    Object.defineProperty(navigator, 'clipboard', {value:undefined});
    document.execCommand = name => { window.copied = [name, getSelection().toString() || document.activeElement.value]; return true; };
    window.prompt = () => { window.asked = true; };
  }});
  await page.locator(share).click();
  await page.locator(actions + ' button:has-text("Link copied")').waitFor();
  assert.deepEqual(await page.evaluate(() => window.copied), ['copy', base + '/scenes/' + id]);
  assert.ok(!await page.evaluate(() => window.asked));
  await page.locator(share).waitFor({timeout:4000});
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

watchTest('tab shortcuts open the video information', async open => {
  for (const [key, tab] of [['e', 'scene-edit-panel'], ['a', 'scene-details-panel']]) {
    const page = await watch(open), panel = page.locator('.scene-tabs > .tab-content');
    await page.locator('.ember-info-toggle').waitFor();
    assert.ok(!await panel.isVisible());
    await page.keyboard.press(key);
    await panel.waitFor({timeout:2000});
    assert.equal(await page.locator('.scene-tabs .nav-link.active').getAttribute('data-rb-event-key'), tab);
  }
});

watchTest('the information stays open on the next video, opened without a reload', async (open, t) => {
  const other = (await gql('{findScenes(filter:{per_page:2}){scenes{id}}}')).findScenes.scenes.find(s => s.id !== id)?.id;
  if (!other) return t.skip('only one scene in this library');
  const page = await watch(open, {mock:{FindScenes:async ({real}) => {
    const answer = await real({filter:{per_page:2}, scene_filter:{}, scene_ids:undefined}), found = answer.data.findScenes;
    found.scenes = found.scenes.filter(s => s.id === other);
    return answer;
  }}});
  await page.locator('.ember-info-toggle').click();
  await page.evaluate(() => { window.sameApp = true; });
  await page.locator(`.ember-rail a[href="/scenes/${other}"]`).click();
  await page.waitForURL(base + '/scenes/' + other);
  await page.locator('.ember-info-toggle[aria-expanded=true]').waitFor();
  assert.ok(await page.locator('.scene-tabs > .tab-content').isVisible());
  assert.equal(await page.evaluate(() => window.sameApp), true);
});

watchTest('durations over an hour show hours', async open => {
  const page = await watch(open, {mock:{FindScenes:copies(3, i => ({files:[{__typename:'VideoFile', id:String(900001 + i), path:'/x.mp4', size:1, mod_time:'2024-01-01T00:00:00Z',
    duration:[7325.9, 3600, 599][i], video_codec:'h264', audio_codec:'aac', width:640, height:360, frame_rate:25, bit_rate:1, fingerprints:[]}]}))}});
  await page.locator('.ember-more time').waitFor();
  assert.deepEqual(await page.locator('.ember-shelf time').allTextContents(), ['2:02:05', '1:00:00', '9:59']);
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

// Stash refuses the whole list when one of its videos was deleted.
const deleted = request => request.variables.scene_ids?.length ? {errors:[{message:'scene with id 900002 not found'}]} : copies(9)(request);
const saved = JSON.stringify({index:0, shelves:{mixed:{ids:['900001', '900002']}}});
for (const [source, options] of Object.entries({
  'its Home':{plugins:{discovery:''}, init:`sessionStorage.setItem('stash-discovery.v1:/:home', ${JSON.stringify(saved)})`},
  'its recommendations':{plugins:discovery(picks(1, 1))}
})) watchTest(`a deleted video in Discovery leaves other suggestions: ${source}`, async open => {
  const page = await watch(open, {...options, mock:{FindScenes:deleted}});
  await page.locator('.ember-rail h5:has-text("Same studio")').waitFor();
  assert.equal(await page.locator('.ember-shelf a').count(), 8);
  assert.ok(page.calls.some(c => c.name === 'FindScenes' && c.variables.scene_ids?.length), 'the choice of Discovery was not tried');
  await toolsVisible(page);
});

watchTest('malformed Discovery answers never take the page down', async open => {
  for (const body of ['return null', 'return {sceneId:String(id)}', 
    'return {sceneId:String(id),similar:[null,{},{id:"x"}]}']) {
    const page = await watch(open, {others:9, plugins:discovery(body)});
    await toolsVisible(page);
  }
  const page = await watch(open, {others:2, plugins:discovery('return {sceneId:String(id),similar:[null,{id:900001},{id:"x"}],forYou:null}')});
  await page.locator('[data-discovery-section=similar] a').waitFor();
  await toolsVisible(page);
});

watchTest('a malformed movie queue is ignored', async open => {
  const good = {gid:'9001', name:'Fake movie', ids:[id]};
  for (const queue of ['{', ...[{...good, items:[null]}, {...good, items:[{id, title:{}}]}, {...good, name:{}}].map(q => JSON.stringify(q))]) {
    const page = await watch(open, {others:9, plugins:{MoviesToolkit:''}, init:`sessionStorage.setItem('moviesQueue', ${JSON.stringify(queue)})`});
    await toolsVisible(page);
    assert.equal(await page.locator('.ember-film').count(), 0, queue);
    await page.locator('.ember-rail h5:has-text("Same studio")').waitFor();
  }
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

watchTest('the full screen button stays inside the player beside the related videos', async open => {
  for (const width of [1000, 1100, 1199]) {
    const page = await watch(open, {others:9, width});
    await page.locator('.ember-rail > a').first().waitFor();
    const button = page.locator('.vjs-fullscreen-control'), player = page.locator('.video-js').first();
    await button.waitFor({state:'attached'});
    await eventually(async () => {
      const [b, p] = await Promise.all([button, player].map(n => n.evaluate(e => e.getBoundingClientRect().toJSON())));
      assert.ok(b.width > 0 && b.right <= p.right + 1, `${width}: the button ends at ${b.right}, the player at ${p.right}`);
    });
  }
});

watchTest('a video left while playing does not make the next one look like it plays', async (open, t) => {
  const page = await watch(open, {mock:{FindScenes:async ({real}) => {
    const answer = await real({filter:{per_page:3}, scene_filter:{}, scene_ids:undefined}), found = answer.data.findScenes;
    found.scenes = found.scenes.filter(s => s.id !== id);
    return answer;
  }}});
  const link = page.locator('.ember-rail > a').first();
  if (!await link.waitFor().then(() => true, () => false)) return t.skip('only one scene in this library');
  const player = page.locator('.VideoPlayer .video-js');
  if (!await player.evaluate(n => n.player.play().then(() => true, () => false))) return t.skip('this browser cannot play the first scene');
  await page.waitForSelector('.VideoPlayer .video-js.vjs-playing');
  const next = await link.getAttribute('href');
  await link.click();
  await page.waitForURL(base + next);
  await page.waitForTimeout(1500);
  assert.deepEqual(await player.evaluate(n => [n.querySelector('video').paused, n.classList.contains('vjs-playing')]), [true, false]);
});

test('the queue shortcut opens the video information again', async (open, t) => {
  if (!id) return t.skip('no scene in this library');
  const page = await open({path:'/scenes'});
  await page.locator('.scene-card a.scene-card-link').first().click();
  const toggle = page.locator('.ember-info-toggle'), panel = page.locator('.scene-tabs > .tab-content');
  await toggle.waitFor();
  for (const again of [false, true]) {
    await page.keyboard.press('q');
    await panel.waitFor({timeout:2000});
    assert.equal(await page.locator('.scene-tabs .nav-link.active').getAttribute('data-rb-event-key'), 'scene-queue-panel');
    if (!again) await toggle.click();
    if (!again) assert.ok(!await panel.isVisible());
  }
});

watchTest('a vertical video opens with its top and its controls on screen', async open => {
  const portrait = async ({real}) => {
    const answer = await real();
    for (const file of answer.data.findScene.files) Object.assign(file, {width:720, height:1280});
    return answer;
  };
  for (const [width, height, nativeWatch] of [[1440, 900], [1280, 720], [768, 1024], [1440, 900, true]]) {
    const page = await watch(open, {others:9, width, height, settings:{nativeWatch}, mock:{FindScene:portrait}});
    await page.locator('.VideoPlayer.portrait .vjs-control-bar').waitFor({state:'attached'});
    await page.waitForTimeout(600);
    const box = selector => page.locator(selector).first().evaluate(n => n.getBoundingClientRect().toJSON());
    const [bar, player, controls] = [await box('.top-nav'), await box('.VideoPlayer .video-js'), await box('.vjs-control-bar')];
    const at = `${width}x${height}${nativeWatch ? ' native' : ''}`;
    assert.ok(player.top >= bar.bottom - 1, `${at}: the video starts at ${player.top}, the bar ends at ${bar.bottom}`);
    assert.ok(controls.bottom <= height + 1, `${at}: the controls end at ${controls.bottom}`);
  }
});

test('Play all on a performer page plays every video, with next and previous', async (open, t) => {
  const {findPerformers:{performers:[who]}} = await gql('{findPerformers(filter:{per_page:1,sort:"scenes_count",direction:DESC}){performers{id name scene_count}}}');
  if (!(who?.scene_count > 2)) return t.skip('no performer with three videos in this library');
  const {findScenes:{scenes}} = await gql('query($f:SceneFilterType){findScenes(scene_filter:$f,filter:{per_page:3,sort:"date",direction:DESC}){scenes{id}}}',
    {f:{performers:{value:[who.id], modifier:'INCLUDES_ALL'}}});
  const page = await open({path:'/performers/' + who.id, init:() => {
    sessionStorage.setItem('moviesQueue', JSON.stringify({gid:'1', name:'Old movie', ids:['1']}));
  }});
  await page.locator('.ember-play-all').click();
  const current = page.locator('.ember-parts [aria-current]'), header = page.locator('.ember-film header'), player = page.locator('.VideoPlayer .video-js');
  const at = async n => {
    await page.waitForURL(url => url.pathname === '/scenes/' + scenes[n - 1].id);
    await eventually(async () => assert.equal(await header.locator('small').textContent(), `Video ${n} / ${who.scene_count}`));
    assert.equal(await current.count(), 1);
  };
  await at(1);
  assert.equal(await header.locator('a').textContent(), who.name);
  assert.equal(await page.evaluate(() => sessionStorage.getItem('moviesQueue')), null);
  const press = name => page.locator(`.vjs-control-bar .vjs-icon-${name}-item`).evaluate(n => n.click());
  const button = name => page.locator(actions + ' button', {hasText:name});
  assert.ok(await button('Previous').isDisabled());
  await press('next');
  await at(2);
  await button('Previous').click();
  await at(1);
  await button('Next').click();
  await at(2);
  await player.evaluate(n => n.player.trigger('ended'));
  await at(3);
  await press('previous');
  await at(2);
  await page.reload();
  await at(2);
  await page.locator('.ember-parts a').first().click();
  await at(1);
  await header.locator('button').click();
  await header.waitFor({state:'detached'});
  assert.equal(new URL(page.url()).search, '');
  await player.evaluate(n => n.player.trigger('ended'));
  await page.waitForTimeout(500);
  assert.equal(new URL(page.url()).pathname, '/scenes/' + scenes[0].id);
});

test('Play all only shows for a performer with a video file', async open => {
  const {findPerformers:{performers:[who]}} = await gql('{findPerformers(filter:{per_page:1}){performers{id}}}');
  if (!who) return;
  const page = await open({path:'/performers/' + who.id, mock:{EmberProfile:async ({real}) => {
    const answer = await real();
    answer.data.findScenes.scenes = [];
    return answer;
  }}});
  await page.locator('.ember-metrics strong').first().waitFor();
  assert.equal(await page.locator('.ember-play-all').count(), 0);
});
