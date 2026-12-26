import { spawnSync } from 'node:child_process';
import { readFileSync as read, writeFileSync as write, mkdirSync as mkdir, mkdtempSync, unlinkSync, rmdirSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('.',import.meta.url));
const raw = name => read(join(root, name), 'utf8').trim();
const html = raw('example.html');
const targets = JSON.parse(raw('targets.json'));
assert.match(targets[0], /^https:\/\/[a-z0-9.-]+\/[A-Za-z0-9-]+$/);
assert.match(targets[1], /^tel:\+[0-9]{9,15}$/);
assert.equal(targets.length,2);
const base = realpathSync(tmpdir());
const output = mkdtempSync(join(base,'quote-copy-'));
const results = join(output,'result');
const config = join(output,'check.json');
const blueprint = {steps:[
    {step:'runPHP',code:raw('verify.php')}
]};
try {
    mkdir(results);
    write(join(results,'example.html'),html);
    write(join(results,'targets.json'),JSON.stringify(targets));
    write(config, JSON.stringify(blueprint));
    const cli = resolve(require.resolve('@wp-playground/cli/package.json'),'..','wp-playground.js');
    const proc = spawnSync(process.execPath,[cli,'run-blueprint','--php=8.3','--wp=7.2',
        '--blueprint',config,'--mount-dir',results,'/results'],{
        encoding:'utf8',timeout:150000,maxBuffer:2**22
    });
    if (proc.error) throw proc.error;
    if (proc.status !== 0) {
        try { console.error('Check failed:', read(join(results,'failed.txt'),'utf8')); }
        catch { console.error(proc.stderr?.slice(-1100),proc.stdout?.slice(-570)); }
        throw new Error('Playground failed');
    }
    const report = JSON.parse(read(join(results,'passed.json'),'utf8'));
    assert.equal(report.sha256,createHash('sha256').update(html).digest('hex'));
    assert.deepEqual(report.cases,['core/html','core/paragraph']);
    console.log('Verified',report);
    for (const block of ['html','paragraph']) {
        const rendered=read(join(results,block+'.html'),'utf8');
        for(const url of targets) assert.equal(rendered.split(url).length,2);
        console.log(block + ': links retained');
    }
} finally {
    // Only remove files generated for this test.
    assert.equal(realpathSync(output),output);
    const remove = file => {
        try { unlinkSync(file); } catch (err) { if (err.code !== 'ENOENT') throw err; }
    };
    remove(config);
    assert.equal(realpathSync(results),results);
    for (const name of ['targets.json','example.html','failed.txt','passed.json','paragraph.html','html.html']) {
        remove(join(results,name));
    }
    rmdirSync(results);
    rmdirSync(output);
}
