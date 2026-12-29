// Aba Infrações: códigos de enquadramento de trânsito mais comuns na orla.
// Fontes: CTB (Planalto) para natureza, fator, medida e valores (arts. 258 e 259); tabela de códigos da Portaria Denatran 3/2016.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../normas.js';
const { INFRACOES, valorMulta, MULTA_BASE } = globalThis.Normas;

const frases = t => t.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔ"])/).filter(Boolean);
const palavras = f => f.split(/\s+/).filter(Boolean).length;

test('valores do CTB, art. 258 (Lei 13.281/2016)', () => {
  assert.deepEqual(MULTA_BASE, { Gravíssima: 293.47, Grave: 195.23, Média: 130.16, Leve: 88.38 });
  assert.equal(valorMulta('Gravíssima', 3), 880.41);
  assert.equal(valorMulta('Gravíssima', 10), 2934.7);
  assert.equal(valorMulta('Gravíssima', 2), 586.94);
  assert.equal(valorMulta('Média'), 130.16);
});

test('cada infração tem código, título, amparo, natureza e descrição', () => {
  assert.ok(INFRACOES.length >= 20);
  const cods = new Set();
  for (const i of INFRACOES) {
    assert.match(i.cod, /^\d{3}-\d{2}$/, i.cod);
    assert.ok(!cods.has(i.cod), `código repetido: ${i.cod}`); cods.add(i.cod);
    assert.ok(i.titulo && i.amparo && i.infrator && i.orgao && i.quando, i.cod);
    assert.ok(MULTA_BASE[i.nat], `${i.cod}: natureza ${i.nat}`);
    assert.ok([1, 2, 3, 10].includes(i.fator ?? 1), i.cod);
  }
});

test('códigos usados pela Nota de Serviço 001/2026 e pelo painel estão na aba', () => {
  const cods = INFRACOES.map(i => i.cod);
  for (const c of ['574-61', '581-95', '554-11', '555-00', '556-80', '527-41', '527-42']) assert.ok(cods.includes(c), c);
  // "placa" na Nota é a sinalização do local: a aba não pode ligar o 581-95 ao veículo sem placa de identificação.
  assert.ok(!INFRACOES.some(i => /veículo sem placa na faixa|veículo com placa (estacionado|transitando)/i.test(i.quando)));
});

test('descrições seguem o ASD-STE100: frases com até 25 palavras', () => {
  const longas = INFRACOES.flatMap(i => frases(i.quando)).filter(f => palavras(f) > 25);
  assert.deepEqual(longas, []);
});

test('procedimento criminal: crime existe e rito segue a Lei 9.099/95, art. 61', () => {
  const { CRIMES } = globalThis.Normas;
  const por = c => INFRACOES.find(i => i.cod === c);
  for (const i of INFRACOES) {
    if (i.crime) { assert.ok(CRIMES[i.crime], `${i.cod}: ${i.crime}`); assert.equal(i.crimeRito, CRIMES[i.crime][1] <= 24 ? 'TC' : 'DP', i.cod); }
    else assert.equal(i.crimeRito, '', i.cod);
  }
  assert.equal(por('516-91').crimeRito, 'DP'); // art. 306: até 3 anos
  assert.equal(por('527-42').crimeRito, 'DP'); // art. 308: até 3 anos
  assert.equal(por('501-00').crimeRito, 'TC'); // art. 309: até 1 ano
  assert.equal(por('506-10').crimeRito, 'TC'); // art. 310: até 1 ano
  assert.equal(por('639-44').crimeRito, 'TC'); // art. 311: até 1 ano
  assert.equal(por('658-00').crimeRito, '');
  const longas = INFRACOES.flatMap(i => frases(i.crimeSe || '')).filter(f => palavras(f) > 25);
  assert.deepEqual(longas, []);
});
