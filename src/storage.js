'use strict';

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const DEFAULT_SEED_STUDENTS = [
  {
    studentId: '02-131232-001',
    fullName: 'Ayesha Siddiqui',
    email: 'ayesha.siddiqui@bahria.edu.pk',
    department: 'Software Engineering',
    semester: 7,
    gpa: 3.78,
  },
  {
    studentId: '02-131232-014',
    fullName: 'Bilal Ahmed Khan',
    email: 'bilal.khan@bahria.edu.pk',
    department: 'Computer Science',
    semester: 5,
    gpa: 3.45,
  },
  {
    studentId: '02-131232-029',
    fullName: 'Hina Tariq',
    email: 'hina.tariq@bahria.edu.pk',
    department: 'Artificial Intelligence',
    semester: 6,
    gpa: 3.91,
  },
];

class ConflictError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConflictError';
    this.statusCode = 409;
  }
}

class MemoryFileStorage {
  constructor({ dataFile = null, seed = true } = {}) {
    this.type = dataFile ? 'file' : 'memory';
    this.dataFile = dataFile;
    this.seed = seed;
    this.students = [];
    this.nextId = 1;
  }

  async init() {
    if (this.dataFile && fs.existsSync(this.dataFile)) {
      const raw = fs.readFileSync(this.dataFile, 'utf8');
      const parsed = JSON.parse(raw);
      this.students = Array.isArray(parsed.students) ? parsed.students : [];
      this.nextId = Number(parsed.nextId) || this.students.length + 1;
      return;
    }

    if (this.seed && this.students.length === 0) {
      const now = new Date().toISOString();
      this.students = DEFAULT_SEED_STUDENTS.map((item) => ({
        id: this.nextId++,
        ...item,
        createdAt: now,
        updatedAt: now,
      }));
      this._persist();
    }
  }

  _persist() {
    if (!this.dataFile) return;
    fs.mkdirSync(path.dirname(this.dataFile), { recursive: true });
    fs.writeFileSync(
      this.dataFile,
      JSON.stringify({ nextId: this.nextId, students: this.students }, null, 2),
      'utf8'
    );
  }

  async list() {
    return [...this.students].sort((a, b) => a.id - b.id);
  }

  async getById(id) {
    return this.students.find((s) => s.id === id) || null;
  }

  async create(data) {
    const duplicate = this.students.find(
      (s) => s.studentId.toLowerCase() === data.studentId.toLowerCase() || s.email === data.email
    );
    if (duplicate) {
      throw new ConflictError('A student with this Student ID or email already exists.');
    }

    const now = new Date().toISOString();
    const record = {
      id: this.nextId++,
      ...data,
      createdAt: now,
      updatedAt: now,
    };
    this.students.push(record);
    this._persist();
    return record;
  }

  async update(id, data) {
    const idx = this.students.findIndex((s) => s.id === id);
    if (idx === -1) return null;

    const duplicate = this.students.find(
      (s) =>
        s.id !== id &&
        (s.studentId.toLowerCase() === data.studentId.toLowerCase() || s.email === data.email)
    );
    if (duplicate) {
      throw new ConflictError('Another student already uses this Student ID or email.');
    }

    const updated = {
      ...this.students[idx],
      ...data,
      updatedAt: new Date().toISOString(),
    };
    this.students[idx] = updated;
    this._persist();
    return updated;
  }

  async remove(id) {
    const idx = this.students.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    const [deleted] = this.students.splice(idx, 1);
    this._persist();
    return deleted;
  }

  async close() {}
}

class PostgresStorage {
  constructor({ connectionString, seed = true }) {
    this.type = 'postgres';
    this.seed = seed;
    this.pool = new Pool({ connectionString });
  }

  async init() {
    let lastError;
    for (let attempt = 1; attempt <= 15; attempt++) {
      try {
        await this.pool.query('SELECT 1');
        lastError = null;
        break;
      } catch (err) {
        lastError = err;
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
    if (lastError) {
      throw lastError;
    }

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS students (
        id SERIAL PRIMARY KEY,
        student_id VARCHAR(20) UNIQUE NOT NULL,
        full_name VARCHAR(100) NOT NULL,
        email VARCHAR(150) UNIQUE NOT NULL,
        department VARCHAR(80) NOT NULL,
        semester INTEGER NOT NULL CHECK (semester >= 1 AND semester <= 8),
        gpa NUMERIC(3, 2) NOT NULL CHECK (gpa >= 0 AND gpa <= 4.00),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    if (this.seed) {
      const { rows } = await this.pool.query('SELECT COUNT(*)::int AS count FROM students');
      if (rows[0].count === 0) {
        for (const student of DEFAULT_SEED_STUDENTS) {
          await this.create(student);
        }
      }
    }
  }

  _mapRow(row) {
    return {
      id: row.id,
      studentId: row.student_id,
      fullName: row.full_name,
      email: row.email,
      department: row.department,
      semester: row.semester,
      gpa: Number(row.gpa),
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
      updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
    };
  }

  async list() {
    const { rows } = await this.pool.query('SELECT * FROM students ORDER BY id ASC');
    return rows.map((row) => this._mapRow(row));
  }

  async getById(id) {
    const { rows } = await this.pool.query('SELECT * FROM students WHERE id = $1', [id]);
    return rows[0] ? this._mapRow(rows[0]) : null;
  }

  async create(data) {
    try {
      const { rows } = await this.pool.query(
        `INSERT INTO students (student_id, full_name, email, department, semester, gpa)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [data.studentId, data.fullName, data.email, data.department, data.semester, data.gpa]
      );
      return this._mapRow(rows[0]);
    } catch (err) {
      if (err.code === '23505') {
        throw new ConflictError('A student with this Student ID or email already exists.');
      }
      throw err;
    }
  }

  async update(id, data) {
    try {
      const { rows } = await this.pool.query(
        `UPDATE students
         SET student_id = $1,
             full_name = $2,
             email = $3,
             department = $4,
             semester = $5,
             gpa = $6,
             updated_at = NOW()
         WHERE id = $7
         RETURNING *`,
        [data.studentId, data.fullName, data.email, data.department, data.semester, data.gpa, id]
      );
      return rows[0] ? this._mapRow(rows[0]) : null;
    } catch (err) {
      if (err.code === '23505') {
        throw new ConflictError('Another student already uses this Student ID or email.');
      }
      throw err;
    }
  }

  async remove(id) {
    const { rows } = await this.pool.query('DELETE FROM students WHERE id = $1 RETURNING *', [id]);
    return rows[0] ? this._mapRow(rows[0]) : null;
  }

  async close() {
    await this.pool.end();
  }
}

function createStorage(options = {}) {
  const connectionString = options.databaseUrl ?? process.env.DATABASE_URL;
  const seed = options.seed ?? process.env.SEED_DATA !== 'false';

  if (connectionString) {
    return new PostgresStorage({ connectionString, seed });
  }

  const dataFile = options.dataFile ?? process.env.DATA_FILE ?? null;
  return new MemoryFileStorage({ dataFile, seed });
}

module.exports = {
  ConflictError,
  MemoryFileStorage,
  PostgresStorage,
  createStorage,
};
