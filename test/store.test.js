import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/store.js';

const {
  createStore,
  emptyData,
  mergeData,
  parseImport,
  STORAGE_KEY,
  DATA_VERSION,
  validateEntry,
  validateExercise,
} = globalThis.TrainingsStore;

function mockStorage() {
  const values = new Map();
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

function freshStore() {
  return createStore(mockStorage());
}

function addExercise(store, name = 'Bankdrücken') {
  return store.addExercise({ name, device: 'Bank 3', unit: 'kg', value: 60 });
}

function addEntry(store, exercise, overrides = {}) {
  return store.addEntry({
    date: '2026-12-28',
    exerciseId: exercise.id,
    repetitions: 10,
    next: 'more',
    ...overrides,
  });
}

test('emptyData hat Version, Übungen und Einträge', () => {
  assert.deepEqual(emptyData(), { version: DATA_VERSION, exercises: [], entries: [] });
});

test('validateExercise normalisiert Gewicht und Zeit', () => {
  const exercise = validateExercise({
    name: '  Kurzhanteln  ',
    device: ' Bank ',
    unit: 'kg',
    value: '20.5',
  });
  assert.equal(exercise.name, 'Kurzhanteln');
  assert.equal(exercise.device, 'Bank');
  assert.equal(exercise.unit, 'kg');
  assert.equal(exercise.value, 20.5);
  assert.ok(exercise.id);

  const timeExercise = validateExercise({ name: 'Plank', unit: 'min', value: '45' });
  assert.equal(timeExercise.unit, 'min');
  assert.equal(timeExercise.value, 45);

  assert.throws(() => validateExercise({ name: ' ', value: 10 }), /Übungename/);
  assert.throws(() => validateExercise({ name: 'X', value: -1 }), /Gewicht/);
  assert.throws(() => validateExercise({ name: 'X', value: 'abc' }), /Gewicht/);
  assert.throws(() => validateExercise({ name: 'X', unit: 'min', value: -1 }), /Zeit/);
  assert.throws(() => validateExercise({ name: 'X', unit: 'hours', value: 1 }), /Gewicht/);
});

test('validateExercise akzeptiert ältere weight-Daten als Kilogramm', () => {
  const exercise = validateExercise({ name: 'Alte Übung', weight: 60 });
  assert.equal(exercise.unit, 'kg');
  assert.equal(exercise.value, 60);
});

test('validateEntry prüft Übung, Wiederholungen, Datum und Werttrend', () => {
  const ids = new Set(['ex-1']);
  const entry = validateEntry(
    { date: '2026-12-28', exerciseId: 'ex-1', repetitions: 12, next: 'less' },
    ids,
  );
  assert.equal(entry.repetitions, 12);
  assert.throws(
    () => validateEntry({ date: '2026-12-28', exerciseId: 'ex-2', repetitions: 12, next: 'same' }, ids),
    /Übung/,
  );
  assert.throws(
    () => validateEntry({ date: '2026-12-28', exerciseId: 'ex-1', repetitions: 0, next: 'same' }, ids),
    /Wiederholungen/,
  );
  assert.throws(
    () => validateEntry({ date: '28.12.2026', exerciseId: 'ex-1', repetitions: 12, next: 'same' }, ids),
    /Datum/,
  );
  assert.throws(
    () => validateEntry({ date: '2026-12-28', exerciseId: 'ex-1', repetitions: 12, next: 'schwer' }, ids),
    /gleich/,
  );
});

test('Übungen anlegen, aktualisieren und löschen', () => {
  const store = freshStore();
  const exercise = addExercise(store);
  assert.equal(store.getData().exercises.length, 1);
  assert.throws(() => addExercise(store, 'bankdrücken'), /existiert bereits/);

  store.updateExercise(exercise.id, {
    name: 'Bankdrücken breit',
    device: 'Bank 1',
    unit: 'kg',
    value: 62.5,
  });
  assert.equal(store.getData().exercises[0].name, 'Bankdrücken breit');
  assert.equal(store.getData().exercises[0].value, 62.5);
  assert.throws(
    () => store.updateExercise('missing', { name: 'X', value: 1 }),
    /nicht gefunden/,
  );

  store.deleteExercise(exercise.id);
  assert.equal(store.getData().exercises.length, 0);
  assert.throws(() => store.deleteExercise(exercise.id), /nicht gefunden/);
});

test('Trainingseinträge nur für vorhandene Übungen', () => {
  const store = freshStore();
  assert.throws(
    () => addEntry(store, { id: 'missing' }),
    /gültige Übung/,
  );
  const exercise = addExercise(store);
  const entry = addEntry(store, exercise);
  assert.equal(store.getData().entries.length, 1);
  assert.equal(entry.next, 'more');

  store.deleteEntry(entry.id);
  assert.equal(store.getData().entries.length, 0);
  assert.throws(() => store.deleteEntry(entry.id), /nicht gefunden/);
});

test('Löschen einer Übung entfernt zugehörige Einträge', () => {
  const store = freshStore();
  const exercise = addExercise(store);
  addEntry(store, exercise);
  store.deleteExercise(exercise.id);
  assert.equal(store.getData().entries.length, 0);
});

test('Daten bleiben im Storage erhalten', () => {
  const storage = mockStorage();
  const store = createStore(storage);
  const exercise = addExercise(store);
  addEntry(store, exercise);
  assert.ok(storage.getItem(STORAGE_KEY));

  const reloaded = createStore(storage);
  assert.equal(reloaded.getData().exercises.length, 1);
  assert.equal(reloaded.getData().entries.length, 1);
});

test('älterer Storage-Stand wird als Kilogramm übernommen', () => {
  const storage = mockStorage();
  storage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 1,
      exercises: [{ id: 'old', name: 'Alt', device: '', weight: 60 }],
      entries: [],
    }),
  );
  const store = createStore(storage);
  assert.equal(store.getData().version, DATA_VERSION);
  assert.equal(store.getData().exercises[0].unit, 'kg');
  assert.equal(store.getData().exercises[0].value, 60);
});

test('Export und Import im Merge-Modus überspringen Duplikate', () => {
  const store = freshStore();
  const exercise = addExercise(store);
  addEntry(store, exercise);
  const exported = store.exportData();

  const other = freshStore();
  const result = other.importData(exported, 'merge');
  assert.equal(result.addedExercises, 1);
  assert.equal(result.addedEntries, 1);
  assert.equal(result.skipped, 0);

  const again = other.importData(exported, 'merge');
  assert.equal(again.addedExercises, 0);
  assert.equal(again.addedEntries, 0);
  assert.equal(again.skipped, 2);
  assert.equal(other.getData().exercises.length, 1);
  assert.equal(other.getData().entries.length, 1);
});

test('Import im Replace-Modus ersetzt alle Daten', () => {
  const store = freshStore();
  addExercise(store, 'Alte Übung');
  const incoming = emptyData();
  incoming.exercises.push({ id: 'ex-neu', name: 'Neu', device: '', unit: 'min', value: 40 });
  const result = store.importData(JSON.stringify(incoming), 'replace');
  assert.equal(result.addedExercises, 1);
  assert.equal(store.getData().exercises.length, 1);
  assert.equal(store.getData().exercises[0].name, 'Neu');
  assert.equal(store.getData().exercises[0].unit, 'min');
});

test('Import validiert Format und Referenzen', () => {
  assert.throws(() => parseImport('kein json'), /JSON/);
  assert.throws(() => parseImport('{"version":99}'), /Format/);
  assert.throws(
    () =>
      parseImport(
        JSON.stringify({
          version: DATA_VERSION,
          exercises: [],
          entries: [{ id: 'e1', date: '2026-12-28', exerciseId: 'missing', repetitions: 5, next: 'same' }],
        }),
      ),
    /Übung/,
  );
  const store = freshStore();
  assert.throws(() => store.importData('kein json', 'merge'), /JSON/);
  assert.throws(() => store.importData(store.exportData(), 'bogus'), /Modus/);
});

test('mergeData überspringt Einträge ohne passende Übung', () => {
  const current = emptyData();
  const incoming = emptyData();
  incoming.entries.push({
    id: 'e1',
    date: '2026-12-28',
    exerciseId: 'missing',
    repetitions: 5,
    next: 'same',
  });
  const merged = mergeData(current, incoming);
  assert.equal(merged.addedEntries, 0);
  assert.equal(merged.skipped, 1);
  assert.equal(merged.data.entries.length, 0);
});
