// utils/recompute.js
// Recompute semester GPA from subjects, and CGPA from semesters.

import { db } from '../firebaseConfig';
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';

// GPA of a semester from its subjects
function calcSemester(subjects = []) {
  let totalQ = 0; // Σ(gradePoint * creditHours)
  let totalC = 0; // Σ(creditHours)
  for (const s of subjects) {
    const gp = Number(s.gradePoint ?? 0);
    const ch = Number(s.creditHours ?? 0);
    totalQ += gp * ch;
    totalC += ch;
  }
  const gpa = totalC ? Number((totalQ / totalC).toFixed(2)) : 0;
  return { gpa, totalCredits: totalC };
}

// CGPA across semesters
function calcCGPA(sems = []) {
  let totalQ = 0;
  let totalC = 0;
  for (const s of sems) {
    totalQ += Number(s.gpa ?? 0) * Number(s.totalCredits ?? 0);
    totalC += Number(s.totalCredits ?? 0);
  }
  const cgpa = totalC ? Number((totalQ / totalC).toFixed(2)) : 0;
  return { cgpa, totalCredits: totalC };
}

// Recompute one student's semesters and CGPA
export async function recomputeStudentGPA(sid) {
  const semSnap = await getDocs(collection(db, 'students', sid, 'semesters'));
  const sems = [];

  for (const semDoc of semSnap.docs) {
    const semId = semDoc.id;

    // all subjects under this semester
    const subjSnap = await getDocs(
      collection(db, 'students', sid, 'semesters', semId, 'subjects')
    );
    const subjects = subjSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    // gpa + credits for this semester
    const { gpa, totalCredits } = calcSemester(subjects);

    // persist on semester doc
    await updateDoc(doc(db, 'students', sid, 'semesters', semId), {
      gpa,
      totalCredits,
      updatedAt: serverTimestamp(),
    });

    sems.push({ gpa, totalCredits });
  }

  // CGPA on student doc
  const { cgpa, totalCredits } = calcCGPA(sems);
  await updateDoc(doc(db, 'students', sid), {
    cgpa,
    cgpaCredits: totalCredits,
    updatedAt: serverTimestamp(),
  });

  return { cgpa, cgpaCredits: totalCredits };
}

// Recompute ALL students
export async function recomputeAllStudents() {
  const stuSnap = await getDocs(collection(db, 'students'));
  const results = [];
  for (const s of stuSnap.docs) {
    const sid = s.id;
    try {
      const r = await recomputeStudentGPA(sid);
      results.push({ sid, ...r });
    } catch (e) {
      results.push({ sid, error: e?.message || 'failed' });
    }
  }
  return results;
}
