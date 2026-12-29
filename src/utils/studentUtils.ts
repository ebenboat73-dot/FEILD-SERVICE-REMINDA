import { BibleStudent } from '../types';

export function normalizeStudentName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

export function findExactStudentMatch(
  inputName: string,
  students: BibleStudent[],
  excludeId?: string
): BibleStudent | null {
  const normalized = normalizeStudentName(inputName);
  if (!normalized) return null;
  return (
    students.find(
      (s) => s.id !== excludeId && normalizeStudentName(s.name) === normalized
    ) ?? null
  );
}

export interface StudentSuggestion {
  student: BibleStudent;
  isExact: boolean;
  matchType: 'exact' | 'prefix' | 'contains' | 'similar';
  score: number;
}

/**
 * Returns ranked exact, partial, and fuzzy spelling matches for a typed student name.
 */
export function findSimilarStudents(
  inputName: string,
  students: BibleStudent[],
  limit = 5,
  excludeId?: string
): StudentSuggestion[] {
  const q = normalizeStudentName(inputName);
  if (!q) return [];

  const matches: StudentSuggestion[] = [];

  for (const student of students) {
    if (student.id === excludeId) continue;
    const norm = normalizeStudentName(student.name);
    if (!norm) continue;

    if (norm === q) {
      matches.push({ student, isExact: true, matchType: 'exact', score: 0 });
      continue;
    }

    if (norm.startsWith(q)) {
      matches.push({
        student,
        isExact: false,
        matchType: 'prefix',
        score: 10 + (norm.length - q.length),
      });
      continue;
    }

    const words = norm.split(' ');
    if (words.some((w) => w.startsWith(q)) || norm.includes(q)) {
      matches.push({
        student,
        isExact: false,
        matchType: 'contains',
        score: 30 + (norm.length - q.length),
      });
      continue;
    }

    // Fuzzy spelling check against full name and individual name parts
    if (q.length >= 2) {
      const maxAllowedDist = q.length <= 4 ? 1 : q.length <= 7 ? 2 : 3;
      const fullDist = levenshteinDistance(q, norm);
      const wordDist = Math.min(...words.map((w) => levenshteinDistance(q, w)));
      const bestDist = Math.min(fullDist, wordDist);

      // Also catch close prefix typos like "samu" -> "samuel" vs "smauel" -> "samuel"
      const prefixSlice = norm.slice(0, Math.min(norm.length, q.length));
      const prefixDist = q.length >= 3 ? levenshteinDistance(q, prefixSlice) : 99;
      const effectiveDist = Math.min(bestDist, prefixDist);

      if (effectiveDist <= maxAllowedDist) {
        matches.push({
          student,
          isExact: false,
          matchType: 'similar',
          score: 60 + effectiveDist * 10,
        });
      }
    }
  }

  return matches
    .sort((a, b) => a.score - b.score || a.student.name.localeCompare(b.student.name))
    .slice(0, limit);
}
