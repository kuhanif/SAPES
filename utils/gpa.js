// utils/gpa.js

export function gradePointFromMark(mark) {
  
  if (mark >= 85) return 4.0;      // A
  if (mark >= 80) return 3.7;      // A-
  if (mark >= 75) return 3.3;      // B+
  if (mark >= 70) return 3.0;      // B
  if (mark >= 65) return 2.7;      // B-
  if (mark >= 60) return 2.3;      // C+
  if (mark >= 55) return 2.0;      // C
  if (mark >= 50) return 1.7;      // C-
  if (mark >= 45) return 1.3;      // D+
  if (mark >= 40) return 1.0;      // D
  return 0.0;                       // F
}

// Compute subject total mark from weights & scores
export function subjectMark(weights = {}, scores = {}) {
  const keys = ['assignment','quiz','midterm','final','attendance'];
  return keys.reduce((sum, k) => {
    const w = Number(weights[k] ?? 0);
    const s = Number(scores[k] ?? 0);
    return sum + w * s;
  }, 0);
}

// Compute semester GPA from subjects
export function semesterGPA(subjects = []) {
  let totalQuality = 0; // Σ(gradePoint * creditHours)
  let totalCredits = 0; // Σ(creditHours)
  for (const sub of subjects) {
    const gp = Number(sub.gradePoint ?? 0);
    const ch = Number(sub.creditHours ?? 0);
    totalQuality += gp * ch;
    totalCredits += ch;
  }
  if (!totalCredits) return { gpa: 0, totalCredits: 0 };
  return { gpa: Number((totalQuality / totalCredits).toFixed(2)), totalCredits };
}
