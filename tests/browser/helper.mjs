// Shared setup for the browser tests. See ../README.md.
import {execFile, execSync} from 'node:child_process';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {after, test as nodeTest} from 'node:test';
import {fileURLToPath} from 'node:url';

const repo = fileURLToPath(new URL('../../', import.meta.url));
export const base = process.env.STASH_URL ? new URL(process.env.STASH_URL).origin : null;
if (base && !/^(localhost|127(\.\d{1,3}){3}|\[::1\])$/.test(new URL(base).hostname))
  throw Error('STASH_URL must point to a disposable Stash on this machine, not ' + base);

// Playwright is not a repository dependency: use the local or the global copy.
function playwright() {
  const require = createRequire(import.meta.url);
  try { return require('playwright'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
  try { return require(join(execSync('npm root -g', {encoding:'utf8', stdio:['ignore','pipe','ignore']}).trim(), 'playwright')); }
  catch { throw Error('Playwright is missing. Install it once with: npm install -g playwright && playwright install chromium'); }
}

let browser;
const cleanups = [];
after(async () => {
  await browser?.close();
  for (const dir of cleanups) rmSync(dir, {recursive:true, force:true});
});

/** Same as node:test, but skipped without STASH_URL and closing every page it opened. */
export function test(name, options, fn) {
  if (!fn) [options, fn] = [{}, options];
  nodeTest(name, {timeout:30000, ...options, skip:base ? options.skip : 'STASH_URL is not set'}, async t => {
    const pages = [];
    try {
      await fn(async opts => { const page = await open(opts); pages.push(page); return page; }, t);
      for (const page of pages) if (page.crashes.length) throw Error('Uncaught page error: ' + page.crashes.join('\n'));
    } finally { for (const page of pages) await page.context().close(); }
  });
}

async function post(query, variables, operationName) {
  const response = await fetch(base + '/graphql', {method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({query, variables, operationName})});
  if (!response.ok) throw Error('Stash answered ' + response.status + '. The tests need an instance without a login.');
  return response.json();
}
/** Read only: the tests never write to Stash. */
export async function gql(query, variables) {
  if (/^\s*mutation/.test(query)) throw Error('Read only');
  const {data, errors} = await post(query, variables);
  if (errors) throw Error(JSON.stringify(errors));
  return data;
}
export async function firstId(kind) {
  const field = 'find' + kind[0].toUpperCase() + kind.slice(1);
  return (await gql(`{r:${field}(filter:{per_page:1}){${kind}{id}}}`)).r[kind][0]?.id;
}

/** Runs the repository's artwork.py on its own temporary database. */
export function artworkServer() {
  const root = mkdtempSync(join(tmpdir(), 'ember-test-')), dir = join(root, 'stash-ember');
  cleanups.push(root);
  mkdirSync(dir);
  copyFileSync(join(repo, 'artwork.py'), join(dir, 'artwork.py'));
  const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  return args => new Promise((resolve, reject) => {
    execFile(python, [join(dir, 'artwork.py')], {maxBuffer:64e6}, (error, out) => {
      if (error) return reject(error);
      const result = JSON.parse(out);
      resolve(result.error ? {errors:[{message:result.error}]} : {data:{runPluginOperation:result.output}});
    }).stdin.end(JSON.stringify({args}));
  });
}

/** Answers FindScenes with n copies of one scene of the library, numbered from 900001. */
export const copies = (n, change = () => ({})) => async request => {
  const answer = await request.real({filter:{per_page:1}, scene_filter:{}, scene_ids:undefined});
  const [model] = answer.data.findScenes.scenes;
  answer.data.findScenes.count = n;
  answer.data.findScenes.scenes = Array.from({length:n}, (_, i) => ({...model, id:String(900001 + i), title:'Copy ' + (i + 1), ...change(i)}));
  return answer;
};
export const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/**
 * Opens a page of the real Stash with this working tree's Ember.js and Ember.css.
 * lang, settings, menuItems: simulated Stash configuration.
 * plugins: {id:source} of fake companion plugins; the installed ones are left out.
 * mock: {OperationName: async request => ({data}|{errors})}, request = {variables, real(changedVariables)}.
 * Mutations never reach Stash: artwork goes to `art`, any other one gets a dummy answer.
 * page.calls lists every GraphQL operation as {name, variables, mutation}.
 */
async function open({path = '/', width = 1440, height = 900, lang = 'en-US', settings = {}, menuItems, plugins = {},
  mock = {}, art, init, ready = '.top-nav .ember-search', context:contextOptions} = {}) {
  browser ??= await playwright().chromium.launch();
  const context = await browser.newContext({viewport:{width, height}, locale:lang, serviceWorkers:'block', ...contextOptions});
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.calls = [];
  page.crashes = [];
  // Stash's own player throws when its page is left while the video loads, with or without Ember.
  const player = /\/assets\/ScenePlayer-|play\(\) request was interrupted/;
  page.on('pageerror', e => { if (!player.test(e.stack + e.message)) page.crashes.push(e.message); });
  art ??= artworkServer();
  let ui;
  await context.route(url => url.origin !== base, route => route.abort());
  await context.route(url => url.pathname.startsWith('/plugin/'), route => {
    const [, id, type] = new URL(route.request().url()).pathname.match(/^\/plugin\/([^/]+)\/(\w+)/) || [];
    if (id === 'stash-ember' && type === 'javascript') return route.fulfill({contentType:'text/javascript', body:readFileSync(join(repo, 'Ember.js'))});
    if (id === 'stash-ember' && type === 'css') return route.fulfill({contentType:'text/css', body:readFileSync(join(repo, 'Ember.css'))});
    if (Object.hasOwn(plugins, id)) return route.fulfill({contentType:'text/javascript', body:plugins[id]});
    return route.abort();
  });
  await context.route(base + '/graphql', async route => {
    if (route.request().method() !== 'POST') return route.continue();
    const {query, variables = {}, operationName} = route.request().postDataJSON();
    const [, kind, given] = query.match(/(query|mutation|subscription)\s*(\w*)/) || [];
    const name = operationName || given, mutation = kind === 'mutation';
    page.calls.push({name, variables, mutation});
    const real = (changes = {}) => post(query, {...variables, ...changes}, operationName);
    let answer;
    if (mock[name]) answer = await mock[name]({variables, real});
    // Stash's Home saves its default rows. Its cache keeps the answer: a dummy one would bring the release notes back over the page.
    else if (name === 'ConfigureUI') answer = {data:{configureUI:ui = {...ui, ...variables.input, ...variables.partial}}};
    else if (mutation) answer = variables.args && query.includes('runPluginOperation') ? await art(variables.args)
      : {data:{[query.match(/\{\s*(\w+)/)[1]]:true}};
    else answer = await real();
    if (name === 'Configuration') {
      const config = answer.data.configuration;
      config.interface.language = lang;
      if (menuItems) config.interface.menuItems = menuItems;
      config.plugins = {'stash-ember':settings};
      config.ui = ui ??= {...config.ui, lastNoteSeen:99999999};
    }
    if (name === 'Plugins') {
      const own = answer.data.plugins.find(p => p.id === 'stash-ember' && p.enabled);
      if (!own) throw Error('Install and enable Stash Ember on ' + base);
      answer.data.plugins = [...Object.keys(plugins).map(id => ({...own, id, name:id,
        paths:{...own.paths, javascript:[base + '/plugin/' + id + '/javascript'], css:[]}})), own];
    }
    await route.fulfill({json:answer}).catch(() => {});
  });
  if (init) await page.addInitScript(init);
  await page.goto(base + path, {waitUntil:'commit'});
  await page.waitForSelector(ready, {state:'attached'});
  await page.waitForFunction(() => document.documentElement.dataset.emberLocale);
  return page;
}

/** Retries an assertion until it passes, for states without a DOM event to wait on. */
export async function eventually(check, timeout = 5000) {
  for (const end = Date.now() + timeout;;) {
    try { return await check(); } catch (e) { if (Date.now() > end) throw e; }
    await new Promise(resolve => setTimeout(resolve, 40));
  }
}
