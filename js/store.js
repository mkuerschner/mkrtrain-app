(() => {
const STORAGE_KEY = 'mkr-trainingsapp/v1';
const DATA_VERSION = 2;
const NEXT_WEIGHT_OPTIONS = ['same', 'more', 'less'];

function emptyData() {
  return { version: DATA_VERSION, exercises: [], entries: [] };
}

function uid() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function validateExercise(input) {
  const name = String(input?.name ?? '').trim();
  if (!name) {
    throw new Error('Der Übungename darf nicht leer sein.');
  }
  const device = String(input?.device ?? '').trim();
  const unit = input?.unit ?? 'kg';
  if (!['kg', 'min'].includes(unit)) {
    throw new Error('Bitte wähle Gewicht (kg) oder Zeit (Minuten).');
  }
  const rawValue = input?.value !== undefined ? input.value : input?.weight;
  const value = Number(rawValue);
  if (rawValue === '' || !Number.isFinite(value) || value < 0) {
    throw new Error(
      unit === 'min'
        ? 'Die Zeit muss eine Zahl größer oder gleich 0 sein.'
        : 'Das Gewicht muss eine Zahl größer oder gleich 0 sein.',
    );
  }
  return { id: input?.id || uid(), name, device, unit, value };
}

function validateEntry(input, exerciseIds) {
  const exerciseId = String(input?.exerciseId ?? '');
  if (!exerciseIds.has(exerciseId)) {
    throw new Error('Bitte wähle eine gültige Übung aus.');
  }
  const repetitions = Number(input?.repetitions);
  if (!Number.isInteger(repetitions) || repetitions <= 0) {
    throw new Error('Die Wiederholungen müssen eine positive ganze Zahl sein.');
  }
  const date = String(input?.date ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Bitte wähle ein gültiges Datum.');
  }
  const next = String(input?.next ?? '');
  if (!NEXT_WEIGHT_OPTIONS.includes(next)) {
    throw new Error('Bitte wähle „gleich“, „mehr“ oder „weniger“.');
  }
  return { id: input?.id || uid(), date, exerciseId, repetitions, next };
}

function sanitizeData(raw) {
  if (!raw || typeof raw !== 'object' || ![1, DATA_VERSION].includes(raw.version)) {
    throw new Error('Die Datei hat ein nicht unterstütztes Format.');
  }
  if (!Array.isArray(raw.exercises) || !Array.isArray(raw.entries)) {
    throw new Error('Die Datei enthält keine gültigen Übungs- oder Trainingsdaten.');
  }
  const exercises = raw.exercises.map((e) => validateExercise(e));
  const exerciseIds = new Set(exercises.map((e) => e.id));
  const entries = raw.entries.map((en) => validateEntry(en, exerciseIds));
  return { version: DATA_VERSION, exercises, entries };
}

function parseImport(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Die Datei ist kein gültiges JSON.');
  }
  return sanitizeData(raw);
}

function mergeData(current, incoming) {
  const exerciseIds = new Set(current.exercises.map((e) => e.id));
  const entryIds = new Set(current.entries.map((e) => e.id));
  const result = {
    version: DATA_VERSION,
    exercises: [...current.exercises],
    entries: [...current.entries],
  };
  let addedExercises = 0;
  let addedEntries = 0;
  let skipped = 0;
  for (const exercise of incoming.exercises) {
    if (exerciseIds.has(exercise.id)) {
      skipped += 1;
      continue;
    }
    exerciseIds.add(exercise.id);
    result.exercises.push(exercise);
    addedExercises += 1;
  }
  for (const entry of incoming.entries) {
    if (entryIds.has(entry.id) || !exerciseIds.has(entry.exerciseId)) {
      skipped += 1;
      continue;
    }
    entryIds.add(entry.id);
    result.entries.push(entry);
    addedEntries += 1;
  }
  return { data: result, addedExercises, addedEntries, skipped };
}

function createStore(storage) {
  let data = emptyData();
  const raw = storage.getItem(STORAGE_KEY);
  if (raw) {
    data = sanitizeData(JSON.parse(raw));
  }

  function persist() {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function getData() {
    return JSON.parse(JSON.stringify(data));
  }

  return {
    getData,

    addExercise(input) {
      const exercise = validateExercise(input);
      if (data.exercises.some((e) => e.name.toLowerCase() === exercise.name.toLowerCase())) {
        throw new Error(`Die Übung „${exercise.name}“ existiert bereits.`);
      }
      data.exercises.push(exercise);
      persist();
      return exercise;
    },

    updateExercise(id, input) {
      const index = data.exercises.findIndex((e) => e.id === id);
      if (index === -1) {
        throw new Error('Die Übung wurde nicht gefunden.');
      }
      const exercise = validateExercise({ ...input, id });
      data.exercises[index] = exercise;
      persist();
      return exercise;
    },

    deleteExercise(id) {
      const before = data.exercises.length;
      data.exercises = data.exercises.filter((e) => e.id !== id);
      if (data.exercises.length === before) {
        throw new Error('Die Übung wurde nicht gefunden.');
      }
      data.entries = data.entries.filter((en) => en.exerciseId !== id);
      persist();
    },

    addEntry(input) {
      const exerciseIds = new Set(data.exercises.map((e) => e.id));
      const entry = validateEntry(input, exerciseIds);
      data.entries.push(entry);
      persist();
      return entry;
    },

    deleteEntry(id) {
      const before = data.entries.length;
      data.entries = data.entries.filter((en) => en.id !== id);
      if (data.entries.length === before) {
        throw new Error('Der Eintrag wurde nicht gefunden.');
      }
      persist();
    },

    exportData() {
      return JSON.stringify(data, null, 2);
    },

    importData(text, mode) {
      const incoming = parseImport(text);
      if (mode === 'replace') {
        data = incoming;
        persist();
        return {
          data: getData(),
          addedExercises: incoming.exercises.length,
          addedEntries: incoming.entries.length,
          skipped: 0,
        };
      }
      if (mode !== 'merge') {
        throw new Error('Unbekannter Import-Modus.');
      }
      const merged = mergeData(data, incoming);
      data = merged.data;
      persist();
      return {
        data: getData(),
        addedExercises: merged.addedExercises,
        addedEntries: merged.addedEntries,
        skipped: merged.skipped,
      };
    },
  };
}
globalThis.TrainingsStore = {
  STORAGE_KEY,
  DATA_VERSION,
  NEXT_WEIGHT_OPTIONS,
  emptyData,
  uid,
  validateExercise,
  validateEntry,
  parseImport,
  mergeData,
  createStore,
};
})();
