'use strict';

const express = require('express');
const path = require('path');
const pkg = require('../package.json');
const { validateStudentInput } = require('./validation');

function createApp({ storage, version = pkg.version } = {}) {
  if (!storage) {
    throw new Error('A storage instance is required to initialize the application.');
  }

  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'student-management-system',
      version,
      storage: storage.type,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/students', async (req, res, next) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const department = typeof req.query.department === 'string' ? req.query.department.trim() : '';

      let students = await storage.list();
      if (department) {
        students = students.filter((s) => s.department.toLowerCase() === department.toLowerCase());
      }
      if (search) {
        students = students.filter(
          (s) =>
            s.fullName.toLowerCase().includes(search) ||
            s.studentId.toLowerCase().includes(search) ||
            s.email.toLowerCase().includes(search)
        );
      }

      res.json({
        count: students.length,
        students,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/students/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid student record ID.' });
      }
      const student = await storage.getById(id);
      if (!student) {
        return res.status(404).json({ error: 'Student not found.' });
      }
      res.json(student);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/students', async (req, res, next) => {
    try {
      const result = validateStudentInput(req.body);
      if (!result.valid) {
        return res.status(400).json({ error: 'Validation failed.', details: result.errors });
      }
      const created = await storage.create(result.data);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/students/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid student record ID.' });
      }
      const result = validateStudentInput(req.body);
      if (!result.valid) {
        return res.status(400).json({ error: 'Validation failed.', details: result.errors });
      }
      const updated = await storage.update(id, result.data);
      if (!updated) {
        return res.status(404).json({ error: 'Student not found.' });
      }
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/students/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid student record ID.' });
      }
      const deleted = await storage.remove(id);
      if (!deleted) {
        return res.status(404).json({ error: 'Student not found.' });
      }
      res.json({ message: 'Student deleted successfully.', student: deleted });
    } catch (err) {
      next(err);
    }
  });

  app.use((err, _req, res, _next) => {
    if (err.statusCode === 409) {
      return res.status(409).json({ error: err.message });
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON payload.' });
    }
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}

module.exports = { createApp };
