const { createStore } = globalThis.TrainingsStore;

const store = createStore(window.localStorage);

const NEXT_LABELS = { same: 'Gleich', more: 'Mehr', less: 'Weniger' };

const els = {
  message: document.getElementById('message'),
  tabs: document.querySelectorAll('.tab-button'),
  views: {
    training: document.getElementById('view-training'),
    overview: document.getElementById('view-overview'),
    exercises: document.getElementById('view-exercises'),
    data: document.getElementById('view-data'),
  },
  entryDate: document.getElementById('entry-date'),
  entryForm: document.getElementById('entry-form'),
  entryExercise: document.getElementById('entry-exercise'),
  entryRepetitions: document.getElementById('entry-repetitions'),
  noExercisesHint: document.getElementById('no-exercises-hint'),
  entriesList: document.getElementById('entries-list'),
  entriesDateLabel: document.getElementById('entries-date-label'),
  overviewExercise: document.getElementById('overview-exercise'),
  overviewSummary: document.getElementById('overview-summary'),
  overviewList: document.getElementById('overview-list'),
  exerciseForm: document.getElementById('exercise-form'),
  exerciseFormTitle: document.getElementById('exercise-form-title'),
  exerciseId: document.getElementById('exercise-id'),
  exerciseName: document.getElementById('exercise-name'),
  exerciseDevice: document.getElementById('exercise-device'),
  exerciseUnit: document.getElementById('exercise-unit'),
  exerciseValue: document.getElementById('exercise-value'),
  exerciseValueLabel: document.getElementById('exercise-value-label'),
  exerciseCancel: document.getElementById('exercise-cancel'),
  exerciseList: document.getElementById('exercise-list'),
  exportButton: document.getElementById('export-button'),
  importFile: document.getElementById('import-file'),
  importMerge: document.getElementById('import-merge'),
  importReplace: document.getElementById('import-replace'),
};

let importText = null;

function today() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function showMessage(text, isError = false) {
  els.message.textContent = text;
  els.message.classList.toggle('error', isError);
  els.message.hidden = false;
}

function clearMessage() {
  els.message.hidden = true;
}

function formatDate(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function exerciseById(id) {
  return store.getData().exercises.find((e) => e.id === id);
}

function formatExerciseValue(exercise) {
  return `${exercise.value} ${exercise.unit === 'min' ? 'Minuten' : 'kg'}`;
}

function updateExerciseValueField() {
  const isTime = els.exerciseUnit.value === 'min';
  els.exerciseValueLabel.textContent = isTime ? 'Zeit (Minuten)' : 'Gewicht (kg)';
  els.exerciseValue.placeholder = isTime ? 'z. B. 45' : 'z. B. 60';
  els.exerciseValue.step = isTime ? '1' : '0.5';
}

function switchView(view) {
  for (const [name, section] of Object.entries(els.views)) {
    section.hidden = name !== view;
  }
  els.tabs.forEach((tab) => tab.classList.toggle('active', tab.dataset.view === view));
  clearMessage();
  if (view === 'overview') {
    renderOverview();
  }
}

function renderExerciseSelect() {
  const { exercises } = store.getData();
  els.entryExercise.innerHTML = '';
  for (const exercise of exercises) {
    const option = document.createElement('option');
    option.value = exercise.id;
    option.textContent = `${exercise.name} (${formatExerciseValue(exercise)})`;
    els.entryExercise.append(option);
  }
  els.entryExercise.disabled = exercises.length === 0;
  els.noExercisesHint.hidden = exercises.length !== 0;
  els.entryForm.querySelector('button[type="submit"]').disabled = exercises.length === 0;
}

function renderEntries() {
  const date = els.entryDate.value;
  els.entriesDateLabel.textContent = formatDate(date);
  const { entries } = store.getData();
  const dayEntries = entries
    .filter((entry) => entry.date === date)
    .sort((a, b) => a.exerciseId.localeCompare(b.exerciseId));
  if (dayEntries.length === 0) {
    els.entriesList.innerHTML = '<li class="empty">Keine Einträge an diesem Tag.</li>';
    return;
  }
  els.entriesList.innerHTML = dayEntries
    .map((entry) => {
      const exercise = exerciseById(entry.exerciseId);
      const name = exercise ? escapeHtml(exercise.name) : 'Unbekannte Übung';
      const nextLabel = exercise
        ? `${exercise.unit === 'min' ? 'Zeit' : 'Gewicht'} nächstes Mal`
        : 'Nächstes Mal';
      return `<li>
        <div>
          <strong>${name}</strong><br>
          <span class="details">${entry.repetitions} × Wiederholungen ·
          ${nextLabel}: ${NEXT_LABELS[entry.next] ?? entry.next}</span>
        </div>
        <div class="item-actions">
          <button type="button" class="danger" data-delete-entry="${entry.id}">Löschen</button>
        </div>
      </li>`;
    })
    .join('');
}

function renderOverview() {
  const { exercises, entries } = store.getData();
  const selectedExerciseId = els.overviewExercise.value;
  els.overviewExercise.innerHTML = '';
  const allExercisesOption = document.createElement('option');
  allExercisesOption.value = '';
  allExercisesOption.textContent = 'Alle Übungen';
  els.overviewExercise.append(allExercisesOption);
  for (const exercise of exercises) {
    const option = document.createElement('option');
    option.value = exercise.id;
    option.textContent = `${exercise.name} (${formatExerciseValue(exercise)})`;
    els.overviewExercise.append(option);
  }
  els.overviewExercise.value = exercises.some((exercise) => exercise.id === selectedExerciseId)
    ? selectedExerciseId
    : '';
  const exerciseId = els.overviewExercise.value;
  const visibleEntries = entries
    .filter((entry) => !exerciseId || entry.exerciseId === exerciseId)
    .sort((a, b) => b.date.localeCompare(a.date));
  const selectedExercise = exercises.find((exercise) => exercise.id === exerciseId);
  const entryLabel = visibleEntries.length === 1 ? 'Trainingseintrag' : 'Trainingseinträge';
  els.overviewSummary.textContent = `${visibleEntries.length} ${entryLabel}${
    selectedExercise ? ` für ${selectedExercise.name}` : ''
  }`;
  if (visibleEntries.length === 0) {
    els.overviewList.innerHTML = '<p class="empty">Keine Trainingseinträge gefunden.</p>';
    return;
  }
  const dates = [...new Set(visibleEntries.map((entry) => entry.date))];
  els.overviewList.innerHTML = dates
    .map((date) => {
      const dayEntries = visibleEntries.filter((entry) => entry.date === date);
      const entriesHtml = dayEntries
        .map((entry) => {
          const exercise = exercises.find((item) => item.id === entry.exerciseId);
          const name = exercise ? escapeHtml(exercise.name) : 'Unbekannte Übung';
          const nextLabel = exercise
            ? `${exercise.unit === 'min' ? 'Zeit' : 'Gewicht'} nächstes Mal`
            : 'Nächstes Mal';
          const baseValue = exercise ? ` · Basis: ${formatExerciseValue(exercise)}` : '';
          return `<li>
            <div>
              <strong>${name}</strong><br>
              <span class="details">${entry.repetitions} × Wiederholungen${baseValue} ·
              ${nextLabel}: ${NEXT_LABELS[entry.next] ?? entry.next}</span>
            </div>
          </li>`;
        })
        .join('');
      return `<section class="card overview-day">
        <h3>${formatDate(date)}</h3>
        <ul class="entry-list">${entriesHtml}</ul>
      </section>`;
    })
    .join('');
}

function renderExercises() {
  const { exercises } = store.getData();
  if (exercises.length === 0) {
    els.exerciseList.innerHTML = '<li class="empty">Noch keine Übungen angelegt.</li>';
    return;
  }
  els.exerciseList.innerHTML = exercises
    .map((exercise) => {
      const entryCount = store.getData().entries.filter((en) => en.exerciseId === exercise.id).length;
      return `<li>
        <div>
          <strong>${escapeHtml(exercise.name)}</strong><br>
          <span class="details">
            ${formatExerciseValue(exercise)}${exercise.device ? ` · ${escapeHtml(exercise.device)}` : ''}
            · ${entryCount} Einträge
          </span>
        </div>
        <div class="item-actions">
          <button type="button" class="secondary" data-edit-exercise="${exercise.id}">Bearbeiten</button>
          <button type="button" class="danger" data-delete-exercise="${exercise.id}">Löschen</button>
        </div>
      </li>`;
    })
    .join('');
}

function resetExerciseForm() {
  els.exerciseForm.reset();
  els.exerciseId.value = '';
  els.exerciseFormTitle.textContent = 'Übung hinzufügen';
  els.exerciseCancel.hidden = true;
  updateExerciseValueField();
}

els.tabs.forEach((tab) => {
  tab.addEventListener('click', () => switchView(tab.dataset.view));
});

els.exerciseUnit.addEventListener('change', updateExerciseValueField);
els.overviewExercise.addEventListener('change', renderOverview);

els.entryDate.value = today();
els.entryDate.addEventListener('change', renderEntries);

els.entryForm.addEventListener('submit', (event) => {
  event.preventDefault();
  try {
    store.addEntry({
      date: els.entryDate.value,
      exerciseId: els.entryExercise.value,
      repetitions: els.entryRepetitions.value,
      next: els.entryForm.querySelector('input[name="entry-next"]:checked')?.value,
    });
    els.entryRepetitions.value = '';
    renderEntries();
    showMessage('Trainingseintrag gespeichert.');
  } catch (error) {
    showMessage(error.message, true);
  }
});

els.entriesList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-delete-entry]');
  if (!button) {
    return;
  }
  if (window.confirm('Eintrag wirklich löschen?')) {
    store.deleteEntry(button.dataset.deleteEntry);
    renderEntries();
    showMessage('Eintrag gelöscht.');
  }
});

els.exerciseForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const input = {
    name: els.exerciseName.value,
    device: els.exerciseDevice.value,
    unit: els.exerciseUnit.value,
    value: els.exerciseValue.value,
  };
  try {
    if (els.exerciseId.value) {
      store.updateExercise(els.exerciseId.value, input);
      showMessage('Übung aktualisiert.');
    } else {
      store.addExercise(input);
      showMessage('Übung angelegt.');
    }
    resetExerciseForm();
    renderExercises();
    renderExerciseSelect();
  } catch (error) {
    showMessage(error.message, true);
  }
});

els.exerciseCancel.addEventListener('click', resetExerciseForm);

els.exerciseList.addEventListener('click', (event) => {
  const editButton = event.target.closest('[data-edit-exercise]');
  const deleteButton = event.target.closest('[data-delete-exercise]');
  if (editButton) {
    const exercise = exerciseById(editButton.dataset.editExercise);
    if (!exercise) {
      return;
    }
    els.exerciseId.value = exercise.id;
    els.exerciseName.value = exercise.name;
    els.exerciseDevice.value = exercise.device;
    els.exerciseUnit.value = exercise.unit;
    updateExerciseValueField();
    els.exerciseValue.value = exercise.value;
    els.exerciseFormTitle.textContent = 'Übung bearbeiten';
    els.exerciseCancel.hidden = false;
    els.exerciseName.focus();
  }
  if (deleteButton) {
    const exercise = exerciseById(deleteButton.dataset.deleteExercise);
    if (!exercise) {
      return;
    }
    const entryCount = store.getData().entries.filter(
      (en) => en.exerciseId === exercise.id,
    ).length;
    const suffix = entryCount > 0 ? ` Dabei werden ${entryCount} Trainingseinträge mitgelöscht.` : '';
    if (window.confirm(`Übung „${exercise.name}“ wirklich löschen?${suffix}`)) {
      store.deleteExercise(exercise.id);
      if (els.exerciseId.value === exercise.id) {
        resetExerciseForm();
      }
      renderExercises();
      renderExerciseSelect();
      renderEntries();
      showMessage('Übung gelöscht.');
    }
  }
});

els.exportButton.addEventListener('click', () => {
  const blob = new Blob([store.exportData()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `mkr-trainingsapp-export-${today()}.json`;
  link.click();
  URL.revokeObjectURL(url);
  showMessage('Export heruntergeladen.');
});

els.importFile.addEventListener('change', async () => {
  const file = els.importFile.files[0];
  importText = null;
  els.importMerge.disabled = true;
  els.importReplace.disabled = true;
  if (!file) {
    return;
  }
  importText = await file.text();
  els.importMerge.disabled = false;
  els.importReplace.disabled = false;
});

function runImport(mode) {
  if (importText === null) {
    return;
  }
  const label = mode === 'replace' ? 'ersetzen' : 'zusammenführen';
  if (mode === 'replace' && !window.confirm('Alle vorhandenen Daten durch den Import ersetzen?')) {
    return;
  }
  try {
    const result = store.importData(importText, mode);
    showMessage(
      `Import (${label}) abgeschlossen: ${result.addedExercises} Übungen, ` +
        `${result.addedEntries} Einträge hinzugefügt, ${result.skipped} übersprungen.`,
    );
    els.importFile.value = '';
    importText = null;
    els.importMerge.disabled = true;
    els.importReplace.disabled = true;
    renderExercises();
    renderExerciseSelect();
    renderEntries();
  } catch (error) {
    showMessage(error.message, true);
  }
}

els.importMerge.addEventListener('click', () => runImport('merge'));
els.importReplace.addEventListener('click', () => runImport('replace'));

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

updateExerciseValueField();
renderExerciseSelect();
renderEntries();
renderOverview();
renderExercises();
