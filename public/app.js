(function () {
  'use strict';

  const tbody = document.getElementById('students-tbody');
  const addForm = document.getElementById('add-student-form');
  const editDialog = document.getElementById('edit-dialog');
  const editForm = document.getElementById('edit-student-form');
  const editCloseBtn = document.getElementById('edit-close-btn');
  const editCancelBtn = document.getElementById('edit-cancel-btn');
  const deleteDialog = document.getElementById('delete-dialog');
  const deleteDialogDesc = document.getElementById('delete-dialog-desc');
  const refreshBtn = document.getElementById('refresh-btn');
  const searchInput = document.getElementById('search-input');
  const departmentFilter = document.getElementById('department-filter');
  const statusBanner = document.getElementById('status-banner');
  const appVersionEl = document.getElementById('app-version');
  const storageBadgeEl = document.getElementById('storage-badge');
  const statTotalEl = document.getElementById('stat-total');
  const statGpaEl = document.getElementById('stat-gpa');
  const statDepartmentsEl = document.getElementById('stat-departments');

  let currentStudents = [];
  let pendingDeleteId = null;

  // Fallback light-dismiss for browsers without <dialog closedby="any">
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    }
  }

  // Sync aria-invalid & aria-describedby with :user-invalid
  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  };

  const announcer = document.createElement('div');
  announcer.setAttribute('aria-live', 'polite');
  announcer.classList.add('visually-hidden');
  document.body.append(announcer);
  let announceTimer;
  let announcedField;

  const spokenText = (node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy
      .querySelectorAll('[role="img"][aria-label]')
      .forEach((n) => n.replaceWith(`${n.getAttribute('aria-label')}: `));
    return copy.textContent.replace(/\s+/g, ' ').trim();
  };

  const announceError = (el) => {
    const error = document.getElementById(el.dataset.error);
    if (!error) return;
    const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : '';
    clearTimeout(announceTimer);
    announcer.textContent = '';
    announcedField = el;
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 500);
  };

  const flagged = new WeakSet();
  const announced = new WeakSet();
  const supportsUserInvalid = CSS.supports('selector(:user-invalid)');

  const syncAria = (el, announce = false, forceCheck = false) => {
    if (!el.matches?.('input, select, textarea')) return;
    const invalid = supportsUserInvalid
      ? el.matches(':user-invalid') || (forceCheck && !el.validity.valid)
      : forceCheck && !el.validity.valid;

    if (!supportsUserInvalid && forceCheck) {
      el.classList.toggle('user-invalid-fallback', invalid);
    }

    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute('aria-invalid', 'true');
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
      el.setAttribute('aria-invalid', 'false');
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = '';
      }
    }
  };

  document.querySelectorAll('input, select, textarea').forEach((el) => syncAria(el));
  document.addEventListener('blur', (e) => syncAria(e.target, true), true);
  document.addEventListener('input', (e) => {
    if (e.target.hasAttribute?.('aria-invalid')) syncAria(e.target);
  });
  document.addEventListener('change', (e) => syncAria(e.target, true), true);
  document.addEventListener(
    'invalid',
    (e) => {
      announced.add(e.target);
      syncAria(e.target, false, true);
    },
    true
  );
  document.addEventListener(
    'reset',
    (e) => {
      setTimeout(() => {
        [...e.target.elements].forEach((el) => {
          el.classList.remove('user-invalid-fallback');
          syncAria(el);
        });
      });
    },
    true
  );

  function showStatus(message, type = 'success') {
    statusBanner.textContent = message;
    statusBanner.className = `status-banner ${type}`;
    statusBanner.hidden = false;
  }

  function updateStats(students) {
    statTotalEl.textContent = String(students.length);
    if (students.length === 0) {
      statGpaEl.textContent = '0.00';
      statDepartmentsEl.textContent = '0';
      return;
    }
    const avg = students.reduce((acc, s) => acc + Number(s.gpa), 0) / students.length;
    const departments = new Set(students.map((s) => s.department));
    statGpaEl.textContent = avg.toFixed(2);
    statDepartmentsEl.textContent = String(departments.size);
  }

  function renderStudents(students) {
    tbody.replaceChildren();
    updateStats(students);

    if (students.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 7;
      td.className = 'empty-cell';
      td.textContent = 'No students found. Add a student using the form.';
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    for (const student of students) {
      const tr = document.createElement('tr');

      const nameHeader = document.createElement('th');
      nameHeader.scope = 'row';
      nameHeader.textContent = student.fullName;
      tr.appendChild(nameHeader);

      const idCell = document.createElement('td');
      idCell.textContent = student.studentId;
      tr.appendChild(idCell);

      const emailCell = document.createElement('td');
      emailCell.textContent = student.email;
      tr.appendChild(emailCell);

      const deptCell = document.createElement('td');
      deptCell.textContent = student.department;
      tr.appendChild(deptCell);

      const semCell = document.createElement('td');
      semCell.textContent = `Sem ${student.semester}`;
      tr.appendChild(semCell);

      const gpaCell = document.createElement('td');
      const gpaPill = document.createElement('span');
      gpaPill.className = 'gpa-pill';
      gpaPill.textContent = Number(student.gpa).toFixed(2);
      gpaCell.appendChild(gpaPill);
      tr.appendChild(gpaCell);

      const actionsCell = document.createElement('td');
      const actionGroup = document.createElement('div');
      actionGroup.className = 'action-group';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-secondary btn-sm';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => openEditModal(student));

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn-danger btn-sm';
      deleteBtn.textContent = 'Delete';
      deleteBtn.addEventListener('click', () => openDeleteModal(student));

      actionGroup.append(editBtn, deleteBtn);
      actionsCell.appendChild(actionGroup);
      tr.appendChild(actionsCell);

      tbody.appendChild(tr);
    }
  }

  async function fetchHealth() {
    try {
      const res = await fetch('/api/health');
      if (!res.ok) return;
      const data = await res.json();
      appVersionEl.textContent = `v${data.version}`;
      const label = data.storage === 'postgres' ? 'PostgreSQL Connected' : `Storage: ${data.storage}`;
      storageBadgeEl.textContent = label;
    } catch {
      storageBadgeEl.textContent = 'Offline';
    }
  }

  async function loadStudents() {
    try {
      const params = new URLSearchParams();
      if (searchInput && searchInput.value.trim()) {
        params.set('search', searchInput.value.trim());
      }
      if (departmentFilter && departmentFilter.value) {
        params.set('department', departmentFilter.value);
      }
      const query = params.toString();
      const res = await fetch(query ? `/api/students?${query}` : '/api/students');
      if (!res.ok) throw new Error('Unable to load student records.');
      const payload = await res.json();
      currentStudents = payload.students || [];
      renderStudents(currentStudents);
    } catch (err) {
      showStatus(err.message || 'Failed to load students.', 'error');
    }
  }

  function formToPayload(form) {
    const fd = new FormData(form);
    return {
      studentId: String(fd.get('studentId') || '').trim(),
      fullName: String(fd.get('fullName') || '').trim(),
      email: String(fd.get('email') || '').trim(),
      department: String(fd.get('department') || '').trim(),
      semester: Number(fd.get('semester')),
      gpa: Number(fd.get('gpa')),
    };
  }

  addForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!addForm.checkValidity()) {
      addForm.reportValidity();
      return;
    }

    try {
      const payload = formToPayload(addForm);
      const res = await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) {
        const msg = body.details ? body.details.join(' ') : body.error || 'Failed to add student.';
        showStatus(msg, 'error');
        return;
      }

      addForm.reset();
      showStatus(`Added student "${body.fullName}" (${body.studentId}).`, 'success');
      await loadStudents();
    } catch {
      showStatus('Network error while adding student.', 'error');
    }
  });

  function openEditModal(student) {
    document.getElementById('edit-record-id').value = String(student.id);
    document.getElementById('edit-student-id').value = student.studentId;
    document.getElementById('edit-full-name').value = student.fullName;
    document.getElementById('edit-email').value = student.email;
    document.getElementById('edit-department').value = student.department;
    document.getElementById('edit-semester').value = String(student.semester);
    document.getElementById('edit-gpa').value = Number(student.gpa).toFixed(2);
    editDialog.showModal();
  }

  editCloseBtn.addEventListener('click', () => editDialog.close());
  editCancelBtn.addEventListener('click', () => editDialog.close());

  editForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!editForm.checkValidity()) {
      editForm.reportValidity();
      return;
    }

    const id = Number(document.getElementById('edit-record-id').value);
    try {
      const payload = formToPayload(editForm);
      const res = await fetch(`/api/students/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) {
        const msg = body.details ? body.details.join(' ') : body.error || 'Update failed.';
        showStatus(msg, 'error');
        return;
      }
      editDialog.close();
      showStatus(`Updated student "${body.fullName}" (${body.studentId}).`, 'success');
      await loadStudents();
    } catch {
      showStatus('Network error while updating student.', 'error');
    }
  });

  function openDeleteModal(student) {
    pendingDeleteId = student.id;
    deleteDialogDesc.textContent = `Are you sure you want to permanently remove ${student.fullName} (${student.studentId})?`;
    deleteDialog.showModal();
  }

  deleteDialog.addEventListener('close', async () => {
    const choice = deleteDialog.returnValue;
    deleteDialog.returnValue = '';

    if (choice !== 'confirm' || pendingDeleteId === null) {
      pendingDeleteId = null;
      return;
    }

    const idToDelete = pendingDeleteId;
    pendingDeleteId = null;

    try {
      const res = await fetch(`/api/students/${idToDelete}`, { method: 'DELETE' });
      const body = await res.json();
      if (!res.ok) {
        showStatus(body.error || 'Failed to delete student.', 'error');
        return;
      }
      showStatus(`Deleted student "${body.student.fullName}".`, 'success');
      await loadStudents();
    } catch {
      showStatus('Network error while deleting student.', 'error');
    }
  });

  refreshBtn.addEventListener('click', () => {
    loadStudents();
  });

  if (searchInput) {
    searchInput.addEventListener('input', () => loadStudents());
  }
  if (departmentFilter) {
    departmentFilter.addEventListener('change', () => loadStudents());
  }

  fetchHealth();
  loadStudents();
})();
