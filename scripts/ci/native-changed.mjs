// Dice se tra due commit sono cambiate le parti NATIVE dell'app: in quel caso
// un `eas update` non basta e serve una build (che resta una decisione di Luca).
// Conta solo nomi di dipendenze aggiunti/rimossi e app.config.ts, non i bump di versione.
import { execFileSync } from 'node:child_process';

const [before, after] = process.argv.slice(2);

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const depNames = (rev) => {
  const pkg = JSON.parse(git('show', `${rev}:package.json`));
  return Object.keys(pkg.dependencies ?? {}).sort();
};

const changedFiles = git('diff', '--name-only', before, after).split('\n');
const configChanged = changedFiles.some((f) => f === 'app.config.ts' || f.startsWith('plugins/'));
const a = depNames(before);
const b = depNames(after);
const depsChanged = a.length !== b.length || a.some((name, i) => name !== b[i]);

process.stdout.write(configChanged || depsChanged ? 'true' : 'false');
