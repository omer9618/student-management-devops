'use strict';

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../src/app');
const { MemoryFileStorage } = require('../src/storage');

describe('Student Management System API', () => {
  let app;

  beforeEach(async () => {
    const storage = new MemoryFileStorage({ seed: true });
    await storage.init();
    app = createApp({ storage, version: '1.0.0' });
  });

  it('TC-01: returns healthy status from GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.service, 'student-management-system');
    assert.equal(res.body.version, '1.0.0');
  });

  it('TC-02: lists all seeded students via GET /api/students', async () => {
    const res = await request(app).get('/api/students');
    assert.equal(res.status, 200);
    assert.equal(res.body.count, 3);
    assert.equal(Array.isArray(res.body.students), true);
    assert.equal(res.body.students[0].fullName, 'Ayesha Siddiqui');
  });

  it('TC-03: adds a new student via POST /api/students', async () => {
    const newStudent = {
      studentId: '02-131232-088',
      fullName: 'Usman Farooq',
      email: 'usman.farooq@bahria.edu.pk',
      department: 'Software Engineering',
      semester: 7,
      gpa: 3.62,
    };

    const res = await request(app).post('/api/students').send(newStudent);
    assert.equal(res.status, 201);
    assert.equal(res.body.studentId, newStudent.studentId);
    assert.equal(res.body.fullName, newStudent.fullName);
    assert.equal(res.body.gpa, 3.62);

    const listRes = await request(app).get('/api/students');
    assert.equal(listRes.body.count, 4);
  });

  it('TC-04: rejects invalid student data with HTTP 400', async () => {
    const invalidPayload = {
      studentId: 'x',
      fullName: 'A',
      email: 'not-an-email',
      department: '',
      semester: 12,
      gpa: 5.5,
    };

    const res = await request(app).post('/api/students').send(invalidPayload);
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Validation failed.');
    assert.ok(res.body.details.length >= 4);
  });

  it('TC-05: rejects duplicate Student ID or email with HTTP 409', async () => {
    const duplicate = {
      studentId: '02-131232-001',
      fullName: 'Duplicate Record',
      email: 'ayesha.siddiqui@bahria.edu.pk',
      department: 'Software Engineering',
      semester: 7,
      gpa: 3.5,
    };

    const res = await request(app).post('/api/students').send(duplicate);
    assert.equal(res.status, 409);
  });

  it('TC-06: updates an existing student via PUT /api/students/:id', async () => {
    const updatedPayload = {
      studentId: '02-131232-001',
      fullName: 'Ayesha Siddiqui (Updated)',
      email: 'ayesha.siddiqui@bahria.edu.pk',
      department: 'Software Engineering',
      semester: 8,
      gpa: 3.92,
    };

    const res = await request(app).put('/api/students/1').send(updatedPayload);
    assert.equal(res.status, 200);
    assert.equal(res.body.fullName, 'Ayesha Siddiqui (Updated)');
    assert.equal(res.body.semester, 8);
    assert.equal(res.body.gpa, 3.92);
  });

  it('TC-07: deletes a student via DELETE /api/students/:id', async () => {
    const deleteRes = await request(app).delete('/api/students/2');
    assert.equal(deleteRes.status, 200);
    assert.equal(deleteRes.body.student.id, 2);

    const getRes = await request(app).get('/api/students/2');
    assert.equal(getRes.status, 404);
  });

  it('TC-08: filters students by search query and department', async () => {
    const searchRes = await request(app).get('/api/students?search=ayesha');
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.count, 1);
    assert.equal(searchRes.body.students[0].studentId, '02-131232-001');

    const deptRes = await request(app).get('/api/students?department=Artificial%20Intelligence');
    assert.equal(deptRes.status, 200);
    assert.equal(deptRes.body.count, 1);
    assert.equal(deptRes.body.students[0].fullName, 'Hina Tariq');
  });
});
