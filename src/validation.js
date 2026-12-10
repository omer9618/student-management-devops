'use strict';

const ALLOWED_DEPARTMENTS = [
  'Software Engineering',
  'Computer Science',
  'Information Technology',
  'Artificial Intelligence',
  'Cyber Security',
  'Data Science',
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const STUDENT_ID_REGEX = /^[A-Za-z0-9-]{3,20}$/;

function validateStudentInput(payload) {
  const errors = [];

  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: ['Request body must be a valid JSON object.'] };
  }

  const studentId = typeof payload.studentId === 'string' ? payload.studentId.trim() : '';
  const fullName = typeof payload.fullName === 'string' ? payload.fullName.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const department = typeof payload.department === 'string' ? payload.department.trim() : '';
  const semester = Number(payload.semester);
  const gpa = Number(payload.gpa);

  if (!STUDENT_ID_REGEX.test(studentId)) {
    errors.push('Student ID must be 3-20 alphanumeric characters or hyphens (e.g., BSE-2026-001).');
  }

  if (fullName.length < 2 || fullName.length > 100) {
    errors.push('Full name must be between 2 and 100 characters.');
  }

  if (!EMAIL_REGEX.test(email)) {
    errors.push('A valid email address is required.');
  }

  if (!department || department.length < 2 || department.length > 80) {
    errors.push('Department is required.');
  }

  if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
    errors.push('Semester must be an integer between 1 and 8.');
  }

  if (Number.isNaN(gpa) || gpa < 0 || gpa > 4.0) {
    errors.push('GPA must be a number between 0.00 and 4.00.');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      studentId,
      fullName,
      email,
      department,
      semester,
      gpa: Number(gpa.toFixed(2)),
    },
  };
}

module.exports = {
  ALLOWED_DEPARTMENTS,
  validateStudentInput,
};
