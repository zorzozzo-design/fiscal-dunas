import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../normas.js';
const { checar, classificar, rito, crimesDe, basesApreensao, agravantes, feriado, idade, areasDoPonto, faixaLagoa } = globalThis.Normas;

// Abordagem base: duna fora de via, sem dano, quarta-feira de manhã.
const ab = (x = {}) => ({ data: '2026-11-04T10:00', lugar: { via: false, feicoes: [], ...x.lugar }, veiculo: { tipo: '4x4', ...x.veiculo },
  condutor: { cnhSit: 'Regular', cnhCat: 'B', nascimento: '1990-01-01', ...x.condutor }, proprietario: { ...x.proprietario },
  dano: { vegetacao: 'Nenhuma', ...x.dano }, condutas: { ...x.condutas }, apreensao: x.apreensao ?? null, reincidencia: x.reincidencia || '' });
const regras = (a, ctx) => checar(a, ctx).map(m => m.regra);
const tem = (a, r, ctx) => regras(a, ctx).includes(r);
const de = (a, r, ctx) => checar(a, ctx).filter(m => m.regra === r);

test('D01: fora de via avisa que o CTB administrativo não vale', () => {
  assert.ok(tem(ab(), 'D01'));
  assert.ok(!tem(ab({ lugar: { via: true } }), 'D01', { convenio: true }));
});

test('D02: em via sem convênio, não lavra AIT', () => {
  assert.ok(tem(ab({ lugar: { via: true } }), 'D02'));
  assert.ok(!tem(ab({ lugar: { via: true } }), 'D02', { convenio: true }));
});

test('D03: sulcos em duna frontal ou campo de dunas sugerem art. 63 com laudo', () => {
  const m = de(ab({ lugar: { feicoes: ['Campo de dunas móveis'] }, dano: { sulcos: true } }), 'D03');
  assert.equal(m[0].nivel, 'amarelo');
  assert.equal(m[0].crime, 'L9605-63');
  assert.ok(!tem(ab({ lugar: { feicoes: ['Restinga'] }, dano: { sulcos: true } }), 'D03'));
});

test('D04: restinga é APP até 300 m da preamar', () => {
  assert.equal(classificar({ feicoes: ['Restinga'], distPreamarM: 300 }).app[0][0], 'D04');
  assert.equal(classificar({ feicoes: ['Restinga'], distPreamarM: 301 }).app.length, 0);
  assert.ok(tem(ab({ lugar: { feicoes: ['Restinga'], distPreamarM: 120 }, dano: { vegetacao: 'Herbácea' } }), 'D04'));
});

test('D04: duna frontal e campo de dunas até 300 m também são restinga (Res. 303, art. 2º, VIII)', () => {
  assert.equal(classificar({ feicoes: ['Duna frontal'], distPreamarM: 150 }).app[0][0], 'D04');
  assert.equal(classificar({ feicoes: ['Campo de dunas móveis'], distPreamarM: 300 }).app[0][0], 'D04');
  assert.equal(classificar({ feicoes: ['Banhado'], distPreamarM: 100 }).app.map(a => a[0]).join(), 'D03', 'banhado segue a regra própria');
});

test('D04: distância estimada gera aviso; o dano em APP dos 300 m traz a dica do precedente', () => {
  const l = { feicoes: ['Restinga'], distPreamarM: 120 };
  assert.equal(de(ab({ lugar: { ...l, distMetodo: 'Estimativa' } }), 'D04').find(m => m.interno)?.nivel, 'amarelo');
  assert.ok(!de(ab({ lugar: { ...l, distMetodo: 'Trena' } }), 'D04').some(m => m.interno));
  assert.match(de(ab({ lugar: l, dano: { vegetacao: 'Herbácea' } }), 'D04')[0].dica, /não vinculante/);
});

test('D05: vegetação fixadora danificada = art. 50 e Dec. art. 56, em qualquer distância', () => {
  const m = de(ab({ lugar: { fixadora: true, distPreamarM: 2000 }, dano: { vegetacao: 'Herbácea', areaM2: 40 } }), 'D05')[0];
  assert.equal(m.nivel, 'vermelho');
  assert.equal(m.crime, 'L9605-50');
  assert.match(m.enquadramento, /art\. 56/);
  assert.ok(!tem(ab({ lugar: { fixadora: true } }), 'D05'), 'sem dano, sem enquadramento');
});

test('D05: veículo sobre duna frontal = dano presumido à vegetação fixadora', () => {
  const a = ab({ lugar: { feicoes: ['Duna frontal'] }, veiculo: { tipo: 'Quadriciclo' } });
  const m = de(a, 'D05')[0];
  assert.ok(m, 'duna frontal sem dano marcado gera D05');
  assert.equal(m.nivel, 'vermelho');
  assert.equal(m.crime, 'L9605-50');
  assert.match(m.texto, /duna frontal/i);
  assert.equal(rito(checar(a)).rito, 'TC');
  assert.ok(basesApreensao(a, checar(a)).find(b => b.base === 'penal').ok);
  assert.ok(!tem(a, 'D20'), 'não é mais "sem irregularidade"');
  assert.doesNotMatch(m.texto, /danific/, 'sem vegetação marcada, o documento não afirma o dano');
  const comVeg = de(ab({ lugar: { feicoes: ['Duna frontal'] }, dano: { vegetacao: 'Herbácea', areaM2: 40 } }), 'D05')[0].texto;
  assert.match(comVeg, /danificando a vegetação fixadora \(40 m²\)/);
});

test('D06: faixa da lagoa 100 m rural, 50 m até 20 ha, 30 m urbana', () => {
  assert.equal(faixaLagoa({ zona: 'rural' }), 100);
  assert.equal(faixaLagoa({ zona: 'rural', ate20ha: true }), 50);
  assert.equal(faixaLagoa({ zona: 'urbana' }), 30);
  assert.ok(tem(ab({ lugar: { lagoa: { distM: 80, zona: 'rural' } }, dano: { vegetacao: 'Herbácea' } }), 'D06'));
  assert.ok(!tem(ab({ lugar: { lagoa: { distM: 80, zona: 'rural', ate20ha: true } }, dano: { vegetacao: 'Herbácea' } }), 'D06'));
});

test('D07: UC dobra as multas; UC federal avisa competência', () => {
  const ms = de(ab({ lugar: { uc: 'federal', fixadora: true }, dano: { vegetacao: 'Herbácea' } }), 'D07');
  assert.equal(ms.length, 3, "dano, competência e enquadramento do ICMBio");
  assert.equal(ms[0].crime, 'L9605-40');
  assert.match(de(ab({ lugar: { uc: 'estadual', fixadora: true }, dano: { vegetacao: 'Herbácea' } }), 'D05')[0].enquadramento, /em dobro/);
});

test('D08: possível bem da União', () => assert.ok(tem(ab({ lugar: { marinha: true } }), 'D08')));

test('D09: até 2 anos somados é TC; acima, DP', () => {
  assert.equal(rito(checar(ab({ lugar: { fixadora: true }, dano: { vegetacao: 'Herbácea' } }))).rito, 'TC');
  const dois = checar(ab({ lugar: { fixadora: true }, dano: { vegetacao: 'Herbácea', tocaNinho: true } }));
  assert.equal(rito(dois).meses, 24);
  assert.equal(rito(dois).rito, 'TC');
  const tres = checar(ab({ lugar: { fixadora: true }, dano: { vegetacao: 'Herbácea', tocaNinho: true, areia: true } }));
  assert.equal(rito(tres).rito, 'DP');
  assert.equal(rito(checar(ab({ condutas: { embriaguez: true } }))).rito, 'DP');
  assert.equal(rito(checar(ab())).rito, null);
  const amarelo = rito(checar(ab({ lugar: { feicoes: ['Campo de dunas móveis'] }, dano: { sulcos: true } })));
  assert.equal(amarelo.rito, null);
  assert.equal(amarelo.seConfirmar, 'DP');
  assert.equal(crimesDe(dois).length, 2);
});

test('D10: bases de apreensão', () => {
  const crime = ab({ lugar: { fixadora: true }, dano: { vegetacao: 'Herbácea' } });
  const bs = basesApreensao(crime, checar(crime));
  assert.ok(bs.find(b => b.base === 'penal').ok);
  assert.ok(!bs.find(b => b.base === 'administrativa').ok, 'sem posse ilícita, alteração ou uso reiterado');
  assert.ok(!bs.find(b => b.base === 'transito').ok, 'fora de via');
  assert.ok(basesApreensao(ab(), [], { historico: 2 }).find(b => b.base === 'administrativa').ok);
  const via = ab({ lugar: { via: true }, veiculo: { semPlaca: true } });
  assert.ok(!basesApreensao(via, checar(via)).find(b => b.base === 'transito').ok, 'sem convênio');
  assert.ok(basesApreensao(via, checar(via, { convenio: true }), { convenio: true }).find(b => b.base === 'transito').ok);
});

test('D11: histórico do veículo ou da pessoa marca uso reiterado', () => {
  assert.ok(tem(ab(), 'D11', { historico: 1 }));
  assert.ok(!tem(ab(), 'D11'));
});

test('D12 e D15: agravantes', () => {
  const a = agravantes(ab({ data: 'x', reincidencia: '123/2025', lugar: { fixadora: true } }));
  assert.ok(a.some(x => x.startsWith('Reincidência')));
  assert.ok(a.includes('Área legalmente protegida'));
  assert.ok(agravantes({ ...ab(), data: '2026-11-08T10:00' }).includes('Domingo ou feriado'), 'domingo');
  assert.ok(agravantes({ ...ab(), data: '2026-11-20T10:00' }).includes('Domingo ou feriado'), 'Consciência Negra');
  assert.ok(agravantes({ ...ab(), data: '2026-04-03T10:00' }).includes('Domingo ou feriado'), 'Sexta-feira Santa de 2026');
  assert.ok(!feriado('2026-11-04'));
  assert.ok(agravantes({ ...ab(), data: '2026-11-04T19:30' }).includes('Período noturno (18h às 6h)'));
  assert.ok(agravantes({ ...ab(), data: '2026-11-04T05:59' }).includes('Período noturno (18h às 6h)'));
  assert.ok(!agravantes({ ...ab(), data: '2026-11-04T06:00' }).includes('Período noturno (18h às 6h)'));
});

test('D13: fiel depositário com histórico; valor do bem não é exigido', () => {
  assert.ok(tem(ab({ apreensao: { valor: 5000, fiel: { autuado: true } } }), 'D13', { historico: 1 }));
  assert.ok(!tem(ab({ apreensao: { valor: null } }), 'D14'));
});

test('D16: embriaguez é crime em qualquer local; infração só em via', () => {
  const fora = de(ab({ condutas: { embriaguez: true } }), 'D16')[0];
  assert.equal(fora.crime, 'CTB-306');
  assert.equal(fora.enquadramento, '');
  assert.match(de(ab({ lugar: { via: true }, condutas: { embriaguez: true } }), 'D16', { convenio: true })[0].enquadramento, /165/);
});

test('D17: menor conduzindo e art. 310 para quem entregou, em qualquer local', () => {
  assert.equal(idade('2010-11-05', '2026-11-04'), 15);
  const ms = de(ab({ condutor: { nascimento: '2010-01-01', cnhSit: 'Sem CNH' }, proprietario: { entregouDirecao: true } }), 'D17');
  assert.equal(ms.length, 2);
  assert.equal(ms[1].crime, 'CTB-310');
});

test('D18: sem placa só gera infração em via', () => {
  assert.equal(de(ab({ veiculo: { tipo: 'Quadriciclo', semPlaca: true } }), 'D18')[0].nivel, 'info');
  assert.equal(de(ab({ lugar: { via: true }, veiculo: { semPlaca: true } }), 'D18', { convenio: true })[0].norma, 'CTB, art. 230, IV');
  assert.equal(de(ab({ lugar: { via: true }, veiculo: { registro: 'Não licenciado' } }), 'D18', { convenio: true })[0].norma, 'CTB, art. 230, V');
});

test('D19: toca ou ninho; espécie ameaçada vale 250 UPF', () => {
  assert.match(de(ab({ dano: { tocaNinho: true } }), 'D19')[0].enquadramento, /25 UPF/);
  assert.match(de(ab({ dano: { tocaNinho: true, ameacada: true } }), 'D19')[0].enquadramento, /250 UPF/);
});

test('D20: sem irregularidade, orientação', () => {
  assert.ok(tem(ab(), 'D20'));
  assert.ok(!tem(ab({ lugar: { fixadora: true }, dano: { vegetacao: 'Herbácea' } }), 'D20'));
});

test('D21 e D22: trilha reiterada e Mata Atlântica em estágio médio', () => {
  assert.equal(de(ab({ lugar: { fixadora: true }, dano: { reiterada: true } }), 'D21')[0].crime, 'L9605-48');
  assert.equal(de(ab({ dano: { vegetacao: 'Arbustiva', estagio: 'Médio' } }), 'D22')[0].crime, 'L9605-38A');
  assert.ok(!tem(ab({ dano: { vegetacao: 'Herbácea', estagio: 'Médio' } }), 'D22'));
});

test('D23: extração de areia; art. 44 só em APP com floresta; em bem da União, Lei 8.176', () => {
  assert.deepEqual(de(ab({ dano: { areia: true } }), 'D23').map(m => m.crime), ['L9605-55']);
  assert.deepEqual(de(ab({ lugar: { feicoes: ['Duna frontal'], marinha: true }, dano: { areia: true } }), 'D23').map(m => m.crime), ['L9605-55', 'L8176-2']);
  assert.deepEqual(de(ab({ lugar: { feicoes: ['Restinga'], distPreamarM: 100 }, dano: { areia: true, vegetacao: 'Arbórea' } }), 'D23').map(m => m.crime), ['L9605-55', 'L9605-44']);
});

test('D24 a D27: fuga, evento, habilitação e condutas na via', () => {
  assert.equal(de(ab({ condutas: { fuga: true } }), 'D24')[0].crime, 'L9605-69');
  assert.ok(tem(ab({ condutas: { evento: true } }), 'D25'));
  assert.ok(!tem(ab({ condutor: { cnhSit: 'Sem CNH' } }), 'D26'), 'fora de via, sem CNH não é crime nem infração');
  assert.equal(de(ab({ lugar: { via: true }, condutor: { cnhSit: 'Sem CNH' }, condutas: { perigoDano: true } }), 'D26', { convenio: true })[0].crime, 'CTB-309');
  assert.ok(tem(ab({ lugar: { via: true }, veiculo: { tipo: 'Quadriciclo' }, condutor: { cnhCat: 'A' } }), 'D26', { convenio: true }));
  assert.ok(!tem(ab({ lugar: { via: true }, veiculo: { tipo: 'Quadriciclo' }, condutor: { cnhCat: 'AB' } }), 'D26', { convenio: true }));
  assert.ok(!tem(ab({ condutas: { manobra: true } }), 'D27'), 'manobra fora de via');
  assert.equal(de(ab({ condutas: { velocidadePessoas: true } }), 'D27')[0].crime, 'CTB-311');
});

test('GPS no corredor eólico dos Lençóis Cidreirenses', () => {
  assert.equal(areasDoPonto({ lat: -30.123, lon: -50.195 }).length, 1);
  assert.equal(areasDoPonto({ lat: -29.98, lon: -50.13 }).length, 0);
  assert.equal(areasDoPonto(null).length, 0);
});

test('D28: transitar na faixa de areia, com ou sem placa no local, é 187, I (Nota de Serviço 001/2026)', () => {
  const praia = { via: true, feicoes: ['Faixa de praia'], placaProibicao: true };
  const com = de(ab({ lugar: praia }), 'D28', { convenio: true })[0];
  assert.equal(com.nivel, 'vermelho');
  assert.match(com.norma, /9\.204/);
  assert.match(com.enquadramento, /187, I .*57461/);
  assert.equal(com.crime, '', 'não é crime');
  const sem = de(ab({ lugar: { ...praia, placaProibicao: false } }), 'D28', { convenio: true })[0];
  assert.equal(sem.nivel, 'vermelho');
  assert.match(sem.enquadramento, /187, I .*57461/);
  assert.doesNotMatch(sem.enquadramento, /193/);
  assert.match(sem.dica, /9\.204/);
  assert.match(de(ab({ lugar: { feicoes: ['Faixa de praia'] } }), 'D28')[0].enquadramento, /187, I/, 'faixa de areia vale mesmo sem marcar via');
  assert.ok(!tem(ab({ lugar: { via: true, feicoes: ['Restinga'] } }), 'D28', { convenio: true }));
});

test('D28: estacionado na faixa de areia, inciso do 181 pela placa (XVII, XVIII ou XIX); sem placa, só aviso', () => {
  const l = { via: true, feicoes: ['Faixa de praia'], placaProibicao: true };
  const m = de(ab({ lugar: l, condutas: { estacionado: true } }), 'D28', { convenio: true })[0];
  assert.match(m.enquadramento, /XVII .*55411.*XVIII .*55500.*XIX .*55680/, 'sem o tipo de placa, mostra os três');
  assert.match(m.enquadramento, /remoção/);
  const tipo = t => de(ab({ lugar: { ...l, tipoPlaca: t }, condutas: { estacionado: true } }), 'D28', { convenio: true })[0].enquadramento;
  assert.match(tipo('Estacionamento regulamentado'), /181, XVII \(cód\. 55411, grave\)/);
  assert.match(tipo('Proibido estacionar'), /181, XVIII \(cód\. 55500, média\)/);
  assert.match(tipo('Proibido parar e estacionar'), /181, XIX \(cód\. 55680, grave\)/);
  assert.match(m.dica, /placa/);
  const sem = de(ab({ lugar: { ...l, placaProibicao: false }, condutas: { estacionado: true } }), 'D28', { convenio: true });
  assert.ok(sem.every(x => x.interno), 'sem placa não há AIT de estacionamento');
});

test('D05: dano em duna gera AIT pela conduta, 187, I ou 181 (Nota de Serviço 001/2026)', () => {
  const m = de(ab({ lugar: { fixadora: true }, dano: { vegetacao: 'Herbácea' } }), 'D05')[0];
  assert.match(m.enquadramento, /187, I .*57461/);
  assert.match(m.enquadramento, /181/);
  assert.doesNotMatch(m.enquadramento, /54524/);
  assert.match(m.dica, /0800 906 6006/);
});

test('D27: manobra é crime do art. 308; AIT do 175, cód. 52741 ou 52742 (Nota de Serviço 001/2026)', () => {
  const m = de(ab({ lugar: { via: true }, condutas: { manobra: true } }), 'D27', { convenio: true })[0];
  assert.equal(m.crime, 'CTB-308');
  assert.match(m.enquadramento, /175 .*52741.*52742/);
  assert.doesNotMatch(m.enquadramento, /193/);
  assert.match(m.dica, /CNH/);
});

test('D18: sem placa, Talonário em "Novo Auto Sem Placa"', () => {
  assert.match(de(ab({ lugar: { via: true }, veiculo: { semPlaca: true } }), 'D18', { convenio: true })[0].dica, /Novo Auto Sem Placa/);
});

test('D28: Cidreira libera dois trechos da orla (Lei 628/1997, art. 4º)', () => {
  const m = de({ ...ab({ lugar: { via: true, feicoes: ['Faixa de praia'], placaProibicao: false } }), municipio: 'Cidreira' }, 'D28', { convenio: true });
  assert.ok(m.some(x => x.interno && /Maestro Medanha/.test(x.texto)));
});

test('D02: sem convênio também na faixa de areia e na duna (AIT da Nota de Serviço 001/2026)', () => {
  assert.ok(tem(ab({ lugar: { feicoes: ['Faixa de praia'] } }), 'D02'));
  assert.ok(!tem(ab({ lugar: { feicoes: ['Faixa de praia'] } }), 'D02', { convenio: true }));
});

// Orientação do ICMBio (PARNA da Lagoa do Peixe, nov/2026).
test('D07: UC federal traz o enquadramento do ICMBio (Dec. 6.514, arts. 90 e 91)', () => {
  const t = de(ab({ lugar: { uc: 'federal' } }), 'D07').map(m => m.texto).join(' ');
  assert.match(t, /Dec\. 6\.514\/2008, art\. 90/);
  assert.match(t, /art\. 91/);
  assert.ok(!de(ab({ lugar: { uc: 'estadual' } }), 'D07').some(m => /6\.514/.test(m.texto)));
});
test('D07: PARNA da Lagoa do Peixe tem as regras de trânsito do Parque', () => {
  const ms = de(ab({ lugar: { uc: 'federal', ucNome: 'PARNA da Lagoa do Peixe' } }), 'D07');
  assert.ok(ms.some(m => m.interno && /faixa de praia ao norte da barra/.test(m.texto)));
  assert.ok(ms.some(m => m.interno && /boa-fé/.test(m.texto)));
  assert.ok(ms.some(m => m.interno && /40 km\/h/.test(m.texto)));
  assert.ok(!de(ab({ lugar: { uc: 'federal', ucNome: 'REBIO X' } }), 'D07').some(m => /barra/.test(m.texto)));
});
test('zona de amortecimento: confira o ato que a criou', () => {
  const ms = de(ab({ lugar: { amortecimento: true } }), 'D07');
  assert.ok(ms.some(m => m.interno && /Lagoa do Peixe/.test(m.texto) && /Zona de Transição/.test(m.texto)));
  assert.ok(!tem(ab(), 'D07'));
});
test('D29: trilha antiga ou área consolidada não legaliza o tráfego', () => {
  const ms = de(ab({ lugar: { consolidada: true } }), 'D29');
  assert.ok(ms.length && ms.every(m => m.interno));
  assert.match(ms.map(m => m.texto).join(' '), /Súmula 613/);
  assert.match(ms.map(m => m.texto).join(' '), /art\. 61-A/);
  assert.ok(!tem(ab(), 'D29'));
});

// D30: ambiente protegido marcado nunca fica "Sem irregularidade".
test('D30: campo de dunas, banhado e fixadora sem dano marcado dão amarelo', () => {
  const caso = ab({ lugar: { feicoes: ['Campo de dunas móveis', 'Banhado'], fixadora: true } });
  const ms = checar(caso);
  const d30 = ms.filter(m => m.regra === 'D30');
  assert.equal(d30.length, 1);
  assert.equal(d30[0].nivel, 'amarelo');
  assert.ok(!d30[0].interno, 'é fato: vai para o histórico');
  assert.match(d30[0].texto, /campo de dunas móveis/);
  assert.match(d30[0].dica, /vegetação atingida/, 'fixadora marcada sem vegetação: pede para conferir');
  for (const f of ['Campo de dunas móveis', 'Banhado', 'Restinga', 'Capão de mata em margem de lagoa'])
    assert.ok(tem(ab({ lugar: { feicoes: [f] } }), 'D30'), f);
  assert.ok(tem(ab({ lugar: { fixadora: true } }), 'D30'));
  assert.ok(tem(ab({ lugar: { lagoa: { distM: 40, zona: 'rural' } } }), 'D30'), 'faixa de lagoa');
});
test('D30: some quando outra regra ambiental já acende, e não acende fora de ambiente protegido', () => {
  assert.ok(!tem(ab({ lugar: { feicoes: ['Campo de dunas móveis'], fixadora: true }, dano: { vegetacao: 'Herbácea' } }), 'D30'));
  assert.ok(!tem(ab({ lugar: { feicoes: ['Duna frontal'] } }), 'D30'), 'duna frontal já dá D05');
  assert.ok(!tem(ab({ lugar: { feicoes: ['Banhado'] }, dano: { sulcos: true } }), 'D30'), 'sulcos já dão D03');
  assert.ok(!tem(ab(), 'D30'));
  assert.ok(!tem(ab({ lugar: { feicoes: ['Faixa de praia'] } }), 'D30'), 'praia tem a D28');
});
test('D30: vegetação não informada pede para informar; "Nenhuma" escolhida aponta a contradição', () => {
  const dica = veg => de(ab({ lugar: { feicoes: ['Banhado'], fixadora: true }, dano: { vegetacao: veg } }), 'D30')[0].dica;
  assert.match(dica(''), /Informe a vegetação atingida no bloco 4/);
  assert.match(dica('Nenhuma'), /marcou Nenhuma/);
});

// Lei 15.587/2026 (DOU 16/12/2026): art. 29 passa a reclusão de 2 a 5 anos. Não retroage.
test('D19: ninho ou toca a partir de 16/12/2026 vai para a DP (Lei 15.587/2026)', () => {
  const antes = checar(ab({ dano: { tocaNinho: true } })), depois = checar({ ...ab({ dano: { tocaNinho: true } }), data: '2026-12-16T09:00' });
  assert.equal(rito(antes).rito, 'TC');
  assert.equal(rito(depois).rito, 'DP');
  assert.match(crimesDe(depois)[0].nome, /Lei 15\.587\/2026/);
  assert.ok(!/15\.587/.test(crimesDe(antes)[0].nome));
});
