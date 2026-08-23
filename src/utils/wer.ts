/**
 * WER (Word Error Rate) and error-preservation scoring.
 *
 * WER = (S + D + I) / N
 * where:
 *   S = substitutions
 *   D = deletions
 *   I = insertions
 *   N = words in reference
 *
 * Uses Levenshtein (edit-distance) alignment at the word level.
 *
 * Normalization:
 *   - lowercase
 *   - remove punctuation
 *   - normalize whitespace
 *   Does NOT stem, lemmatize, grammar-correct, or normalize verb tense.
 */

/** Results from WER calculation. */
export interface WERResult {
  wer: number; // 0.0 = perfect, 1.0+ = completely wrong
  substitutions: number;
  deletions: number;
  insertions: number;
  referenceWordCount: number;
  hypothesisWordCount: number;
}

/** Step in the Levenshtein alignment for debugging. */
export interface AlignmentStep {
  refWord: string;
  hypWord: string;
  operation: 'match' | 'substitution' | 'deletion' | 'insertion';
}

/** Critical-token preservation result. */
export interface CriticalPreservation {
  token: string;
  preserved: boolean;
  alignedHypWord?: string;
}

/** Full benchmark comparison between two transcripts. */
export interface TranscriptComparison {
  reference: string;
  hypothesis: string;
  wer: WERResult;
  alignment: AlignmentStep[];
  criticalPreservations: CriticalPreservation[];
  allCriticalPreserved: boolean;
}

/**
 * Normalize a transcript for WER comparison.
 * Preserves grammatical differences (go ≠ went), only normalizes
 * casing, punctuation, and whitespace.
 */
export function normalizeTranscript(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s']/g, ' ')  // remove punctuation, keep apostrophes
    .replace(/\s+/g, ' ')
    .trim();
}

/** Split a normalized transcript into word tokens. */
export function tokenize(text: string): string[] {
  const normalized = normalizeTranscript(text);
  return normalized.length > 0 ? normalized.split(' ') : [];
}

/**
 * Calculate Levenshtein (edit-distance) alignment for words.
 * Returns the full matrix of costs for backtracking.
 */
function levenshteinMatrix(refWords: string[], hypWords: string[]): number[][] {
  const m = refWords.length;
  const n = hypWords.length;
  const dp: number[][] = Array.from({length: m + 1}, () => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = refWords[i - 1] === hypWords[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,      // deletion
        dp[i][j - 1] + 1,      // insertion
        dp[i - 1][j - 1] + cost, // match or substitution
      );
    }
  }

  return dp;
}

/**
 * Backtrack through the Levenshtein matrix to produce an alignment.
 */
function backtrack(
  refWords: string[],
  hypWords: string[],
  dp: number[][],
): AlignmentStep[] {
  const alignment: AlignmentStep[] = [];
  let i = refWords.length;
  let j = hypWords.length;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && refWords[i - 1] === hypWords[j - 1]) {
      alignment.unshift({
        refWord: refWords[i - 1],
        hypWord: hypWords[j - 1],
        operation: 'match',
      });
      i--;
      j--;
    } else if (
      i > 0 &&
      j > 0 &&
      dp[i][j] === dp[i - 1][j - 1] + 1
    ) {
      alignment.unshift({
        refWord: refWords[i - 1],
        hypWord: hypWords[j - 1],
        operation: 'substitution',
      });
      i--;
      j--;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      alignment.unshift({
        refWord: refWords[i - 1],
        hypWord: '',
        operation: 'deletion',
      });
      i--;
    } else {
      alignment.unshift({
        refWord: '',
        hypWord: hypWords[j - 1],
        operation: 'insertion',
      });
      j--;
    }
  }

  return alignment;
}

/**
 * Calculate Word Error Rate between reference and hypothesis transcripts.
 */
export function calculateWER(reference: string, hypothesis: string): WERResult {
  const refWords = tokenize(reference);
  const hypWords = tokenize(hypothesis);

  if (refWords.length === 0) {
    return {
      wer: hypWords.length > 0 ? 1.0 : 0.0,
      substitutions: 0,
      deletions: 0,
      insertions: hypWords.length,
      referenceWordCount: 0,
      hypothesisWordCount: hypWords.length,
    };
  }

  const dp = levenshteinMatrix(refWords, hypWords);
  const alignment = backtrack(refWords, hypWords, dp);

  let substitutions = 0;
  let deletions = 0;
  let insertions = 0;

  for (const step of alignment) {
    switch (step.operation) {
      case 'substitution':
        substitutions++;
        break;
      case 'deletion':
        deletions++;
        break;
      case 'insertion':
        insertions++;
        break;
    }
  }

  const total = substitutions + deletions + insertions;
  const wer = total / refWords.length;

  return {
    wer,
    substitutions,
    deletions,
    insertions,
    referenceWordCount: refWords.length,
    hypothesisWordCount: hypWords.length,
  };
}

/**
 * Determine if a specific critical token is preserved in the hypothesis.
 *
 * Supports both single-word tokens (e.g., 'go', 'went') and multi-word
 * sequences (e.g., 'i i', 'the the', 'where is').
 *
 * For single-word tokens, uses aligned-token evaluation:
 *   1. Compute alignment between reference and hypothesis
 *   2. For each critical token in reference, find its aligned position
 *   3. Check if the aligned hypothesis token matches
 *
 * For multi-word tokens, uses normalized-transcript substring matching.
 * Multi-word tokens are tokenized and the sequence is checked against
 * the tokenized reference/hypothesis word arrays.
 *
 * FALLBACK: If the critical token is not found in the reference,
 * returns preserved=false.
 */
export function evaluateCriticalTokens(
  reference: string,
  hypothesis: string,
  criticalTokens: string[],
): CriticalPreservation[] {
  const refWords = tokenize(reference);
  const hypWords = tokenize(hypothesis);
  const hypNorm = normalizeTranscript(hypothesis);

  const results: CriticalPreservation[] = [];

  for (const token of criticalTokens) {
    const tokenLower = token.toLowerCase();
    const tokenWords = tokenLower.split(/\s+/).filter(Boolean);

    // Multi-word token: check as n-gram in normalized transcript
    if (tokenWords.length > 1) {
      const sequence = tokenWords.join(' ');
      const preserved = hypNorm.includes(sequence);
      results.push({token, preserved});
      continue;
    }

    // Single-word token: use aligned-token evaluation for precision
    const dp = levenshteinMatrix(refWords, hypWords);
    const alignment = backtrack(refWords, hypWords, dp);

    const refIndices: number[] = [];
    let alignedIdx = 0;
    for (const step of alignment) {
      if (step.refWord === tokenLower) {
        refIndices.push(alignedIdx);
      }
      if (step.refWord !== '' || step.operation === 'match' || step.operation === 'substitution') {
        alignedIdx++;
      }
    }

    if (refIndices.length === 0) {
      results.push({token, preserved: false});
      continue;
    }

    let preserved = false;
    let alignedHypWord = '';
    for (const refIdx of refIndices) {
      const hypAtRef = hypWords[refIdx] || '';
      if (hypAtRef === tokenLower) {
        preserved = true;
        alignedHypWord = hypAtRef;
        break;
      }
      alignedHypWord = hypAtRef;
    }

    results.push({token, preserved, alignedHypWord});
  }

  return results;
}

/**
 * Compare two transcripts with full WER and critical-token evaluation.
 */
export function compareTranscripts(
  reference: string,
  hypothesis: string,
  criticalTokens?: string[],
): TranscriptComparison {
  const refWords = tokenize(reference);
  const hypWords = tokenize(hypothesis);
  const dp = levenshteinMatrix(refWords, hypWords);
  const alignment = backtrack(refWords, hypWords, dp);
  const wer = calculateWER(reference, hypothesis);
  const criticalPreservations = criticalTokens
    ? evaluateCriticalTokens(reference, hypothesis, criticalTokens)
    : [];
  const allCriticalPreserved =
    criticalPreservations.length === 0 ||
    criticalPreservations.every(cp => cp.preserved);

  return {
    reference,
    hypothesis,
    wer,
    alignment,
    criticalPreservations,
    allCriticalPreserved,
  };
}

/**
 * Simple WER test helper — returns true if WER is within tolerance.
 */
export function isWithinWERTolerance(
  reference: string,
  hypothesis: string,
  maxWer: number = 0.5,
): boolean {
  const result = calculateWER(reference, hypothesis);
  return result.wer <= maxWer;
}

/**
 * Format a WER result as a human-readable string.
 */
export function formatWER(wer: WERResult): string {
  const pct = (wer.wer * 100).toFixed(1);
  return `${pct}% WER (S=${wer.substitutions} D=${wer.deletions} I=${wer.insertions} / N=${wer.referenceWordCount})`;
}


