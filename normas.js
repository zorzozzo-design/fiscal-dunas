// Classificação do local e regras D01 a D28, checadas ao vivo na abordagem.
// Fonte de cada regra: documento "Fiscal Dunas: base legal e regras do app". Indica e sugere enquadramento, não autua.
(() => {

// Crimes usados nas regras: pena máxima em meses (para o rito, Lei 9.099/95, art. 61).
const CRIMES = {
  'L9605-29': ['Lei 9.605/98, art. 29, §1º, II (destruir ninho, abrigo ou criadouro; reclusão de 2 a 5 anos, Lei 15.587/2026)', 60],
  'L9605-29-ant': ['Lei 9.605/98, art. 29, §1º, II (destruir ninho, abrigo ou criadouro; fato antes de 16/12/2026)', 12],
  'L9605-38A': ['Lei 9.605/98, art. 38-A (vegetação de Mata Atlântica em estágio médio ou avançado)', 36],
  'L9605-40': ['Lei 9.605/98, art. 40 (dano a Unidade de Conservação)', 60],
  'L9605-44': ['Lei 9.605/98, art. 44 (extrair areia de APP sem autorização)', 12],
  'L9605-48': ['Lei 9.605/98, art. 48 (impedir a regeneração natural)', 12],
  'L9605-50': ['Lei 9.605/98, art. 50 (danificar vegetação fixadora de dunas)', 12],
  'L9605-55': ['Lei 9.605/98, art. 55 (extração mineral sem autorização)', 12],
  'L9605-63': ['Lei 9.605/98, art. 63 (alterar local especialmente protegido)', 36],
  'L9605-69': ['Lei 9.605/98, art. 69 (obstar ou dificultar a fiscalização)', 36],
  'L8176-2': ['Lei 8.176/91, art. 2º (usurpação de bem da União)', 60],
  'CTB-306': ['CTB, art. 306 (embriaguez ao volante)', 36],
  'CTB-308': ['CTB, art. 308 (racha ou manobra de perícia com risco)', 36],
  'CTB-309': ['CTB, art. 309 (dirigir sem habilitação gerando perigo de dano)', 12],
  'CTB-310': ['CTB, art. 310 (entregar a direção a não habilitado)', 12],
  'CTB-311': ['CTB, art. 311 (velocidade incompatível onde há concentração de pessoas)', 12],
};
const DEC = 'Dec. RS 55.374/2020';
const FEICOES = ['Duna frontal', 'Campo de dunas móveis', 'Banhado', 'Capão de mata em margem de lagoa', 'Restinga', 'Faixa de praia'];
// Lei 15.434/2020, art. 208: ambientes da Zona Costeira com uso restrito ao que garanta a conservação.
const PROTEGIDAS = new Set(['Duna frontal', 'Campo de dunas móveis', 'Banhado', 'Capão de mata em margem de lagoa']);
const ORIENTACAO = 'Nota de Serviço 001/2ª Cia/1º BPAmb/2026';
// Estacionar na faixa de areia: o inciso do art. 181 segue a placa do local (Nota de Serviço 001/2026, item 3, b).
const PLACAS_181 = { 'Estacionamento regulamentado': ['XVII', '55411', 'grave'], 'Proibido estacionar': ['XVIII', '55500', 'média'], 'Proibido parar e estacionar': ['XIX', '55680', 'grave'] };
const AIT_181 = tipo => PLACAS_181[tipo] ? `CTB, art. 181, ${PLACAS_181[tipo][0]} (cód. ${PLACAS_181[tipo][1]}, ${PLACAS_181[tipo][2]})`
  : 'CTB, art. 181, XVII (cód. 55411), XVIII (cód. 55500) ou XIX (cód. 55680), conforme a placa';
const semAcentoN = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
// Res. CONAMA 303/2002, art. 2º, VIII: a restinga inclui as dunas; até 300 m da preamar é APP (art. 3º, IX, a).
const RESTINGA_300 = ['Restinga', 'Duna frontal', 'Campo de dunas móveis'];
const METODOS_PREAMAR = ['', 'GPS e camada de preamar', 'Trena', 'Imagem de satélite', 'Estimativa'];
const TIPOS_SEM_PLACA = new Set(['Quadriciclo', 'UTV ou ATV', 'Moto de trilha']);

// Diretrizes Ambientais do Litoral Norte (SEMA/FEPAM, 2024), diretriz 1.3: corredor de alimentação eólica dos Lençóis
// Cidreirenses, entre a Lagoa Fortaleza e o oceano (pontos 1, 2, 4 e 3, SIRGAS 2000).
const CORREDOR_LENCOIS = [[-30.107732, -50.17516], [-30.121254, -50.209191], [-30.138707, -50.211827], [-30.127295, -50.183178]];
const noPoligono = (p, vs) => { let d = false; for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
  const [yi, xi] = vs[i], [yj, xj] = vs[j]; if ((yi > p[0]) !== (yj > p[0]) && p[1] < (xj - xi) * (p[0] - yi) / (yj - yi) + xi) d = !d; } return d; };
const areasDoPonto = gps => gps && noPoligono([gps.lat, gps.lon], CORREDOR_LENCOIS)
  ? ['Corredor de alimentação eólica dos Lençóis Cidreirenses (Diretrizes Ambientais do Litoral Norte, diretriz 1.3)'] : [];

// Código Florestal, art. 4º, II: faixa da lagoa natural (rural 100 m, ou 50 m até 20 ha; urbana 30 m).
const faixaLagoa = l => l.zona === 'urbana' ? 30 : l.ate20ha ? 50 : 100;

// Perguntas 1 a 6 da classificação do local.
function classificar(lugar = {}) {
  const fs = lugar.feicoes || [], app = [];
  // [regra, motivo, norma]: a regra da APP que vale para o dano.
  if (lugar.fixadora) app.push(['D05', 'Vegetação fixadora de dunas', 'Lei 12.651/2012, art. 4º, VI']);
  const rest = fs.find(f => RESTINGA_300.includes(f));
  if (rest && lugar.distPreamarM != null && lugar.distPreamarM <= 300)
    app.push(['D04', `${rest} a ${lugar.distPreamarM} m da preamar máxima`, 'Res. CONAMA 303/2002, art. 3º, IX; STJ, REsp 1.827.303/SC']);
  if (lugar.lagoa?.distM != null && lugar.lagoa.distM <= faixaLagoa(lugar.lagoa))
    app.push(['D06', `A ${lugar.lagoa.distM} m da lagoa (faixa de ${faixaLagoa(lugar.lagoa)} m)`, 'Lei 12.651/2012, art. 4º, II']);
  if (fs.includes('Banhado')) app.push(['D03', 'Banhado', 'Lei 15.434/2020, art. 144']);
  return { via: !!lugar.via, zonaCosteira: fs.some(f => PROTEGIDAS.has(f)), app, uc: lugar.uc || '', marinha: !!lugar.marinha, privada: !!lugar.privada };
}

// Páscoa (algoritmo de Meeus) para a Sexta-feira Santa.
function pascoa(a) {
  const b = Math.floor(a / 100), c = a % 100, d = (19 * (a % 19) + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7, f = d + e - 7 * Math.floor(((a % 19) + 11 * d + 22 * e) / 451) + 114;
  return new Date(Date.UTC(a, Math.floor(f / 31) - 1, (f % 31) + 1));
}
// Feriados nacionais e o estadual de 20/09 (Lei RS 4.850/1964).
const FIXOS = ['01-01', '04-21', '05-01', '09-07', '09-20', '10-12', '11-02', '11-15', '11-20', '12-25'];
function feriado(dia) {
  if (FIXOS.includes(dia.slice(5, 10))) return true;
  const s = pascoa(+dia.slice(0, 4)); s.setUTCDate(s.getUTCDate() - 2);
  return s.toISOString().slice(0, 10) === dia.slice(0, 10);
}
const diaSemana = dia => new Date(dia.slice(0, 10) + 'T12:00Z').getUTCDay();

// Agravantes do Dec. RS 55.374/2020, art. 6º, que o app identifica sozinho.
function agravantes(ab, ctx = {}) {
  const c = classificar(ab.lugar), out = [], data = ab.data || '';
  if (ab.reincidencia) out.push(`Reincidência (auto nº ${ab.reincidencia}, art. 21)`);
  if (c.zonaCosteira || c.app.length) out.push('Área legalmente protegida');
  if (c.uc || ab.lugar?.amortecimento) out.push('Unidade de Conservação ou zona de amortecimento');
  if (ab.condutas?.fuga) out.push('Obstrução da fiscalização');
  if (ab.dano?.ameacada) out.push('Espécie ameaçada');
  if (ab.dano?.tocaNinho) out.push('Sítio reprodutivo de fauna');
  if (data && (diaSemana(data) === 0 || feriado(data))) out.push('Domingo ou feriado');
  const h = +data.slice(11, 13);
  if (data.length >= 13 && (h >= 18 || h < 6)) out.push('Período noturno (18h às 6h)');
  return out;
}

const idade = (nasc, data) => {
  if (!nasc || !data) return null;
  let a = +data.slice(0, 4) - +nasc.slice(0, 4);
  if (data.slice(5, 10) < nasc.slice(5, 10)) a--;
  return a;
};

// Regras. ctx: { convenio: município com convênio de trânsito, historico: abordagens anteriores do mesmo veículo ou pessoa }.
function checar(ab, ctx = {}) {
  const out = [];
  // texto = o fato (vai para notificação e BO); dica = orientação ao agente (só no painel); interno = aviso do app, fora dos documentos.
  const add = (regra, nivel, texto, norma, enquadramento = '', crime = '', dica = '', interno = false) => out.push({ regra, nivel, texto, norma, enquadramento, crime, dica, interno });
  const aviso = (regra, nivel, texto, norma) => add(regra, nivel, texto, norma, '', '', '', true);
  const c = classificar(ab.lugar), d = ab.dano || {}, v = ab.veiculo || {}, k = ab.condutas || {}, cond = ab.condutor || {};
  const ehApp = c.app.length > 0, ap300 = c.app.some(a => a[0] === 'D04');
  const comDano = d.vegetacao && d.vegetacao !== 'Nenhuma';
  const emUc = !!c.uc;
  const dobro = emUc ? ' (em dobro: UC, art. 108)' : '';

  // D01 e D02: a matriz de trânsito administrativa só vale em via e com convênio.
  // A Nota de Serviço 001/2026 também manda lavrar AIT na faixa de areia e na duna com dano: o convênio vale ali também.
  const fsD02 = ab.lugar?.feicoes || [];
  if ((c.via || fsD02.includes('Faixa de praia') || fsD02.includes('Duna frontal') || ab.lugar?.fixadora) && !ctx.convenio) aviso('D02', 'amarelo', 'Este município está sem convênio de trânsito. Não lavre AIT. Registre o fato e chame o órgão de trânsito.', 'CTB, art. 23, III');
  if (!c.via) aviso('D01', 'info', 'Fora de via, o CTB em regra não tem infração administrativa. Exceções da 2ª Cia: faixa de areia (D28) e duna com dano (D05).', 'CTB, arts. 1º e 2º');

  // D03: duna frontal, campo de dunas móveis, banhado ou capão de mata (Zona Costeira).
  if (c.zonaCosteira && d.sulcos)
    add('D03', 'amarelo', 'Sulcos, rampas ou cortes em ambiente especialmente protegido da Zona Costeira.',
      'Lei 15.434/2020, art. 208', `Infração: ${DEC}, art. 89 (500 a 10.000 UPF)${dobro}`, 'L9605-63', 'Enquadre só com laudo da alteração.');

  // D04 a D06: APP. Dano com vegetação fixadora = art. 50; outra APP = Dec. art. 56, crime a conferir.
  // Veículo sobre duna frontal (faixa da preamar) sempre danifica a vegetação fixadora: dano presumido.
  const dunaFrontal = (ab.lugar?.feicoes || []).includes('Duna frontal');
  const area = d.areaM2 ? ` (${d.areaM2} m²)` : '';
  if (dunaFrontal || (comDano && ab.lugar?.fixadora))
    // O documento só afirma o dano depois que o agente marca a vegetação atingida.
    add('D05', 'vermelho', dunaFrontal ? `Veículo sobre duna frontal, na faixa da preamar${comDano ? `, danificando a vegetação fixadora${area}` : ''}.` : `Vegetação fixadora de dunas danificada${area}.`,
      'Lei 12.651/2012, art. 4º, VI', `Infração: ${DEC}, art. 56 (250 a 2.500 UPF por ha ou fração)${dobro}. AIT pela conduta: transitar, CTB, art. 187, I (cód. 57461); estacionar, ${AIT_181(ab.lugar?.tipoPlaca)}. ${ORIENTACAO}`, 'L9605-50',
      (dunaFrontal ? 'O painel presume o dano. Marque a vegetação atingida. Descreva no histórico a vegetação esmagada. Fotografe o rastro.' : 'Descreva a vegetação. Fotografe o dano. Peça perícia.')
      + ' Para recolher, chame o Detran/RS (0800 906 6006). Sem recolhimento, o condutor fica como fiel depositário.');
  else if (comDano && ehApp)
    add(c.app[0][0], 'vermelho', `Vegetação nativa danificada em APP (${c.app.map(a => a[1].toLowerCase()).join('; ')}).`,
      c.app.map(a => a[2]).join('; '), `Infração: ${DEC}, art. 56 (250 a 2.500 UPF por ha ou fração)${dobro}. Crime a conferir: art. 48 ou art. 38`, '',
      ap300 ? 'A APP dos 300 m vem de um precedente da 2ª Turma do STJ, não vinculante. Registre a medição e a vegetação de restinga.' : '');
  if (ap300 && ab.lugar.distMetodo === 'Estimativa')
    aviso('D04', 'amarelo', 'A distância da preamar é uma estimativa. Meça com GPS e camada, trena ou imagem. Sem medição, a APP dos 300 m fica fraca.', 'Res. CONAMA 303/2002, art. 3º, IX, a');
  if (d.reiterada && (ehApp || c.zonaCosteira))
    add('D21', 'amarelo', 'Trilha usada de forma reiterada, mantendo o solo nu, impedindo a regeneração natural.',
      'Lei 9.605/98, art. 48', `Infração: ${DEC}, art. 65 (250 UPF por ha ou fração)${dobro}`, 'L9605-48', 'Fotografe o ponto em datas diferentes e registre as datas. O TJRS exige prova pericial do impedimento.');
  if (comDano && ['Arbustiva', 'Arbórea'].includes(d.vegetacao) && ['Médio', 'Avançado'].includes(d.estagio))
    add('D22', 'vermelho', `Restinga ${d.vegetacao.toLowerCase()} em estágio ${d.estagio.toLowerCase()} de regeneração (Mata Atlântica) danificada.`,
      'Lei 11.428/2006', `Infração: ${DEC}, art. 58 (300 UPF/ha + 50 UPF/ha por ser Mata Atlântica)${dobro}`, 'L9605-38A', 'Peça laudo do estágio de regeneração.');

  // D30: ambiente protegido marcado sem dano constatado. Nunca fica "Sem irregularidade": o agente confere o local.
  const ambientes = [...new Set([...(ab.lugar?.feicoes || []).filter(f => f !== 'Faixa de praia').map(f => f.toLowerCase()),
    ...(ab.lugar?.fixadora ? ['vegetação fixadora de dunas'] : []), ...c.app.filter(a => a[0] === 'D06').map(a => a[1].toLowerCase())])];
  if (ambientes.length && !out.some(m => !m.interno && ['D03', 'D04', 'D05', 'D06', 'D21', 'D22'].includes(m.regra)))
    add('D30', 'amarelo', `Veículo em ambiente protegido (${ambientes.join('; ')}), sem dano constatado até o momento.`,
      [...new Set([c.zonaCosteira && 'Lei 15.434/2020, art. 208', (ab.lugar?.feicoes || []).includes('Restinga') && 'Lei 11.428/2006', ...c.app.map(a => a[2])].filter(Boolean))].join('; '), '', '',
      'Verifique dano à vegetação, sulcos, rastros e fauna. Com dano, marque no bloco Dano. Sem dano, oriente e registre a orientação.'
      + (ab.lugar?.fixadora && !comDano ? (d.vegetacao === 'Nenhuma' ? ' A vegetação fixadora está marcada, mas a vegetação atingida marcou Nenhuma. Confira.'
        : ' A vegetação fixadora está marcada. Informe a vegetação atingida no bloco 4.') : ''));

  // D07: Unidade de Conservação.
  if (emUc) {
    add('D07', comDano ? 'vermelho' : 'amarelo', `Tráfego de veículo dentro de Unidade de Conservação ${c.uc}${ab.lugar.ucNome ? ` (${ab.lugar.ucNome})` : ''}${comDano ? ', com dano' : ''}.`,
      `${DEC}, arts. 106 e 108`, `Infração: ${DEC}, art. 106 (25 a 500 UPF)`, comDano ? 'L9605-40' : '', 'Em UC, as multas dobram.');
    if (c.uc === 'federal') {
      aviso('D07', 'amarelo', 'A UC é federal. O caso é da Justiça Federal e do ICMBio. Comunique o ICMBio.', 'CF/88, art. 109, IV');
      aviso('D07', 'info', 'O ICMBio enquadra no Dec. 6.514/2008, art. 90, a conduta contra o plano de manejo (R$ 500 a R$ 10.000). Com dano, art. 91 (R$ 200 a R$ 100.000).', 'Dec. 6.514/2008, arts. 90 e 91');
    }
    // Orientação do ICMBio ao 4º Pel (nov/2026).
    if (semAcentoN(ab.lugar.ucNome).includes('lagoa do peixe')) {
      aviso('D07', 'info', 'No PARNA da Lagoa do Peixe, o veículo só anda nas estradas permitidas e na faixa de praia ao norte da barra. Duna é proibida para 4x4, quadriciclo e moto.', 'Plano de Manejo do PARNA da Lagoa do Peixe; orientação do ICMBio');
      aviso('D07', 'info', 'O Plano de Manejo cita a trilha do Talha-mar e a trilha das Dunas, com limite de 40 km/h. Sem radar, a prova da velocidade é fraca.', 'Plano de Manejo do PARNA da Lagoa do Peixe, Encarte 6');
      aviso('D07', 'info', 'O ICMBio orienta o turista de boa-fé sem dano. Na reincidência, multa. Pescador do Termo de Compromisso pode levar o pescado pelas duas trilhas.', 'Orientação do ICMBio; Termo de Compromisso, cláusula 15ª');
    }
  }
  // Zona de amortecimento só existe com ato que a cria (plano de manejo ou ato próprio).
  if (ab.lugar?.amortecimento)
    aviso('D07', 'amarelo', 'Confira o ato que criou a zona de amortecimento. O CNUC não registra zona de amortecimento do PARNA da Lagoa do Peixe. O ICMBio mapeia só uma Zona de Transição, de 1999. Na dúvida, use a APP do local e consulte o ICMBio.', 'Lei 9.985/2000, art. 25; CNUC');
  // D29: trilha antiga ou área consolidada.
  if (ab.lugar?.consolidada) {
    aviso('D29', 'amarelo', 'Trilha antiga não vira trilha legal. No direito ambiental não há fato consumado (STJ, Súmula 613). Se o tráfego impede a regeneração, veja a D21.', 'STJ, Súmula 613');
    aviso('D29', 'info', 'Em passeio comercial, a defesa pode alegar ecoturismo em área rural consolidada (Lei 12.651, art. 61-A). A tese exige uso antes de 22/07/2008 e CAR.', 'Lei 12.651/2012, arts. 3º, IV, e 61-A');
    aviso('D29', 'info', 'A lei só fixa a recomposição de margem de rio, lagoa, nascente e vereda. Para duna e restinga fixadora, a tese é fraca, mas o tema é controverso.', 'Lei 12.651/2012, arts. 61-A e 63');
  }
  // D08: bem da União.
  if (c.marinha) aviso('D08', 'amarelo', 'O local pode ser terreno de marinha ou lagoa ligada ao mar. Então o caso pode ser federal. Comunique a PF ou o MPF, além da DP.', 'STJ, RHC 50.692/SC; AREsp 2.313.729/SP');

  // Extração de areia.
  if (d.areia) {
    add('D23', 'vermelho', `Extração de areia${d.areiaM3 ? ` (${d.areiaM3} m³)` : ''} sem autorização.`, 'Lei 9.605/98, art. 55',
      `Infração: ${DEC}, art. 78 (75 a 150 UPF por ha ou fração)${dobro}`, 'L9605-55');
    // Art. 44 fala em extrair "de florestas" de preservação permanente: só com vegetação arbórea em APP.
    if (ehApp && d.vegetacao === 'Arbórea') add('D23', 'vermelho', 'Extração de areia em APP com floresta.', 'Lei 9.605/98, art. 44', `Infração: ${DEC}, art. 64 (250 a 2.500 UPF por ha ou fração)${dobro}`, 'L9605-44');
    if (c.marinha) add('D23', 'amarelo', 'Areia retirada de possível bem da União: usurpação.', 'Lei 8.176/91, art. 2º', '', 'L8176-2');
  }

  // D19: toca ou ninho.
  if (d.tocaNinho)
    add('D19', 'vermelho', `Toca, ninho ou abrigo destruído${d.especie ? ` (${d.especie})` : ''}${d.ameacada ? ', espécie ameaçada' : ''}.`, 'Lei 9.605/98, art. 29, §1º, II',
      `Infração: ${DEC}, art. 38, §3º (${d.ameacada ? 250 : 25} UPF por indivíduo)${dobro}`,
      // Lei 15.587/2026, em vigor em 16/12/2026: pena maior, não retroage.
      (ab.data || '') >= '2026-12-16' ? 'L9605-29' : 'L9605-29-ant');

  if (k.fuga) add('D24', 'vermelho', 'Fuga, desobediência ou embaraço à fiscalização.', 'Lei 9.605/98, art. 69', `Infração: ${DEC}, art. 93 (25 a 5.000 UPF)`, 'L9605-69');
  if (k.evento) add('D25', 'amarelo', 'Passeio ou evento organizado na área.', 'Lei 9.605/98, art. 2º; Lei 15.434/2020, art. 49', '', '', 'O organizador responde como coautor. Em UC, o evento precisa de autorização do gestor.');

  // D16: embriaguez vale em qualquer local.
  if (k.embriaguez) add('D16', 'vermelho', 'Condutor com sinais de embriaguez.', 'CTB, art. 306', c.via ? 'Infração: CTB, art. 165 (gravíssima x10, suspensão)' : '', 'CTB-306', 'É crime em qualquer local. Conduza à DP.');
  if (k.recusaTeste && c.via) add('D16', 'vermelho', 'Recusa ao teste de alcoolemia.', 'CTB, art. 165-A', 'Infração: gravíssima x10, suspensão');

  // D17: menor conduzindo e direção sem habilitação.
  const anos = idade(cond.nascimento, ab.data);
  const semCnh = ['Sem CNH', 'Suspensa', 'Cassada'].includes(cond.cnhSit);
  if (anos != null && anos < 18) add('D17', 'vermelho', `Condutor com ${anos} anos.`, 'Lei 8.069/90', '', '', 'É ato infracional (ECA). Chame o responsável.');
  if ((semCnh || (anos != null && anos < 18)) && ab.proprietario?.entregouDirecao)
    add('D17', 'vermelho', 'Direção do veículo entregue a pessoa não habilitada.', 'CTB, art. 310; STJ, Súmula 575', '', 'CTB-310', 'Vale em qualquer local. Não exige prova de perigo.');
  if (semCnh && c.via && !(anos != null && anos < 18)) {
    if (k.perigoDano) add('D26', 'vermelho', 'Direção sem habilitação gerando perigo de dano.', 'CTB, art. 309', '', 'CTB-309');
    add('D26', 'vermelho', cond.cnhSit === 'Sem CNH' ? 'Condutor sem CNH.' : `CNH ${cond.cnhSit.toLowerCase()}.`,
      cond.cnhSit === 'Sem CNH' ? 'CTB, art. 162, I' : 'CTB, art. 162, II', 'Infração: gravíssima x3; retenção do veículo');
  }
  if (c.via && v.tipo === 'Quadriciclo' && cond.cnhCat && !/[BCDE]/.test(cond.cnhCat) && !semCnh)
    add('D26', 'vermelho', `Quadriciclo exige CNH B; condutor tem ${cond.cnhCat}.`, 'CTB, art. 162, III; Res. CONTRAN 573/2015', 'Infração: gravíssima x2; retenção');

  // D18: veículo sem placa ou sem licenciamento.
  if (v.semPlaca || ['Sem registro', 'Não licenciado'].includes(v.registro)) {
    if (c.via) add('D18', 'vermelho', v.semPlaca ? 'Veículo sem placa em via.' : `Veículo ${v.registro.toLowerCase()} em via.`,
      v.semPlaca ? 'CTB, art. 230, IV' : 'CTB, art. 230, V', 'Infração: gravíssima; remoção do veículo', '',
      v.semPlaca ? 'No Talonário, use "Novo Auto Sem Placa". Lance chassi, cor, marca e modelo.' : '');
    else aviso('D18', 'info', `Veículo ${v.semPlaca ? 'sem placa' : v.registro.toLowerCase()} fora de via. Só registre o fato.${TIPOS_SEM_PLACA.has(v.tipo) ? ' A Res. CONTRAN 1.023/2026 não autoriza este veículo em duna.' : ''}`, 'CTB, art. 1º');
  }
  if (c.via) {
    if (k.semCapacete) add('D27', 'vermelho', 'Sem capacete.', 'CTB, art. 244, I', 'Infração: gravíssima, suspensão; retenção');
    if (k.manobra) add('D27', 'vermelho', 'Manobra perigosa (zerinho, cavalo de pau, arrancada), com risco à incolumidade pública ou privada.', 'CTB, art. 308',
      `AIT: CTB, art. 175 (cód. 52741 arrancada brusca; cód. 52742 derrapagem ou frenagem com deslizamento), gravíssima x10. Lavre também o AIT do local. ${ORIENTACAO}`, 'CTB-308',
      'Dê voz de prisão e conduza à DP. Qualifique as testemunhas do perigo. Recolha a CNH e remova o veículo.');
    if (k.racha) add('D27', 'vermelho', 'Racha ou disputa na via.', 'CTB, art. 308', 'Infração: CTB, art. 173 ou 174', 'CTB-308');
  }
  if (k.velocidadePessoas) add('D27', 'vermelho', 'Velocidade incompatível onde há concentração de pessoas.', 'CTB, art. 311', '', 'CTB-311',
    'Faça o BOTC. Qualifique as testemunhas do risco.');

  // D11 a D13: histórico do veículo e da pessoa.
  if (ctx.historico) aviso('D11', 'amarelo', `${ctx.historico} abordage${ctx.historico > 1 ? 'ns anteriores' : 'm anterior'} do mesmo veículo ou pessoa. Isso indica uso reiterado.`, `${DEC}, art. 24, III`);
  if (ab.apreensao?.fiel?.autuado && ctx.historico)
    aviso('D13', 'amarelo', 'O fiel depositário é um autuado com histórico. Há risco de nova infração. Nomeie outro depositário.', `${DEC}, art. 141; STJ, Tema 1043`);

  // D28: praia balneária. Lei RS 9.204/1991, art. 1º: veículo proibido; o município demarca e sinaliza. A lei não tem sanção própria.
  if ((ab.lugar?.feicoes || []).includes('Faixa de praia')) {
    // Procedimento da ${ORIENTACAO}, item 3, a e b. "Placa" aqui é a sinalização vertical do local, não a placa do veículo.
    const placa = ab.lugar.placaProibicao, parado = ab.condutas?.estacionado;
    if (parado && placa)
      add('D28', 'vermelho', 'Veículo estacionado na faixa de areia, em trecho com placa de sinalização.', 'Lei RS 9.204/1991, art. 1º',
        `AIT: ${AIT_181(ab.lugar.tipoPlaca)}; remoção se o condutor não estiver. ${ORIENTACAO}`, '', 'Cite no AIT a placa da entrada de acesso à faixa de areia.');
    else if (parado)
      aviso('D28', 'amarelo', 'Veículo estacionado na faixa de areia sem placa no local. O AIT do art. 181 exige a placa. Oriente e registre.', `${ORIENTACAO}, item 3, b`);
    else
      add('D28', 'vermelho', `Veículo transitando na faixa de areia${placa ? ', em trecho com placa de proibição' : ''}.`, 'Lei RS 9.204/1991, art. 1º',
        // Sem placa de proibição no local, o 4º Pel mantém o art. 193 (decisão do Rafael, 29/12/2026).
        placa ? `AIT: CTB, art. 187, I (cód. 57461, média). ${ORIENTACAO}` : 'AIT: CTB, art. 193 (cód. 58195, gravíssima), sem placa de proibição no local', '',
        'Sem abordagem, lavre o AIT só com o veículo. Confira dano à vegetação fixadora (art. 50).');
    if (semAcentoN(ab.municipio) === 'cidreira')
      aviso('D28', 'info', 'Em Cidreira, a lei libera veículo na orla da Rua Maestro Medanha (Salinas) à divisa com Tramandaí e da Av. G ao terminal turístico. Confira o trecho.', 'Lei Cidreira 628/1997, art. 4º (Lei 3.203/2024)');
  }

  // D20: nada irregular.
  if (!out.some(m => m.nivel === 'vermelho')) aviso('D20', 'info', 'Nenhuma irregularidade confirmada. Registre a orientação. Se necessário, notifique.', 'Lei 15.434/2020, art. 13; CF/88, art. 225');
  return out;
}

// D09: TC até 2 anos de pena máxima somada (Lei 9.099/95, art. 61); acima, condução à DP.
function rito(motivos) {
  const soma = ms => [...new Set(ms.map(m => m.crime).filter(Boolean))].reduce((t, k) => t + CRIMES[k][1], 0);
  const conf = soma(motivos.filter(m => m.nivel === 'vermelho')), tudo = soma(motivos.filter(m => m.nivel !== 'info'));
  const nome = m => !m ? null : m <= 24 ? 'TC' : 'DP';
  return { meses: conf, rito: nome(conf), seConfirmar: tudo > conf ? nome(tudo) : null };
}
const crimesDe = motivos => [...new Set(motivos.filter(m => m.crime && m.nivel !== 'info').map(m => m.crime))].map(k => ({ id: k, nome: CRIMES[k][0], meses: CRIMES[k][1] }));

// D10: bases possíveis para recolher o veículo.
function basesApreensao(ab, motivos, ctx = {}) {
  const c = classificar(ab.lugar), v = ab.veiculo || {}, k = ab.condutas || {};
  const crime = motivos.some(m => m.crime && m.nivel === 'vermelho');
  const adm = [v.posseIlicita && 'posse ilícita', v.alterado && 'alterado para a prática ilícita', ctx.historico && 'uso reiterado'].filter(Boolean);
  const tr = c.via && (v.semPlaca || ['Sem registro', 'Não licenciado'].includes(v.registro) || k.manobra || k.racha);
  return [
    { base: 'penal', ok: crime, motivo: crime ? 'Instrumento de crime em flagrante (CPP, art. 6º, II; Lei 9.605/98, art. 25; STJ, Tema 1036)' : 'Sem crime marcado' },
    { base: 'administrativa', ok: adm.length > 0, motivo: adm.length ? `${DEC}, art. 24: ${adm.join(', ')}` : `Exige posse ilícita, alteração ou uso reiterado (${DEC}, art. 24)` },
    { base: 'transito', ok: !!(tr && ctx.convenio), motivo: !c.via ? 'Fora de via' : !ctx.convenio ? 'Município sem convênio' : tr ? 'CTB, arts. 230, 175 ou 173 e 271' : 'Sem hipótese de remoção' },
  ];
}

// Infrações de trânsito mais comuns na orla (aba Infrações do Guia).
// Natureza, fator, medida e valores: CTB (arts. 258 e 259, redação da Lei 13.281/2016). Código e título: tabela da Portaria Denatran 3/2016.
// Órgão: coluna "Órgão competente" da mesma tabela. susp: penalidade de suspensão direta (a tabela não traz pontos).
const MULTA_BASE = { Gravíssima: 293.47, Grave: 195.23, Média: 130.16, Leve: 88.38 };
const PONTOS = { Gravíssima: 7, Grave: 5, Média: 4, Leve: 3 };
const valorMulta = (nat, fator = 1) => Math.round(MULTA_BASE[nat] * fator * 100) / 100;
const CNH = 'Retenção do veículo até apresentar condutor habilitado';
const SUSP_ALC = 'Recolhimento do documento de habilitação e retenção do veículo';
const SUSP_REM = 'Recolhimento do documento de habilitação e remoção do veículo';
const MOTO = 'Retenção do veículo até regularização e recolhimento do documento de habilitação';
const OR2 = 'Nota de Serviço 001/2026';
// Procedimento criminal: pena máxima até 2 anos é TC (Lei 9.099/95, art. 61); acima, condução à DP.
const procCriminal = k => k ? { crimeNome: CRIMES[k][0], crimeRito: CRIMES[k][1] <= 24 ? 'TC' : 'DP' } : { crimeNome: '', crimeRito: '' };
const INFRACOES = [
  { cod: '501-00', crime: 'CTB-309', crimeSe: 'Só com perigo de dano. Sem perigo, só o AIT.', titulo: 'Dirigir veículo sem possuir CNH ou Permissão para Dirigir', amparo: 'CTB, art. 162, I', nat: 'Gravíssima', fator: 3, infrator: 'Condutor', medida: CNH, orgao: 'Estadual',
    quando: 'Condutor sem CNH, PPD ou ACC na via. Vale também para o menor de idade. Quem entregou a direção responde pelo 506-10 e pelo crime do art. 310.' },
  { cod: '506-10', crime: 'CTB-310', crimeSe: 'Não exige perigo de dano (STJ, Súmula 575).', titulo: 'Entregar veículo a pessoa sem CNH ou Permissão para Dirigir', amparo: 'CTB, art. 163 c/c art. 162, I', nat: 'Gravíssima', fator: 3, infrator: 'Proprietário', medida: CNH, orgao: 'Estadual',
    quando: 'O proprietário entregou o veículo a quem não tem CNH. Lavre junto com o 501-00 do condutor.' },
  { cod: '511-80', crime: 'CTB-310', crimeSe: 'Não exige perigo de dano (STJ, Súmula 575).', titulo: 'Permitir posse/condução do veículo a pessoa sem CNH ou PPD', amparo: 'CTB, art. 164 c/c art. 162, I', nat: 'Gravíssima', fator: 3, infrator: 'Proprietário', medida: CNH, orgao: 'Estadual',
    quando: 'O proprietário deixou pessoa sem CNH pegar o veículo e conduzir. Use quando não houve entrega direta.' },
  { cod: '503-71', titulo: 'Dirigir veículo com CNH de categoria diferente da do veículo', amparo: 'CTB, art. 162, III', nat: 'Gravíssima', fator: 2, infrator: 'Condutor', medida: CNH, orgao: 'Estadual',
    quando: 'O condutor tem CNH, mas de outra categoria. Exemplo: CNH A no quadriciclo, que exige B.' },
  { cod: '516-91', crime: 'CTB-306', crimeSe: 'Com capacidade psicomotora alterada: teste a partir de 0,3 mg/L de ar alveolar ou sinais (art. 306, § 1º).', titulo: 'Dirigir sob a influência de álcool', amparo: 'CTB, art. 165', nat: 'Gravíssima', fator: 10, susp: true, infrator: 'Condutor', medida: SUSP_ALC, orgao: 'Estadual',
    quando: 'Sinais de embriaguez ou teste positivo. A suspensão é de 12 meses. Com sinais de embriaguez, há também o crime do art. 306: conduza à DP.' },
  { cod: '757-90', crime: 'CTB-306', crimeSe: 'A recusa sozinha não é crime. Com sinais de alteração, há o art. 306. Prove com vídeo ou testemunha (art. 306, § 2º).', titulo: 'Cond que se recusar a se submeter a qq dos proc prev no art. 277 do CTB', amparo: 'CTB, art. 165-A', nat: 'Gravíssima', fator: 10, susp: true, infrator: 'Condutor', medida: SUSP_ALC, orgao: 'Estadual',
    quando: 'O condutor recusou o teste, o exame ou a perícia. A tabela de 2016 cita o art. 277, § 3º, anterior ao art. 165-A. Confira o código no Talonário.' },
  { cod: '524-00', crime: 'CTB-308', crimeSe: 'Com risco à incolumidade pública ou privada.', titulo: 'Disputar corrida', amparo: 'CTB, art. 173', nat: 'Gravíssima', fator: 10, susp: true, infrator: 'Condutor', medida: SUSP_REM, orgao: 'Estadual e municipal',
    quando: 'Dois ou mais veículos disputam corrida na faixa de areia. É também crime do art. 308: conduza à DP.' },
  { cod: '526-62', crime: 'CTB-308', crimeSe: 'Só com corrida, competição ou exibição de manobra, e com risco.', titulo: 'Participar na via como condutor em eventos organizados sem permissão', amparo: 'CTB, art. 174', nat: 'Gravíssima', fator: 10, susp: true, infrator: 'Condutor', medida: SUSP_REM, orgao: 'Municipal',
    quando: 'Passeio, trilha ou encontro organizado de veículos na praia sem permissão da autoridade de trânsito. Lavre um AIT para cada condutor.' },
  { cod: '525-82', crime: null, crimeSe: 'O art. 308 pune quem dirige. Para o organizador, consulte a assessoria.', titulo: 'Promover na via eventos organizados sem permissão', amparo: 'CTB, art. 174', nat: 'Gravíssima', fator: 10, susp: true, infrator: 'Pessoa física ou jurídica', medida: SUSP_REM, orgao: 'Municipal',
    quando: 'Use para quem organizou o evento. Os condutores respondem pelo 526-62 (art. 174, § 1º).' },
  { cod: '526-63', crime: 'CTB-308', crimeSe: 'Com risco à incolumidade pública ou privada.', titulo: 'Participar como condutor exib/demonst perícia em manobra de veic s/ permissão', amparo: 'CTB, art. 174', nat: 'Gravíssima', fator: 10, susp: true, infrator: 'Condutor', medida: SUSP_REM, orgao: 'Municipal',
    quando: 'Exibição de manobras para público ou grupo, sem permissão da autoridade de trânsito.' },
  { cod: '527-41', crime: 'CTB-308', crimeSe: 'Com risco à incolumidade pública ou privada.', titulo: 'Utiliz veíc demonst/exibir manobra perigosa mediante arrancada brusca', amparo: 'CTB, art. 175', nat: 'Gravíssima', fator: 10, susp: true, infrator: 'Condutor', medida: SUSP_REM, orgao: 'Estadual',
    quando: `Arrancada brusca para exibir manobra na faixa de areia. Pela ${OR2}, lavre junto com o crime do art. 308 e com o 574-61.` },
  { cod: '527-42', crime: 'CTB-308', crimeSe: 'Com risco à incolumidade pública ou privada.', titulo: 'Utiliz veíc dem/exibir manob perig med derrap/frenag c/desliz/arrast pneus', amparo: 'CTB, art. 175', nat: 'Gravíssima', fator: 10, susp: true, infrator: 'Condutor', medida: SUSP_REM, orgao: 'Estadual',
    quando: `Cavalo de pau, zerinho ou derrapagem na areia. Pela ${OR2}, lavre junto com o crime do art. 308 e com o 574-61.` },
  { cod: '574-61', crime: 'L9605-50', crimeSe: 'Só com dano à vegetação fixadora de duna.', titulo: 'Transitar em local/horário não permitido pela regul estabelecida p/ autoridade', amparo: 'CTB, art. 187, I', nat: 'Média', infrator: 'Condutor', medida: '', orgao: 'Municipal',
    quando: `Veículo transitando na faixa de areia com placa de proibição no local. É o código da ${OR2}. Sem abordagem, lavre o AIT só com o veículo.` },
  { cod: '581-95', crime: 'L9605-50', crimeSe: 'Só com dano à vegetação fixadora de duna.', titulo: 'Transitar com o veículo em ilhas, refúgios', amparo: 'CTB, art. 193', nat: 'Gravíssima', fator: 3, infrator: 'Condutor', medida: '', orgao: 'Municipal',
    quando: 'Veículo transitando na faixa de areia sem placa de proibição no local. Com a placa no local, use o 574-61.' },
  { cod: '545-24', crime: 'L9605-50', crimeSe: 'Só com dano à vegetação fixadora de duna.', titulo: 'Estacionar nas ilhas ou refúgios', amparo: 'CTB, art. 181, VIII', nat: 'Grave', infrator: 'Condutor', medida: 'Remoção do veículo', orgao: 'Municipal',
    quando: `Veículo estacionado em ilha ou refúgio. Na duna com dano, a ${OR2} indica o AIT pela conduta: 574-61 ou art. 181 pela placa.` },
  { cod: '554-11', titulo: 'Estacionar em desacordo com a regulamentação especificada pela sinalização', amparo: 'CTB, art. 181, XVII', nat: 'Grave', infrator: 'Condutor', medida: 'Remoção do veículo', orgao: 'Municipal',
    quando: `Placa "Estacionamento Regulamentado" no local. Pela ${OR2}, use na faixa de areia e remova o veículo sem o condutor. Cite no AIT a placa do acesso à praia.` },
  { cod: '555-00', titulo: 'Estacionar em local/horário proibido especificamente pela sinalização', amparo: 'CTB, art. 181, XVIII', nat: 'Média', infrator: 'Condutor', medida: 'Remoção do veículo', orgao: 'Municipal',
    quando: `Placa "Proibido Estacionar" no local. Pela ${OR2}, use na faixa de areia e remova o veículo sem o condutor.` },
  { cod: '556-80', titulo: 'Estacionar local/horário de estacionamento e parada proibidos pela sinalização', amparo: 'CTB, art. 181, XIX', nat: 'Grave', infrator: 'Condutor', medida: 'Remoção do veículo', orgao: 'Municipal',
    quando: `Placa "Proibido Parar e Estacionar" no local. Pela ${OR2}, use na faixa de areia e remova o veículo sem o condutor.` },
  { cod: '639-44', crime: 'CTB-311', crimeSe: 'Só com perigo de dano.', titulo: 'Deixar de reduzir veloc onde haja intensa movimentação de pedestres', amparo: 'CTB, art. 220, XIV', nat: 'Gravíssima', infrator: 'Condutor', medida: '', orgao: 'Municipal',
    quando: 'Veículo em velocidade alta perto de banhistas. Com perigo de dano, há também o crime do art. 311.' },
  { cod: '653-00', titulo: 'Usar no veículo equip c/ som em volume/freqüência não autorizados pelo Contran', amparo: 'CTB, art. 228', nat: 'Grave', infrator: 'Condutor', medida: 'Retenção do veículo para regularização', orgao: 'Municipal',
    quando: 'Som do veículo em volume alto na orla. Os limites de volume são do Contran.' },
  { cod: '656-40', titulo: 'Conduzir o veículo transportando passageiros em compartimento de carga', amparo: 'CTB, art. 230, II', nat: 'Gravíssima', infrator: 'Condutor', medida: 'Remoção do veículo', orgao: 'Municipal',
    quando: 'Pessoas na caçamba da camionete. A caçamba é o compartimento de carga.' },
  { cod: '694-71', titulo: 'Conduzir pessoas nas partes externas do veículo', amparo: 'CTB, art. 235', nat: 'Grave', infrator: 'Condutor', medida: 'Retenção do veículo para transbordo', orgao: 'Municipal',
    quando: 'Pessoas no teto, no estribo ou penduradas fora do veículo. Pessoas na caçamba: use o 656-40.' },
  { cod: '658-00', titulo: 'Conduzir o veículo sem qualquer uma das placas de identificação', amparo: 'CTB, art. 230, IV', nat: 'Gravíssima', infrator: 'Proprietário', medida: 'Remoção do veículo', orgao: 'Estadual',
    quando: `Veículo sem placa de identificação. Confira o registro e o licenciamento (659-91 e 659-92). No Talonário, use "Novo Auto Sem Placa".` },
  { cod: '659-91', titulo: 'Conduzir o veículo que não esteja registrado', amparo: 'CTB, art. 230, V', nat: 'Gravíssima', infrator: 'Proprietário', medida: 'Remoção do veículo', orgao: 'Estadual',
    quando: 'Veículo que nunca teve registro no Detran. Lance chassi, cor, marca e modelo.' },
  { cod: '659-92', titulo: 'Conduzir o veículo registrado que não esteja devidamente licenciado', amparo: 'CTB, art. 230, V', nat: 'Gravíssima', infrator: 'Proprietário', medida: 'Remoção do veículo', orgao: 'Estadual',
    quando: 'Veículo registrado, mas com o licenciamento anual vencido.' },
  { cod: '703-01', titulo: 'Conduzir motocicleta, motoneta e ciclomotor sem capacete de segurança', amparo: 'CTB, art. 244, I', nat: 'Gravíssima', susp: true, infrator: 'Condutor', medida: MOTO, orgao: 'Estadual e municipal',
    quando: 'Condutor de moto sem capacete. O art. 244 vale para motocicleta, motoneta e ciclomotor.' },
  { cod: '704-81', titulo: 'Conduzir motocicleta, motoneta e ciclomotor transportando passageiro s/ capacete', amparo: 'CTB, art. 244, II', nat: 'Gravíssima', susp: true, infrator: 'Condutor', medida: MOTO, orgao: 'Municipal',
    quando: 'O passageiro da moto está sem capacete. O AIT é do condutor.' },
  { cod: '705-61', crime: 'CTB-308', crimeSe: 'Só em exibição de manobra com risco a pessoas.', titulo: 'Conduzir motoc/moton/ciclomotor fazendo malabarismo/equilibrando-se em uma roda', amparo: 'CTB, art. 244, III', nat: 'Gravíssima', susp: true, infrator: 'Condutor', medida: MOTO, orgao: 'Municipal',
    quando: 'Moto empinada ou com malabarismo na areia.' },
].map(i => ({ ...i, valor: valorMulta(i.nat, i.fator), pontos: i.susp ? null : PONTOS[i.nat], ...procCriminal(i.crime) }));
// Avisos do topo da aba Infrações.
const INFRACOES_NOTAS = [
  'Códigos e títulos: tabela da Portaria Denatran 3/2016. Confira o código no Talonário antes de lavrar o AIT.',
  'Valores: CTB, art. 258. Gravíssima R$ 293,47, grave R$ 195,23, média R$ 130,16 e leve R$ 88,38. Pontos: art. 259.',
  'A penalidade de apreensão do veículo foi revogada em 2016. Na medida administrativa, fica a remoção.',
  'Os arts. 181 e 218 são do órgão municipal desde a Lei 14.599/2023 (CTB, art. 24, § 4º). A BM autua pelo convênio (art. 25).',
  'Na suspensão direta, a tabela do Denatran não traz pontos.',
  'Crime com pena máxima até 2 anos: lavre TC (Lei 9.099/95, art. 61). Acima de 2 anos, conduza à DP. Com mais de um crime, some as penas no painel da abordagem.',
];

// Resumo para o Guia (consulta offline).
const GUIA = [
  ['Primeiro o local', 'Classifique o local primeiro. Praia aberta ao público, rua e estrada são via, e nelas o CTB vale. Duna fechada, Tuia e área privada ficam fora de via. Fora de via, use a matriz ambiental e os crimes de trânsito que não exigem via (CTB, arts. 306, 310 e 311).'],
  ['APP', 'A vegetação fixadora de duna é APP em qualquer distância (Lei 12.651, art. 4º, VI). A restinga até 300 m da preamar também é APP, incluídas as dunas (Res. CONAMA 303, art. 3º, IX, a). Esta regra vem de um precedente da 2ª Turma do STJ (REsp 1.827.303/SC), não vinculante. A faixa de lagoa natural é APP. Na zona rural, a faixa é de 100 m, ou 50 m em lagoa de até 20 ha. Na zona urbana, é de 30 m. O banhado também é protegido (Lei 15.434, art. 144). A Res. 303 (art. 3º, XI) faz da duna APP em qualquer lugar. O STJ ainda não decidiu sobre este inciso. A Res. 302 vale só para reservatório artificial, como açude ou barragem.'],
  ['Faixa de areia', 'Siga a Nota de Serviço 001/2ª Cia/1º BPAmb/2026. A praia aberta à circulação é via (CTB, art. 2º, parágrafo único). Transitar com placa de proibição no local: CTB, art. 187, I (cód. 57461). Sem placa de proibição no local: art. 193 (cód. 58195). Sem abordagem, lavre o AIT só com o veículo. Estacionar: art. 181, pela placa do local. Placa de estacionamento regulamentado: XVII (cód. 55411). Placa de proibido estacionar: XVIII (cód. 55500). Placa de proibido parar e estacionar: XIX (cód. 55680). Sem o condutor, remova o veículo. A base estadual é a Lei RS 9.204/1991. Em Cidreira, a Lei 628/1997 libera dois trechos da orla.'],
  ['Duna com dano', 'Veículo em duna com dano à vegetação fixadora: crime do art. 50, com BOCOP ou BOTC. O crime vale com ou sem placa no local. Avalie a apreensão do veículo. Para recolher, chame o Detran/RS (0800 906 6006). Sem recolhimento, nomeie fiel depositário com termo. Lavre também o AIT pela conduta: art. 187, I ou art. 181. Registre fotos, vídeo e GPS do dano.'],
  ['Manobra na areia', 'Arrancada, derrapagem, frenagem com deslizamento ou cavalo de pau com risco: crime do art. 308 do CTB. Dê voz de prisão e conduza à DP. Lavre o AIT do art. 175: cód. 52741 para arrancada, cód. 52742 para derrapagem ou frenagem. Recolha a CNH e remova o veículo. Lavre também o AIT do local (art. 187, I). Sem manobra, mas com velocidade de risco: crime do art. 311, com BOTC.'],
  ['Sem placa', 'No Talonário, use "Novo Auto Sem Placa". Lance chassi, cor, marca e modelo.'],
  ['Medir a preamar', 'A APP dos 300 m depende da distância. Registre como mediu: GPS com camada, trena ou imagem. Fotografe a linha de preamar que usou como referência. Uma estimativa não sustenta a APP.'],
  ['Caso típico', 'O veículo esmaga a vegetação fixadora. O crime é o art. 50 da Lei 9.605, com rito de TC. No Auto de Constatação, use o Dec. 55.374, art. 56. Para a prova, registre fotos, área em m², GPS e a descrição da vegetação.'],
  ['Rito', 'Some as penas máximas dos crimes. Até 2 anos, o rito é TC. Acima de 2 anos, conduza à DP. Exemplos acima de 2 anos: arts. 38-A, 40, 63 e 69 da Lei 9.605 e art. 306 do CTB.'],
  ['Recolher o veículo', 'Há três bases para recolher o veículo. Penal: o veículo é instrumento do crime em flagrante. Administrativa: exige posse ilícita, alteração ou uso reiterado. Trânsito: só em via e com convênio.'],
  ['Fiel depositário', 'O autuado não tem direito de ser fiel depositário (STJ, Tema 1043). Não nomeie um reincidente como depositário.'],
  ['Competência', 'UC federal ou terreno de marinha: o caso é da Justiça Federal. UC estadual ou municipal: em regra, o caso é da Justiça Estadual.'],
  ['Sem irregularidade', 'Registre a orientação (Lei 15.434, art. 13). Na próxima abordagem, a orientação registrada prova o uso reiterado.'],
];

// Treino de enquadramento do Guia. Base: documento "Base legal do Fiscal Dunas". ops: [texto, certa].
const QUIZ = [
  { p: 'O jipe passa sobre a vegetação fixadora da duna e esmaga as plantas. Qual é o enquadramento?',
    ops: [['Crime do art. 50 da Lei 9.605 e apreensão do veículo', true], ['Só o AIT do art. 193 do CTB', false], ['Sem irregularidade: oriente o condutor', false]],
    exp: 'A vegetação fixadora de dunas é APP (Lei 12.651, art. 4º, VI). Danificar esta vegetação é crime do art. 50 da Lei 9.605, com rito de TC. Apreenda o veículo como instrumento da infração (Lei 9.605, arts. 25 e 72, IV; STJ, Tema 1036). Informe o tipo e a extensão da vegetação atingida. Descreva e fotografe o dano. Lavre também o AIT pela conduta (Nota de Serviço 001/2026).' },
  { p: 'O veículo anda sobre um campo de dunas móveis sem vegetação. Você não vê dano. O que você faz?',
    ops: [['Lavre TC pelo art. 50 da Lei 9.605', false], ['Oriente, retire o veículo e registre fotos e GPS, sem afirmar dano', true], ['Apreenda o veículo como instrumento de crime', false]],
    exp: 'O art. 50 exige vegetação fixadora atingida. Sem vegetação, não há tipo penal seguro. O uso de veículo em duna móvel exige licença e autorização da SPU (Dec. 5.300, art. 18). Oriente o condutor e registre a orientação (Lei 15.434, art. 13). O painel mostra alerta amarelo (D30): confira sulcos, rastros e fauna. Na duna frontal, o painel presume o dano (D05).' },
  { p: 'O local tem trilhas repetidas. O solo fica nu e a vegetação não volta. Qual é o crime?',
    ops: [['Art. 40 da Lei 9.605', false], ['Art. 48 da Lei 9.605', true], ['Art. 175 do CTB', false]],
    exp: 'Impedir a regeneração natural da vegetação é crime do art. 48 da Lei 9.605, com rito de TC. O STJ trata este crime como permanente. Fotografe o ponto em datas diferentes e registre as datas. Informe a área atingida. Comunique a FEPAM e a prefeitura.' },
  { p: 'O veículo danifica a vegetação dentro de uma Unidade de Conservação. O que muda no enquadramento?',
    ops: [['Nada: use só o art. 50', false], ['A multa fica pela metade', false], ['Inclua o art. 40 da Lei 9.605 e dobre a multa', true]],
    exp: 'Causar dano direto ou indireto a UC é crime do art. 40 da Lei 9.605, com reclusão de 1 a 5 anos. Acima de 2 anos, conduza à DP. Em UC, a multa dobra (Dec. 6.514, art. 93; Dec. RS 55.374, art. 108). Sem dano, não use o art. 40. Fica a infração do Dec. RS 55.374, art. 106. Em UC federal, comunique o ICMBio.' },
  { p: 'O condutor sem CNH dirige um quadriciclo na faixa de praia aberta à circulação. Qual é a infração?',
    ops: [['Nenhuma: praia não é via', false], ['CTB, art. 162, I, com retenção do veículo', true], ['CTB, art. 162, I, com apreensão do veículo', false]],
    exp: 'A praia aberta à circulação é via (CTB, art. 2º, parágrafo único). Dirigir sem CNH é infração gravíssima do art. 162, I, com multa três vezes. Retenha o veículo até chegar um condutor habilitado. Sem condutor habilitado, remova o veículo (art. 270, § 4º). A penalidade de apreensão do CTB foi revogada (Lei 13.281/2016). Com perigo de dano, há também o crime do art. 309.' },
];

globalThis.Normas = { CRIMES, FEICOES, METODOS_PREAMAR, TIPOS_SEM_PLACA, CORREDOR_LENCOIS, noPoligono, areasDoPonto, faixaLagoa, classificar, feriado, agravantes, idade, checar, rito, crimesDe, basesApreensao, GUIA, QUIZ, INFRACOES, INFRACOES_NOTAS, MULTA_BASE, valorMulta };
})();
