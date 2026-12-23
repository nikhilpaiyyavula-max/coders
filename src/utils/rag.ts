export interface TextChunk {
  index: number;
  text: string;
  tokenCount: number;
}

export interface VectorCandidate {
  id: string;
  documentId: string;
  documentName: string;
  chunkIndex: number;
  text: string;
  embedding: number[];
}

export interface RetrievedChunk extends VectorCandidate {
  score: number;
  method: 'vector' | 'lexical' | 'hybrid';
}

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of',
  'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'this',
  'that', 'these', 'those', 'it', 'its', 'as', 'from', 'what', 'which', 'who',
  'how', 'why', 'when', 'where', 'can', 'could', 'would', 'should', 'do', 'does',
  'did', 'have', 'has', 'had', 'will', 'about', 'into', 'than', 'then',
]);

export function preprocessText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function estimateTokenCount(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words * 1.3));
}

export function chunkText(
  rawText: string,
  chunkSizeChars = 900,
  overlapChars = 150
): TextChunk[] {
  const text = preprocessText(rawText);
  if (!text) return [];

  const safeSize = Math.max(200, chunkSizeChars);
  const safeOverlap = Math.min(Math.max(0, overlapChars), Math.floor(safeSize / 2));

  if (text.length <= safeSize) {
    return [{ index: 0, text, tokenCount: estimateTokenCount(text) }];
  }

  const chunks: TextChunk[] = [];
  let start = 0;
  let index = 0;

  while (start < text.length) {
    let end = Math.min(text.length, start + safeSize);

    if (end < text.length) {
      // Prefer breaking on paragraph, sentence, or whitespace boundary
      const window = text.slice(start, end);
      const minBreak = Math.floor(safeSize * 0.55);
      const paragraphBreak = window.lastIndexOf('\n\n');
      const sentenceBreak = Math.max(
        window.lastIndexOf('. '),
        window.lastIndexOf('.\n'),
        window.lastIndexOf('? '),
        window.lastIndexOf('! ')
      );
      const spaceBreak = window.lastIndexOf(' ');

      if (paragraphBreak >= minBreak) {
        end = start + paragraphBreak + 2;
      } else if (sentenceBreak >= minBreak) {
        end = start + sentenceBreak + 2;
      } else if (spaceBreak >= minBreak) {
        end = start + spaceBreak + 1;
      }
    }

    const slice = text.slice(start, end).trim();
    if (slice.length > 0) {
      chunks.push({
        index,
        text: slice,
        tokenCount: estimateTokenCount(slice),
      });
      index += 1;
    }

    if (end >= text.length) break;
    start = Math.max(start + 1, end - safeOverlap);
  }

  return chunks;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const va = a[i];
    const vb = b[i];
    if (!Number.isFinite(va) || !Number.isFinite(vb)) return 0;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function tokenizeKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));
}

export function lexicalSimilarity(query: string, documentText: string): number {
  const queryTokens = tokenizeKeywords(query);
  if (queryTokens.length === 0) return 0;
  const docTokens = tokenizeKeywords(documentText);
  if (docTokens.length === 0) return 0;

  const docCounts = new Map<string, number>();
  for (const token of docTokens) {
    docCounts.set(token, (docCounts.get(token) ?? 0) + 1);
  }

  let matched = 0;
  let weighted = 0;
  const uniqueQuery = new Set(queryTokens);
  for (const token of uniqueQuery) {
    const count = docCounts.get(token) ?? 0;
    if (count > 0) {
      matched += 1;
      weighted += Math.min(1.5, 1 + Math.log1p(count - 1) * 0.35);
    }
  }

  const coverage = matched / uniqueQuery.size;
  const density = weighted / Math.max(1, uniqueQuery.size);
  return Math.min(1, coverage * 0.65 + density * 0.35);
}

export function retrieveTopChunks(
  query: string,
  queryEmbedding: number[] | null,
  candidates: VectorCandidate[],
  topK = 4,
  minScore = 0.08
): RetrievedChunk[] {
  if (!candidates.length || !query.trim()) return [];

  const scored: RetrievedChunk[] = candidates.map((candidate) => {
    const hasVectors =
      queryEmbedding !== null &&
      queryEmbedding.length > 0 &&
      candidate.embedding.length === queryEmbedding.length;

    const vecScore = hasVectors ? Math.max(0, cosineSimilarity(queryEmbedding, candidate.embedding)) : 0;
    const lexScore = lexicalSimilarity(query, candidate.text);

    let score: number;
    let method: RetrievedChunk['method'];
    if (hasVectors) {
      score = vecScore * 0.78 + lexScore * 0.22;
      method = lexScore > 0 ? 'hybrid' : 'vector';
    } else {
      score = lexScore;
      method = 'lexical';
    }

    return {
      ...candidate,
      score: Number(score.toFixed(4)),
      method,
    };
  });

  return scored
    .filter((item) => item.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, topK));
}

export function formatSnippet(text: string, maxLength = 220): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength).trimEnd()}...`;
}
