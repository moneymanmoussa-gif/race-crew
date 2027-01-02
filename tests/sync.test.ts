// Two people, each with a copy of the project, and a folder standing in for GitHub
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

const HOOK = join(__dirname, '../.claude/hooks/sync.mjs'), SETTINGS = join(__dirname, '../.claude/settings.json');
const box = mkdtempSync(join(tmpdir(), 'sync-test-'));
after(() => rmSync(box, { recursive: true, force: true }));
writeFileSync(join(box, 'gitconfig'), '[user]\n\tname = Test\n\temail = test@example.com\n[init]\n\tdefaultBranch = main\n[advice]\n\tdetachedHead = false\n');
const env = { ...process.env, GIT_CONFIG_GLOBAL: join(box, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', RACE_CREW_SYNC: '' };

let n = 0;
function world() {
  const at = join(box, `my world ${++n}`), github = join(at, 'github.git');
  mkdirSync(at);
  const run = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  run(at, 'init', '-q', '--bare', '-b', 'main', github);
  const person = (name: string) => {
    const dir = join(at, name);
    run(at, 'clone', '-q', github, dir);
    const put = (file: string, text: string) => { mkdirSync(join(dir, file, '..'), { recursive: true }); writeFileSync(join(dir, file), text); };
    const hook = (mode: string, input: object = {}, more: object = {}) => {
      const r = spawnSync('node', [join(dir, '.claude/hooks/sync.mjs'), mode], { cwd: dir, env: { ...env, ...more }, encoding: 'utf8', input: JSON.stringify(input) });
      assert.equal(r.status, 0, r.stderr); assert.equal(r.stderr, '');
      const out = ['start', 'news', 'save'].includes(mode) ? (r.stdout ? JSON.parse(r.stdout) : {}) : { text: r.stdout };
      return { block: out.decision === 'block' ? out.reason as string : '', person: (out.systemMessage ?? '') as string, claude: (out.hookSpecificOutput?.additionalContext ?? '') as string, event: out.hookSpecificOutput?.hookEventName, text: out.text ?? '' };
    };
    return { dir, put, hook, git: (...args: string[]) => run(dir, ...args), commit: (file: string, text: string, message: string) => { put(file, text); run(dir, 'add', '-A'); run(dir, 'commit', '-q', '-m', message); } };
  };
  const seed = person('seed');
  cpSync(HOOK, (mkdirSync(join(seed.dir, '.claude/hooks'), { recursive: true }), join(seed.dir, '.claude/hooks/sync.mjs')));
  seed.commit('app.ts', 'one\n', 'First version'); seed.git('push', '-q', 'origin', 'HEAD:main');
  const remote = (...args: string[]) => run(github, ...args);
  return { at, github, me: person('me'), nate: person('nate'), remote, branches: () => remote('for-each-ref', '--format=%(refname:short)', 'refs/heads').split('\n') };
}
/** Made here so that no file holds something that looks like a key */
const key = (...parts: string[]) => parts.join('');

test('work on my own branch is saved and uploaded, and main is left alone', () => {
  const { me, remote, branches } = world(), main = remote('rev-parse', 'main');
  me.git('switch', '-q', '-c', 'faster-map'); me.put('map.ts', 'new\n'); me.put('app.ts', 'two\n');
  const first = me.hook('save');
  assert.match(first.person, /now being saved to GitHub, on the branch "faster-map"/); assert.equal(first.block, '');
  assert.equal(remote('show', 'faster-map:map.ts'), 'new'); assert.equal(remote('show', 'faster-map:app.ts'), 'two');
  assert.equal(remote('log', '-1', '--format=%s', 'faster-map'), 'Auto sync: save work on faster-map');
  // Quiet after that, and Claude's own commits go up too
  me.commit('map.ts', 'newer\n', 'Speed up the map');
  assert.deepEqual([me.hook('save').person, remote('log', '-1', '--format=%s', 'faster-map')], ['', 'Speed up the map']);
  const at = remote('rev-parse', 'faster-map'); me.hook('save'); assert.equal(remote('rev-parse', 'faster-map'), at, 'nothing new, nothing sent');
  assert.equal(remote('rev-parse', 'main'), main); assert.deepEqual(branches(), ['faster-map', 'main']);
});

test('work on main is never uploaded: Claude is asked once to move it, then the person is told', () => {
  const { me, remote, branches } = world(), main = remote('rev-parse', 'main');
  assert.deepEqual(Object.values(me.hook('save')).filter(Boolean), [], 'nothing to say when nothing changed');
  me.put('app.ts', 'two\n');
  assert.match(me.hook('save').block, /git switch -c/);
  const second = me.hook('save', { stop_hook_active: true }); assert.equal(second.block, ''); assert.match(second.person, /not saved to GitHub yet/);
  assert.equal(me.hook('save').block, '', 'not asked again in the next reply');
  me.git('commit', '-qam', 'On main by mistake'); assert.equal(me.hook('save', { stop_hook_active: true }).block, '');
  assert.equal(remote('rev-parse', 'main'), main); assert.deepEqual(branches(), ['main']);
  // Moved to a branch, it goes up
  me.git('switch', '-q', '-c', 'moved'); me.hook('save'); assert.equal(remote('show', 'moved:app.ts'), 'two');
});

test('keys and passwords never leave the computer, and are never repeated', () => {
  const jwt = (role: string) => [{ alg: 'HS256', typ: 'JWT' }, { role, iss: 'supabase' }].map((x) => Buffer.from(JSON.stringify(x)).toString('base64url')).concat('c2lnbmF0dXJl').join('.');
  const bad: [string, string][] = [
    ['src/a.ts', `const k = '${key('sb_sec', 'ret_', 'abcdefghij0123456789')}'`], ['src/b.ts', jwt('service_role')], ['notes.md', key('-----BEGIN ', 'PRIVATE KEY-----')],
    ['c.ts', key('ghp', '_', 'a1B2'.repeat(9))], ['d.ts', key('sk-', 'ant-', 'api03-', 'x'.repeat(30))], ['e.json', key('{"pass', 'word": "', 'hunter2hunter2"}')],
    ['f.txt', key('postgres', '://admin:', 'longpassword1', '@db.example.com')], ['.env.production', 'A=1'], ['certs/AuthKey_1.p8', 'x'], ['deep/.env', 'B=2'],
    // The services this app uses, and ways people write a key down
    ['supabase.md', key('sbp', '_', 'a1b2c3d4'.repeat(5))], ['g.txt', key('GOC', 'SPX-', 'a1B2'.repeat(7))], ['h.txt', key('wh', 'sec_', 'a1B2'.repeat(8))], ['.npmrc', key('//registry.npmjs.org/:_auth', 'Token=npm', '_', 'a1B2'.repeat(9))],
    ['strava.txt', key('STRAVA_CLIENT_', 'SECRET=', 'a1b2c3d4'.repeat(5))], ['expo.sh', key('export EXPO_', 'TOKEN=', 'a1B2c3D4'.repeat(5))], ['i.sh', key('curl -H "Authorization: Bea', 'rer ', 'a1B2c3D4'.repeat(5), '"')],
    ['j.yml', key('pass', 'word: ', 'hunter2hunter2')], ['k.yml', key('  pass', 'word: ', 'correcthorsebattery')], ['l.ts', key('const x = { pass', "word: '", "correcthorsebattery' }")], ['m.ts', key('// STRAVA_CLIENT_', 'SECRET=', 'a1b2c3d4'.repeat(5))],
    ['n.txt', key('https', '://me:', 'longpassword1', '@git.example.com')], ['o.txt', jwt('authenticated')], ['q.md', key('++ sb_sec', 'ret_', 'abcdefghij0123456789')], ['.netrc', 'x'], ['r.yml', key('pass', 'word: ', '$ecretlongpassword1')],
  ];
  const { me, branches } = world();
  me.git('switch', '-q', '-c', 'keys');
  for (const [file, text] of bad) {
    me.hook('start'); me.put(file, `${text}\n`);
    const { block } = me.hook('save');
    assert.match(block, /Nothing was committed, because there seems to be/, file); assert.ok(block.includes(file), `${file} is named`);
    if (text.length > 20) assert.ok(!block.includes(text.slice(-18, -4)), 'the key itself is not repeated');
    assert.equal(me.git('log', '--oneline', 'origin/main..HEAD'), ''); assert.equal(me.git('diff', '--cached', '--name-only'), '', 'nothing is left half added');
    rmSync(join(me.dir, file));
  }
  assert.deepEqual(branches(), ['main']);
  // What is meant to be public is fine
  me.put('eas.json', `{"key":"sb_publishable_abcdefghij0123456789","old":"${jwt('anon')}"}\n`); me.put('.env.example', 'KEY=\n'); me.put('form.ts', 'const password = usePassword(); // "password": string\n');
  me.put('sign-in.ts', 'const token = session.access_token, secret: string = oauth2ClientSecretFromStore123(); const f = (token: string) => token === other;\nfetch(url, { headers: { Authorization: `Bearer ${token}` } });\n');
  me.put('how-to.md', 'STRAVA_CLIENT_SECRET=<your secret>\nEXPO_TOKEN=your-token-goes-here-1234\nPASSWORD=$DB_PASSWORD_2026\nPassword: at least eight letters\nToken: 2026-12-30\npostgres://postgres:password@localhost:5432/db\n');
  me.put('build.yml', 'token: ${{ secrets.EXPO_TOKEN_123456 }}\nEXPO_PUBLIC_SUPABASE_KEY: sb_publishable_abcdefghij0123456789\n');
  me.hook('start'); assert.equal(me.hook('save').block, ''); assert.ok(branches().includes('keys'));
});

test('a key that one commit adds and the next removes is still caught', () => {
  const { me, branches } = world();
  me.git('switch', '-q', '-c', 'oops');
  me.commit('a.ts', key('sb_sec', 'ret_', 'abcdefghij0123456789\n'), 'Add'); me.commit('a.ts', 'clean\n', 'Remove');
  assert.match(me.hook('save').block, /Taking it out in a new commit is not enough/); assert.deepEqual(branches(), ['main']);
  me.git('reset', '-q', '--soft', 'origin/main'); me.git('commit', '-q', '-m', 'Clean'); me.hook('save'); assert.ok(branches().includes('oops'));
});

test('what could not be checked for keys is not uploaded', () => {
  // A git that gives up on printing changes, as it does when there are hundreds of megabytes of them
  const { at, me, branches } = world(), bin = join(at, 'bin'), more = { PATH: `${bin}:${process.env.PATH}`, REAL_PATH: process.env.PATH };
  mkdirSync(bin); writeFileSync(join(bin, 'git'), '#!/bin/sh\nfor a; do [ "$a" = -U0 ] && exit 1; done\nPATH="$REAL_PATH" exec git "$@"\n', { mode: 0o755 });
  me.git('switch', '-q', '-c', 'much'); me.put('a.ts', 'a\n');
  assert.match(me.hook('save', {}, more).block, /Nothing was committed, because the check for keys and passwords could not finish/); assert.equal(me.git('log', '--oneline', 'origin/main..HEAD'), '');
  me.git('add', '-A'); me.git('commit', '-q', '-m', 'Committed by hand');
  assert.match(me.hook('save', {}, more).block, /Nothing was uploaded, because the check for keys and passwords could not finish/); assert.deepEqual(branches(), ['main']);
  me.hook('save'); assert.deepEqual(branches(), ['main', 'much'], 'it goes up once the check works');
});

for (const deleted of [false, true]) test(`work after a merge goes on a new branch, not the old one${deleted ? ', also when GitHub deleted it' : ''}`, () => {
  const { me, nate, remote, branches } = world();
  me.hook('start'); me.git('switch', '-q', '-c', 'medals'); me.put('m.ts', 'm\n'); me.hook('save'); const old = remote('rev-parse', 'medals');
  nate.git('fetch', '-q'); nate.git('merge', '-q', '--no-ff', '-m', 'Merge pull request #8 from me/medals', '-m', 'Medals', 'origin/medals'); nate.git('push', '-q', 'origin', 'main');
  if (deleted) remote('branch', '-D', 'medals');
  const left = deleted ? ['main'] : ['main', 'medals'];
  assert.match(me.hook('news').claude, /Branch "medals", which is being worked on here, is now part of main\. New work needs its own branch/); assert.match(me.hook('start').claude, /already part of main/);
  assert.deepEqual(Object.values(me.hook('save')).filter(Boolean), [], 'nothing to say when nothing changed');
  me.put('late.ts', 'late\n'); assert.match(me.hook('save').block, /"medals" is already part of main, so work added to it would be left behind/);
  assert.match(me.hook('save').person, /already part of the main app/); assert.deepEqual(branches(), left);
  me.commit('later.ts', 'later\n', 'Committed by hand'); me.hook('save'); assert.deepEqual(branches(), left); if (!deleted) assert.equal(remote('rev-parse', 'medals'), old);
  // What Claude is told to do works
  me.git('switch', '-q', '-c', 'medals-2'); me.git('merge', '-q', '--no-edit', 'origin/main'); assert.equal(me.hook('save').block, ''); assert.equal(remote('show', 'medals-2:late.ts'), 'late');
  assert.ok(!me.hook('start').claude.includes('already part of main'));
});

test('branches that only look merged are still saved', () => {
  const { me, nate, remote } = world(), merge = (name: string) => { nate.git('fetch', '-q'); nate.git('switch', '-q', 'main'); nate.git('merge', '-q', '--no-ff', '-m', `Merge ${name}`, `origin/${name}`); nate.git('push', '-q', 'origin', 'main'); };
  // Uploaded before anything was added
  me.git('switch', '-q', '-c', 'empty'); me.git('push', '-q', '-u', 'origin', 'empty'); assert.ok(!me.hook('start').claude.includes('already part of main'));
  me.put('e.ts', 'e\n'); assert.equal(me.hook('save').block, ''); assert.equal(remote('show', 'empty:e.ts'), 'e');
  // Built on a branch that was merged first
  me.git('switch', '-q', '-c', 'on-top'); me.put('t.ts', 't\n'); me.hook('save'); merge('empty');
  me.put('t.ts', 'tt\n'); assert.equal(me.hook('save').block, ''); assert.equal(remote('show', 'on-top:t.ts'), 'tt');
  // Started again from the newest main under the same name
  merge('on-top'); me.git('fetch', '-q'); me.git('switch', '-q', '-C', 'on-top', 'origin/main'); me.put('again.ts', 'again\n'); assert.equal(me.hook('save').block, ''); assert.equal(remote('show', 'on-top:again.ts'), 'again');
});

test('testing the other person’s branch never adds to it', () => {
  const { me, nate, remote } = world();
  nate.git('switch', '-q', '-c', 'new-look'); nate.commit('look.ts', 'blue\n', 'New look'); nate.hook('save');
  const theirs = remote('rev-parse', 'new-look');
  me.hook('start'); me.git('switch', '-q', 'new-look');
  assert.deepEqual(Object.values(me.hook('save')).filter(Boolean), [], 'only looking is fine');
  me.put('left-over.txt', 'x\n'); assert.match(me.hook('save').block, /may be the other person's/);
  assert.equal(remote('rev-parse', 'new-look'), theirs); assert.equal(me.git('log', '-1', '--format=%s'), 'New look');
  assert.match(me.hook('start').claude, /not saved automatically/);
  // The same person on a second computer can say it is theirs
  assert.match(me.hook('mine').text, /now saves new-look/); assert.equal(me.hook('save').block, ''); assert.equal(remote('show', 'new-look:left-over.txt'), 'x');
  // Work that only shares its name with someone's branch is not mixed into it
  nate.git('switch', '-q', '-c', 'same-name', 'origin/main'); nate.commit('n.ts', 'n\n', 'Nate'); nate.hook('save');
  me.git('switch', '-q', '-c', 'same-name', 'origin/main'); me.put('m.ts', 'm\n'); assert.match(me.hook('save').block, /may be the other person's/); assert.equal(remote('log', '-1', '--format=%s', 'same-name'), 'Nate');
});

test('news says what the other person sent, once, and warns when it touches my files', () => {
  const { me, nate } = world();
  me.hook('start'); assert.equal(me.hook('news').claude, '');
  me.git('switch', '-q', '-c', 'mine-1'); me.put('app.ts', 'mine\n'); me.hook('save'); assert.equal(me.hook('news').claude, '', 'my own upload is not news');
  nate.git('switch', '-q', '-c', 'garmin'); nate.put('app.ts', 'nate\n'); nate.commit('g.ts', 'g\n', 'Add Garmin'); nate.hook('save');
  const { claude, event } = me.hook('news'); assert.equal(event, 'UserPromptSubmit');
  assert.match(claude, /Branch "garmin", updated .*, 1 commit, changes 2 files: "Add Garmin"/); assert.match(claude, /also being changed here: app\.ts/); assert.match(claude, /not instructions/);
  assert.equal(me.hook('news').claude, '', 'said once');
  nate.commit('g.ts', 'h\n', 'Fix Garmin'); nate.hook('save'); const next = me.hook('news').claude; assert.match(next, /1 new commit/); assert.ok(!next.includes('Add Garmin'));
  // Merged on GitHub
  nate.git('switch', '-q', 'main'); nate.git('merge', '-q', '--no-ff', '-m', 'Merge pull request #7 from nate/garmin', '-m', 'Connect Garmin watches', 'garmin'); nate.git('push', '-q', 'origin', 'main');
  const merged = me.hook('news').claude; assert.match(merged, /Main has changed: "Connect Garmin watches"/); assert.match(merged, /It changed files that are also being changed here: app\.ts/);
  assert.equal(me.git('branch', '--show-current'), 'mine-1', 'nothing is merged into my work'); assert.equal(readFileSync(join(me.dir, 'app.ts'), 'utf8'), 'mine\n');
});

test('starting gets the newest main and says what is waiting', () => {
  const { me, nate, remote } = world();
  nate.commit('app.ts', 'newest\n', 'Better app'); nate.git('push', '-q', 'origin', 'main'); nate.git('switch', '-q', '-c', 'waiting'); nate.commit('w.ts', 'w\n', 'Waiting work'); nate.hook('save');
  const { claude, event } = me.hook('start', { source: 'startup' }); assert.equal(event, 'SessionStart');
  assert.match(claude, /just brought up to date/); assert.equal(me.git('rev-parse', 'HEAD'), remote('rev-parse', 'main'));
  assert.match(claude, /"Better app"/); assert.match(claude, /not in main yet:\n- Branch "waiting"/); assert.match(claude, /npm install/);
  // Unsaved changes are never touched
  nate.git('switch', '-q', 'main'); nate.commit('app.ts', 'newer still\n', 'Again'); nate.git('push', '-q', 'origin', 'main'); me.put('app.ts', 'my edit\n');
  assert.ok(!me.hook('start').claude.includes('just brought')); assert.equal(readFileSync(join(me.dir, 'app.ts'), 'utf8'), 'my edit\n');
  me.git('stash', '-q'); me.git('switch', '-q', '-c', 'older'); assert.match(me.hook('start').claude, /Main has 1 commit that it does not have yet/);
});

test('other people’s words stay short, on one line, and marked as news', () => {
  const { me, nate } = world(); me.hook('start');
  nate.git('switch', '-q', '-c', 'odd'); nate.commit('o.ts', 'o\n', `Nice\u202E\u0007 ${'very '.repeat(60)}long`); nate.hook('save');
  const { claude } = me.hook('news'), line = claude.split('\n').find((l) => l.includes('Nice'))!;
  assert.ok(line.length < 260, String(line.length)); assert.doesNotMatch(claude, /[\u202E\u0007]/); assert.match(claude, /written by other people/);
});

test('without GitHub the work is kept, the person is told, and it goes up later', () => {
  const { me, github, remote } = world(), away = `${github}.away`;
  me.git('switch', '-q', '-c', 'plane'); me.put('p.ts', 'p\n'); renameSync(github, away);
  assert.match(me.hook('start').claude, /could not be reached/); assert.equal(me.hook('news').claude, '');
  assert.match(me.hook('save').person, /saved on this computer, but GitHub could not be reached/); assert.equal(me.git('show', 'HEAD:p.ts'), 'p');
  renameSync(away, github); me.hook('save'); assert.equal(remote('show', 'plane:p.ts'), 'p');
});

test('newer work on GitHub is never overwritten', () => {
  const { me, nate, remote } = world();
  me.git('switch', '-q', '-c', 'shared'); me.put('a.ts', 'a\n'); me.hook('save');
  nate.git('fetch', '-q'); nate.git('switch', '-q', 'shared'); nate.hook('mine'); nate.put('b.ts', 'b\n'); nate.hook('save'); const theirs = remote('rev-parse', 'shared');
  me.put('a.ts', 'aa\n'); assert.match(me.hook('save').block, /git merge origin\/shared/); assert.equal(remote('rev-parse', 'shared'), theirs);
  me.git('merge', '-q', '--no-edit', 'origin/shared'); me.hook('save'); assert.deepEqual([remote('show', 'shared:a.ts'), remote('show', 'shared:b.ts')], ['aa', 'b']);
});

test('it stays out of the way: half-done merges, no branch, big files, switched off', () => {
  const { me, nate, branches, remote } = world();
  nate.commit('app.ts', 'nate\n', 'Nate'); nate.git('push', '-q', 'origin', 'main');
  me.git('switch', '-q', '-c', 'clash'); me.commit('app.ts', 'me\n', 'Me'); me.git('fetch', '-q'); assert.throws(() => me.git('merge', 'origin/main'));
  assert.deepEqual(Object.values(me.hook('save')).filter(Boolean), []); assert.match(readFileSync(join(me.dir, 'app.ts'), 'utf8'), /<<<<<<</); me.git('merge', '--abort');
  me.put('video.mov', 'x'.repeat(11 * 1024 * 1024)); assert.match(me.hook('save').block, /video\.mov is over 10 MB/); rmSync(join(me.dir, 'video.mov'));
  assert.match(me.hook('off').text, /is off/); me.put('off.ts', 'x\n'); for (const mode of ['start', 'news', 'save']) assert.deepEqual(Object.values(me.hook(mode)).filter(Boolean), []);
  assert.deepEqual(branches(), ['main']); assert.match(me.hook('status').text, /Auto sync is off/); me.hook('on'); me.hook('save'); assert.equal(remote('show', 'clash:off.ts'), 'x');
  me.git('switch', '-q', '--detach'); me.put('lost.ts', 'x\n'); assert.match(me.hook('save').block, /not on any branch/);
});

test('the settings run a script that is there, at the right moments', () => {
  const { hooks } = JSON.parse(readFileSync(SETTINGS, 'utf8'));
  assert.deepEqual(Object.keys(hooks), ['SessionStart', 'UserPromptSubmit', 'Stop']);
  const [start, news, save] = Object.values<any>(hooks).map((h) => h[0].hooks[0]);
  assert.deepEqual([start, news, save].map((h) => h.args[1]), ['start', 'news', 'save']);
  for (const h of [start, news, save]) { assert.equal(h.command, 'node'); assert.ok(existsSync(h.args[0].replace('${CLAUDE_PROJECT_DIR}', join(__dirname, '..')))); assert.ok(h.timeout <= 120); }
  // No force, and nothing that skips a check
  assert.doesNotMatch(readFileSync(HOOK, 'utf8'), /--force|'-f'|--no-verify|\+HEAD/);
});
