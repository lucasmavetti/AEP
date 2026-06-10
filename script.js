// ─────────────────────────────────────────────────────────────
// ESTRUTURAS DE DADOS
// ─────────────────────────────────────────────────────────────

/**
 * LISTA — todos os alimentos em estoque
 */
const listaAlimentos = [];

/**
 * FILA (FIFO) — alimentos ordenados por vencimento
 */
const filaVencimento = {
  _dados: [],
  enqueue(item) { this._dados.push(item); this._reordenar(); },
  dequeue()     { return this._dados.shift(); },
  peek()        { return this._dados[0]; },
  get tamanho() { return this._dados.length; },
  remover(id)   { const i = this._dados.findIndex(x => x.id === id); if (i > -1) this._dados.splice(i, 1); },
  _reordenar()  { this._dados.sort((a, b) => new Date(a.validade) - new Date(b.validade)); }
};

/**
 * PILHA (LIFO) — histórico de ações
 */
const pilhaHistorico = {
  _dados: [],
  push(item)    { this._dados.push(item); },
  pop()         { return this._dados.pop(); },
  peek()        { return this._dados[this._dados.length - 1]; },
  get tamanho() { return this._dados.length; },
  toArray()     { return [...this._dados].reverse(); }
};

/**
 * LISTA DE COMPRAS — itens manuais adicionados pelo usuário
 */
const listaCompras = [];

// ─────────────────────────────────────────────────────────────
// CLASSES — MODELAGEM ORIENTADA A OBJETOS
// ─────────────────────────────────────────────────────────────

class Alimento {
  constructor(nome, quantidade, unidade, validade, categoria) {
    this.id         = Date.now() + Math.random();
    this.nome       = nome;
    this.quantidade = quantidade;
    this.unidade    = unidade;
    this.validade   = validade;
    this.categoria  = categoria;
  }

  diasParaVencer() {
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const val  = new Date(this.validade + 'T00:00:00');
    return Math.floor((val - hoje) / 86400000);
  }

  statusVencimento() {
    const d = this.diasParaVencer();
    if (d < 0)   return { label: 'Vencido',             classe: 'vermelho', badge: 'badge-vermelho' };
    if (d === 0) return { label: 'Vence hoje!',          classe: 'vermelho', badge: 'badge-vermelho' };
    if (d <= 3)  return { label: `Vence em ${d}d`,       classe: 'amarelo',  badge: 'badge-amarelo'  };
    return               { label: `${d} dias restantes`, classe: 'verde',    badge: 'badge-verde'    };
  }
}

class Acao {
  constructor(tipo, alimento, extra) {
    this.tipo     = tipo;
    this.alimento = alimento;
    this.extra    = extra || '';
    this.data     = new Date().toLocaleString('pt-BR');
  }
  get icone() {
    return { consumido: '✅', descartado: '🗑️', cadastrado: '➕', vencido: '⚠️' }[this.tipo] || '📌';
  }
}

class ItemCompra {
  constructor(nome, quantidade, unidade) {
    this.id         = Date.now() + Math.random();
    this.nome       = nome;
    this.quantidade = quantidade;
    this.unidade    = unidade;
    this.comprado   = false;
  }
}

// ─────────────────────────────────────────────────────────────
// CADASTRO
// ─────────────────────────────────────────────────────────────

function cadastrarAlimento() {
  const nome      = document.getElementById('inp-nome').value.trim();
  const qtd       = document.getElementById('inp-qtd').value;
  const unidade   = document.getElementById('inp-unidade').value;
  const validade  = document.getElementById('inp-validade').value;
  const categoria = document.getElementById('inp-categoria').value;

  if (!nome || !validade) { alert('Preencha pelo menos o nome e a validade.'); return; }

  const alimento = new Alimento(nome, qtd, unidade, validade, categoria);
  listaAlimentos.push(alimento);
  filaVencimento.enqueue(alimento);
  pilhaHistorico.push(new Acao('cadastrado', alimento.nome, `${qtd} ${unidade}`));

  document.getElementById('inp-nome').value    = '';
  document.getElementById('inp-validade').value = '';
  document.getElementById('inp-qtd').value     = '1';

  const msg = document.getElementById('msg-cadastro');
  msg.style.display = 'block';
  setTimeout(() => msg.style.display = 'none', 2500);

  renderizar();
}

function marcarAcao(id, tipo) {
  const idx = listaAlimentos.findIndex(a => a.id === id);
  if (idx === -1) return;
  const alimento = listaAlimentos[idx];
  pilhaHistorico.push(new Acao(tipo, alimento.nome, `${alimento.quantidade} ${alimento.unidade}`));
  listaAlimentos.splice(idx, 1);
  filaVencimento.remover(id);
  renderizar();
}

// ─────────────────────────────────────────────────────────────
// RECEITAS COM IA
// ─────────────────────────────────────────────────────────────

async function gerarReceitas() {
  // Pega itens que vencem em até 5 dias
  const urgentes = listaAlimentos
    .filter(a => a.diasParaVencer() <= 5)
    .map(a => `${a.nome} (${a.quantidade} ${a.unidade})`);

  const todos = listaAlimentos.map(a => a.nome);

  if (urgentes.length === 0) {
    document.getElementById('receitas-resultado').innerHTML =
      '<div class="vazio"><div class="icon">😊</div>Nenhum alimento vencendo nos próximos 5 dias. Cadastre alimentos para receber sugestões.</div>';
    return;
  }

  document.getElementById('receitas-loading').style.display = 'flex';
  document.getElementById('receitas-resultado').innerHTML = '';
  document.getElementById('btn-receitas').disabled = true;

  const prompt = `
Você é um chef de cozinha brasileiro especialista em aproveitamento de alimentos.

O usuário tem os seguintes alimentos que vencem em breve e precisam ser usados primeiro:
${urgentes.join(', ')}

Outros ingredientes disponíveis em casa:
${todos.filter(n => !urgentes.includes(n)).join(', ') || 'nenhum adicional'}

Crie exatamente 3 receitas práticas e saborosas que usem principalmente os ingredientes que vão vencer.
Para cada receita, responda APENAS em JSON válido, sem nenhum texto fora do JSON, no seguinte formato:

[
  {
    "nome": "Nome da receita",
    "tempo": "Tempo de preparo (ex: 20 min)",
    "dificuldade": "Fácil / Médio / Difícil",
    "ingredientes": ["ingrediente 1", "ingrediente 2"],
    "modo": "Passo a passo resumido em 2 a 3 frases."
  }
]
`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        messages: [{ role: 'user', content: prompt }]
      })
    });

    const data = await response.json();
    const texto = data.content.map(i => i.text || '').join('');
    const clean = texto.replace(/```json|```/g, '').trim();
    const receitas = JSON.parse(clean);

    renderReceitas(receitas);
  } catch (err) {
    document.getElementById('receitas-resultado').innerHTML =
      '<div class="vazio"><div class="icon">⚠️</div>Não foi possível gerar receitas agora. Tente novamente.</div>';
    console.error(err);
  } finally {
    document.getElementById('receitas-loading').style.display = 'none';
    document.getElementById('btn-receitas').disabled = false;
  }
}

function renderReceitas(receitas) {
  const el = document.getElementById('receitas-resultado');
  el.innerHTML = receitas.map(r => `
    <div class="receita-card">
      <span class="receita-tag">✨ Sugerido pela IA</span>
      <h3>🍽️ ${r.nome}</h3>
      <div class="receita-tempo">⏱️ ${r.tempo} &nbsp;·&nbsp; 👨‍🍳 ${r.dificuldade}</div>
      <div class="receita-ingredientes">
        <strong>Ingredientes:</strong><br/>
        ${r.ingredientes.map(i => `• ${i}`).join('<br/>')}
      </div>
      <div class="receita-modo">
        <strong>Modo de preparo:</strong><br/>
        ${r.modo}
      </div>
    </div>
  `).join('');
}

function atualizarIngredientesAviso() {
  const el = document.getElementById('receitas-ingredientes');
  if (!el) return;
  const urgentes = listaAlimentos.filter(a => a.diasParaVencer() <= 5);
  if (urgentes.length === 0) {
    el.textContent = '✅ Nenhum alimento vencendo em até 5 dias no momento.';
    el.style.background = 'var(--verde-bg)';
    el.style.color = 'var(--verde)';
  } else {
    el.innerHTML = `⚠️ Ingredientes que precisam ser usados em breve: <br/><br/>
      ${urgentes.map(a => `<span style="background:#fff;padding:2px 10px;border-radius:20px;margin:2px;display:inline-block">
        ${a.nome} (vence em ${Math.max(0, a.diasParaVencer())}d)</span>`).join(' ')}`;
    el.style.background = '#fff8ee';
    el.style.color = '#b35c00';
  }
}

// ─────────────────────────────────────────────────────────────
// LISTA DE COMPRAS
// ─────────────────────────────────────────────────────────────

// Categorias que o sistema monitora automaticamente
const CATEGORIAS_MONITORADAS = [
  { nome: 'Proteína',      emoji: '🥩', palavras: ['proteína', 'carne', 'frango', 'peixe', 'ovo', 'atum'] },
  { nome: 'Vegetal',       emoji: '🥦', palavras: ['vegetal', 'legume', 'verdura'] },
  { nome: 'Fruta',         emoji: '🍎', palavras: ['fruta'] },
  { nome: 'Laticínio',     emoji: '🥛', palavras: ['laticínio', 'leite', 'queijo', 'iogurte'] },
  { nome: 'Grão/Cereal',   emoji: '🍞', palavras: ['grão', 'cereal', 'arroz', 'feijão', 'macarrão', 'pão'] },
  { nome: 'Bebida',        emoji: '🧃', palavras: ['bebida', 'suco', 'água'] },
  { nome: 'Tempero',       emoji: '🧂', palavras: ['tempero', 'sal', 'azeite', 'óleo'] },
  { nome: 'Industrializado', emoji: '🥫', palavras: ['industrializado', 'conserva', 'enlatado'] },
];

function gerarSugestaoCompras() {
  const el = document.getElementById('compras-sugeridas');
  if (!el) return;

  const sugestoes = [];

  CATEGORIAS_MONITORADAS.forEach(cat => {
    const temNaCategoria = listaAlimentos.some(a =>
      cat.palavras.some(p => a.categoria.toLowerCase().includes(p) || a.nome.toLowerCase().includes(p))
    );

    // Verifica se há itens vencendo em breve (<=2 dias) nessa categoria
    const vencendoBreve = listaAlimentos.filter(a =>
      cat.palavras.some(p => a.categoria.toLowerCase().includes(p)) && a.diasParaVencer() <= 2
    );

    if (!temNaCategoria) {
      sugestoes.push({ ...cat, motivo: 'Nenhum item desta categoria no estoque', urgencia: 'alta' });
    } else if (vencendoBreve.length > 0) {
      sugestoes.push({ ...cat, motivo: `${vencendoBreve.map(a => a.nome).join(', ')} vence(m) em breve`, urgencia: 'media' });
    }
  });

  if (sugestoes.length === 0) {
    el.innerHTML = '<div class="vazio"><div class="icon">✅</div>Seu estoque está bem abastecido! Nenhuma sugestão de compra no momento.</div>';
    return;
  }

  el.innerHTML = sugestoes.map(s => `
    <div class="compra-sugerida">
      <div class="compra-info">
        <strong>${s.emoji} ${s.nome}</strong>
        <span>${s.motivo}</span>
      </div>
      <span class="alerta-badge ${s.urgencia === 'alta' ? 'badge-vermelho' : 'badge-amarelo'}">
        ${s.urgencia === 'alta' ? 'Sem estoque' : 'Repor em breve'}
      </span>
    </div>
  `).join('');
}

function adicionarItemCompra() {
  const nome    = document.getElementById('inp-compra-nome').value.trim();
  const qtd     = document.getElementById('inp-compra-qtd').value;
  const unidade = document.getElementById('inp-compra-unidade').value;

  if (!nome) { alert('Informe o nome do item.'); return; }

  listaCompras.push(new ItemCompra(nome, qtd, unidade));
  document.getElementById('inp-compra-nome').value = '';
  document.getElementById('inp-compra-qtd').value  = '1';

  renderListaComprasManual();
}

function toggleComprado(id) {
  const item = listaCompras.find(i => i.id === id);
  if (item) { item.comprado = !item.comprado; renderListaComprasManual(); }
}

function removerItemCompra(id) {
  const idx = listaCompras.findIndex(i => i.id === id);
  if (idx > -1) { listaCompras.splice(idx, 1); renderListaComprasManual(); }
}

function renderListaComprasManual() {
  const el = document.getElementById('lista-compras-manual');
  if (!el) return;
  if (listaCompras.length === 0) { el.innerHTML = ''; return; }

  el.innerHTML = `
    <h2 style="font-size:1rem;font-weight:700;color:var(--verde);margin-bottom:12px;">
      📝 Minha lista (${listaCompras.filter(i => !i.comprado).length} pendente${listaCompras.filter(i=>!i.comprado).length !== 1 ? 's' : ''})
    </h2>
    ${listaCompras.map(i => `
      <div class="compra-manual-item ${i.comprado ? 'comprado' : ''}">
        <div class="compra-nome">
          <input type="checkbox" ${i.comprado ? 'checked' : ''} onchange="toggleComprado(${i.id})" />
          ${i.nome} — ${i.quantidade} ${i.unidade}
        </div>
        <div class="compra-acoes">
          <button class="btn btn-outline" onclick="removerItemCompra(${i.id})">✕ Remover</button>
        </div>
      </div>
    `).join('')}
  `;
}

// ─────────────────────────────────────────────────────────────
// RENDERIZAÇÃO GERAL
// ─────────────────────────────────────────────────────────────

function renderizar() {
  renderStats();
  renderFila();
  renderEstoque();
  renderHistorico();
  atualizarIngredientesAviso();
  gerarSugestaoCompras();
}

function renderStats() {
  let critico = 0, breve = 0, ok = 0;
  listaAlimentos.forEach(a => {
    const d = a.diasParaVencer();
    if (d <= 0) critico++; else if (d <= 3) breve++; else ok++;
  });
  document.getElementById('stat-total').textContent       = listaAlimentos.length;
  document.getElementById('stat-vence-hoje').textContent  = critico;
  document.getElementById('stat-vence-breve').textContent = breve;
  document.getElementById('stat-ok').textContent          = ok;
}

function renderFila() {
  const el = document.getElementById('fila-alertas');
  if (filaVencimento.tamanho === 0) {
    el.innerHTML = '<div class="vazio"><div class="icon">🎉</div>Nenhum alimento cadastrado ainda.</div>'; return;
  }
  el.innerHTML = filaVencimento._dados.map(a => {
    const s = a.statusVencimento();
    return `
      <div class="alerta-item ${s.classe}">
        <div class="info">
          <strong>${a.categoria} ${a.nome}</strong>
          <span>${a.quantidade} ${a.unidade} · Validade: ${formatarData(a.validade)}</span>
        </div>
        <div class="alerta-acoes">
          <span class="alerta-badge ${s.badge}">${s.label}</span>
          <button class="btn btn-success" onclick="marcarAcao(${a.id},'consumido')">✅ Consumi</button>
          <button class="btn btn-danger"  onclick="marcarAcao(${a.id},'descartado')">🗑️ Descartei</button>
        </div>
      </div>`;
  }).join('');
}

function renderEstoque() {
  const el = document.getElementById('lista-estoque');
  if (listaAlimentos.length === 0) {
    el.innerHTML = '<div class="vazio"><div class="icon">🛒</div>Seu estoque está vazio. Cadastre alimentos.</div>'; return;
  }
  el.innerHTML = listaAlimentos.map(a => {
    const s = a.statusVencimento();
    return `
      <div class="alimento-item">
        <div>
          <div class="alimento-nome">${a.categoria} ${a.nome}</div>
          <div class="alimento-meta">${a.quantidade} ${a.unidade} · Validade: ${formatarData(a.validade)}</div>
        </div>
        <div class="alimento-direita">
          <span class="alerta-badge ${s.badge}">${s.label}</span>
          <div class="alimento-acoes">
            <button class="btn btn-success" onclick="marcarAcao(${a.id},'consumido')">✅ Consumi</button>
            <button class="btn btn-danger"  onclick="marcarAcao(${a.id},'descartado')">🗑️ Descartei</button>
          </div>
        </div>
      </div>`;
  }).join('');
}

function renderHistorico() {
  const el = document.getElementById('pilha-historico');
  if (pilhaHistorico.tamanho === 0) {
    el.innerHTML = '<div class="vazio"><div class="icon">📭</div>Nenhuma ação registrada ainda.</div>'; return;
  }
  el.innerHTML = pilhaHistorico.toArray().map(h => `
    <div class="historico-item">
      <span class="historico-icon">${h.icone}</span>
      <div class="historico-texto">
        <strong>${capitalizar(h.tipo)}: ${h.alimento}</strong>
        <span>${h.extra} · ${h.data}</span>
      </div>
    </div>`).join('');
}

// ─────────────────────────────────────────────────────────────
// NAVEGAÇÃO
// ─────────────────────────────────────────────────────────────

function mudarTab(id, btn) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('tab-' + id).classList.add('active');
  btn.classList.add('active');
}

// ─────────────────────────────────────────────────────────────
// UTILITÁRIOS
// ─────────────────────────────────────────────────────────────

function formatarData(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function capitalizar(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// ─────────────────────────────────────────────────────────────
// DADOS DE EXEMPLO
// ─────────────────────────────────────────────────────────────

function carregarExemplos() {
  const hoje = new Date();
  const addDias = d => { const dt = new Date(hoje); dt.setDate(dt.getDate() + d); return dt.toISOString().split('T')[0]; };

  [
    new Alimento('Leite integral',  '1',   'L',          addDias(0),  '🥛 Laticínio'),
    new Alimento('Tomate',          '3',   'unidade(s)', addDias(2),  '🥦 Vegetal'),
    new Alimento('Frango',          '500', 'g',          addDias(-1), '🥩 Proteína'),
    new Alimento('Arroz',           '1',   'kg',         addDias(30), '🍞 Grão/Cereal'),
    new Alimento('Banana',          '5',   'unidade(s)', addDias(4),  '🍎 Fruta'),
  ].forEach(a => {
    listaAlimentos.push(a);
    filaVencimento.enqueue(a);
    pilhaHistorico.push(new Acao('cadastrado', a.nome, `${a.quantidade} ${a.unidade}`));
  });

  renderizar();
}

carregarExemplos();
