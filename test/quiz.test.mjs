// Treino de enquadramento do Guia: 5 perguntas, uma resposta certa cada, texto no ASD-STE100.
// Base: documento "Base legal do Fiscal Dunas".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../normas.js';
const { QUIZ, CRIMES } = globalThis.Normas;

const frases = t => t.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔ])/).filter(Boolean);
const certa = q => q.ops.find(([, ok]) => ok)[0];

test('quiz: 5 perguntas, 3 opções e uma só certa', () => {
  assert.equal(QUIZ.length, 5);
  for (const q of QUIZ) {
    assert.equal(q.ops.length, 3, q.p);
    assert.equal(q.ops.filter(([, ok]) => ok).length, 1, q.p);
  }
});

test('quiz: frases com até 25 palavras', () => {
  const longas = QUIZ.flatMap(q => [q.p, q.exp, ...q.ops.map(([t]) => t)]).flatMap(frases).filter(f => f.split(/\s+/).length > 25);
  assert.deepEqual(longas, []);
});

test('quiz: enquadramento certo de cada caso', () => {
  assert.match(certa(QUIZ[0]), /art\. 50 da Lei 9\.605 e apreensão/);
  assert.match(certa(QUIZ[1]), /sem afirmar dano/);
  assert.doesNotMatch(certa(QUIZ[1]), /art\. 50/);
  assert.match(certa(QUIZ[2]), /Art\. 48/);
  assert.match(certa(QUIZ[3]), /art\. 40 .*dobre a multa/);
  assert.match(certa(QUIZ[4]), /art\. 162, I, com retenção/);
  // CTB: a penalidade de apreensão foi revogada (Lei 13.281/2016); só a via ambiental apreende.
  assert.match(QUIZ[4].exp, /apreensão do CTB foi revogada/);
  // Art. 40 só com dano; pena acima de 2 anos leva à DP, como no painel.
  assert.match(QUIZ[3].exp, /Sem dano, não use o art\. 40/);
  assert.ok(CRIMES['L9605-40'][1] > 24 && /DP/.test(QUIZ[3].exp));
});
