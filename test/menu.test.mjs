// Menu superior: ordem das abas pedida pelo Rafael (Infrações antes do Guia).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('menu: Abordagens, Infrações, Guia e Dados, nesta ordem', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const abas = [...html.match(/<div class="nav-abas">(.*?)<\/div>/s)[1].matchAll(/href="([^"]+)">([^<]+)</g)].map(m => `${m[2]} ${m[1]}`);
  assert.deepEqual(abas, ['Abordagens #/', 'Infrações #/infracoes', 'Guia #/guia', 'Dados #/dados']);
});
