import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import { IDBFactory } from 'fake-indexeddb';
function moduleSource(source) {
  return 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString('base64');
}
const original = await readFile(new URL('../src/state/library-store.ts', import.meta.url), 'utf8');
const load = async () => import(moduleSource(original.replace("from 'zustand'", `from '${import.meta.resolve('zustand')}'`).replace("import { PROXY_BASE } from '../constants';", "const PROXY_BASE = '';")) + '#' + Math.random());
const wait = () => new Promise(resolve => setTimeout(resolve, 30));
test('Library migrates once, preserves recovery copy, persists updates and cannot resurrect removed entries', async () => {
  globalThis.indexedDB = new IDBFactory();
  const legacy = JSON.stringify([{ id:'legacy',title:'Original', downloadedAt:100 }]);
  globalThis.localStorage = { getItem: () => legacy };
  globalThis.window = { confirm: () => true };
  const first = await load();
  await first.initializeLibrary();
  assert.equal(first.useLibraryStore.getState().entries[0].title, 'Original');
  first.useLibraryStore.getState().updateEntry('legacy', { title:'Updated' });
  await wait();
  const second = await load(); await second.initializeLibrary();
  assert.equal(second.useLibraryStore.getState().entries.length, 1);
  assert.equal(second.useLibraryStore.getState().entries[0].title, 'Updated');
  second.useLibraryStore.getState().addEntry({id:'pending', downloadedAt:200});
  second.useLibraryStore.getState().updateEntry('pending', {title:'In progress'});
  second.useLibraryStore.getState().removeEntry('pending');
  second.useLibraryStore.getState().updateEntry('pending', {title:'Late polling'});
  await wait();
  const third = await load(); await third.initializeLibrary();
  assert.equal(third.useLibraryStore.getState().entries.length, 1);
  third.useLibraryStore.getState().clearAll(); await wait();
  const fourth = await load(); await fourth.initializeLibrary();
  assert.equal(fourth.useLibraryStore.getState().entries.length, 0);
  assert.equal(localStorage.getItem(), legacy);
});
test('Storage failure never claims saved and preserves copyable results', async () => {
  globalThis.indexedDB = {open: () => { throw new Error('denied'); }};
  globalThis.localStorage = {getItem: () => '[]'};
  const module = await load(); await module.initializeLibrary();
  module.useLibraryStore.getState().addEntry({id:'unsaved',details:{transcript:{text:'All words'}}});
  await wait();
  const state = module.useLibraryStore.getState();
  assert.ok(state.storageError); assert.notEqual(state.entries[0].saved,true);
  assert.equal(state.entries[0].details.transcript.text,'All words');
});
test('Copy all retains complete long transcript, description, provenance and missing-data status', async () => {
  const source = await readFile(new URL('../src/features/details/copy-payload.ts',import.meta.url),'utf8');
  const {copyPayload} = await import(moduleSource(source));
  const text='Beginning. '+ 'middle '.repeat(100000)+'Ending.';
  const entry={title:'Example',videoId:'abcdefghijk',details:{stage:'complete',metadata:{description:'Paragraph one\n\nParagraph two', views:null},transcript:{text,source:'creator-captions',language:'en'}}};
  const all=copyPayload(entry,'all');
  assert.ok(all.includes(text)); assert.ok(all.includes('Paragraph one\n\nParagraph two')); assert.ok(all.includes('views: Not available'));
  assert.equal(copyPayload(entry,'transcript'),text);
  assert.ok(copyPayload({...entry,details:{stage:'transcribing'}},'all').includes('Transcribing audio'));
});
