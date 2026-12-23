import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chunkText,
  cosineSimilarity,
  lexicalSimilarity,
  retrieveTopChunks,
} from './rag';

test('chunkText returns empty array for blank input', () => {
  assert.deepEqual(chunkText('   \n\n  '), []);
});

test('chunkText splits long text with overlap and sequential indices', () => {
  const paragraph = 'Neural networks learn layered representations from labeled training data. ';
  const longText = paragraph.repeat(30);
  const chunks = chunkText(longText, 450, 80);

  assert.ok(chunks.length >= 3);
  assert.equal(chunks[0].index, 0);
  assert.equal(chunks[1].index, 1);
  assert.ok(chunks.every((c) => c.text.length > 0 && c.tokenCount > 0));
});

test('cosineSimilarity computes exact vector angle scores', () => {
  assert.equal(cosineSimilarity([1, 0, 0], [1, 0, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([1, 2], [1, 2, 3]), 0);
  assert.equal(cosineSimilarity([], []), 0);
});

test('retrieveTopChunks ranks relevant chunks higher using hybrid scoring', () => {
  const candidates = [
    {
      id: 'c1',
      documentId: 'd1',
      documentName: 'os.pdf',
      chunkIndex: 0,
      text: 'Deadlock occurs when four Coffman conditions hold simultaneously including circular wait.',
      embedding: [0.95, 0.05, 0],
    },
    {
      id: 'c2',
      documentId: 'd1',
      documentName: 'os.pdf',
      chunkIndex: 1,
      text: 'SQL normalization eliminates insertion, update, and deletion anomalies across tables.',
      embedding: [0.05, 0.95, 0],
    },
  ];

  const results = retrieveTopChunks('deadlock circular wait', [1, 0, 0], candidates, 2);
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'c1');
  assert.equal(results[0].method, 'hybrid');
  assert.ok(results[0].score > 0.8);
});

test('lexicalSimilarity matches keyword overlap without vectors', () => {
  const high = lexicalSimilarity('gradient descent learning rate', 'Stochastic gradient descent updates weights using the learning rate.');
  const low = lexicalSimilarity('gradient descent learning rate', 'Binary search trees maintain sorted node ordering.');
  assert.ok(high > low);
});
