// ─────────────────────────────────────────────────────────────
// ESTRUTURAS DE DADOS
// ─────────────────────────────────────────────────────────────

/**
 * LISTA — armazena todos os alimentos em estoque.
 * Suporta inserção, remoção por índice e busca por ID.
 */
const listaAlimentos = [];

/**
 * FILA (FIFO) — alimentos ordenados por vencimento.
 * O primeiro a vencer é o primeiro a ser consumido.
 */
const filaVencimento = {
  _dados: [],

  enqueue(item) {
    this._dados.push(item);
    this._reordenar();
  },

  dequeue() {
    return this._dados.shift();
  },

  peek() {
    return this._dados[0];
  },

  get tamanho() {
    return this._dados.length;
  },

  remover(id) {
    const i = this._dados.findIndex(x => x.id === id);
    if (i > -1) this._dados.splice(i, 1);
  },

  _reordenar() {
    this._dados.sort((a, b) => new Date(a.validade) - new Date(b.validade));
  }
};

/**
 * PILHA (LIFO) — histórico de ações do usuário.
 * A ação mais recente aparece no topo.
 */
const pilhaHistorico = {
  _dados: [],

  push(item) {
    this._dados.push(item);
  },

  pop() {
    return this._dados.pop();
  },

  peek() {
    return this._dados[this._dados.length - 1];
  },

  get tamanho() {
    return this._dados.length;
  },

  toArray() {
    return [...this._dados].reverse();
  }
};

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
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const val = new Date(this.validade + 'T00:00:00');
    return Math.floor((val - hoje) / 86400000);
  }

  statusVencimento() {
    const d = this.diasParaVencer();
    if (d < 0)   return { label: 'Vencido',          classe: 'vermelho', badge: 'badge-vermelho' };
    if (d === 0) return { label: 'Vence hoje!',       classe: 'vermelho', badge: 'badge-vermelho' };
    if (d <= 3)  return { label: `Vence em ${d}d`,    classe: 'amarelo',  badge: 'badge-amarelo'  };
    return               { label: `${d} dias restantes`, classe: 'verde', badge: 'badge-verde'    };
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
    const icones = {
      consumido:  '✅',
      descartado: '🗑️',
      cadastrado: '➕',
      vencido:    '⚠️'
    };
    return icones[this.tipo] || '📌';
  }
}

// ─────────────────────────────────────────────────────────────
// FUNÇÕES PRINCIPAIS
// ─────────────────────────────────────────────────────────────

function cadastrarAlimento() {
  const nome      = document.getElementById('inp-nome').value.trim();
  const qtd       = document.getElementById('inp-qtd').value;
  const unidade   = document.getElementById('inp-unidade').value;
  const validade  = document.getElementById('inp-validade').value;
  const categoria = document.getElementById('inp-categoria').value;

  if (!nome || !validade) {
    alert('Preencha pelo menos o nome e a validade.');
    return;
  }

  const alimento = new Alimento(nome, qtd, unidade, validade, categoria);

  // Adiciona na LISTA
  listaAlimentos.push(alimento);

  // Enfileira na FILA de vencimento
  filaVencimento.enqueue(alimento);

  // Empilha no HISTÓRICO
  pilhaHistorico.push(new Acao('cadastrado', alimento.nome, `${qtd} ${unidade}`));

  // Limpa o formulário
  document.getElementById('inp-nome').value    = '';
  document.getElementById('inp-validade').value = '';
  document.getElementById('inp-qtd').value     = '1';

  // Exibe mensagem de sucesso
  const msg = document.getElementById('msg-cadastro');
  msg.style.display = 'block';
  setTimeout(() => msg.style.display = 'none', 2500);

  renderizar();
}

function marcarAcao(id, tipo) {
  const idx = listaAlimentos.findIndex(a => a.id === id);
  if (idx === -1) return;

  const alimento = listaAlimentos[idx];

  // Empilha a ação no histórico
  pilhaHistorico.push(new Acao(tipo, alimento.nome, `${alimento.quantidade} ${alimento.unidade}`));

  // Remove da LISTA e da FILA
  listaAlimentos.splice(idx, 1);
  filaVencimento.remover(id);

  renderizar();
}

// ─────────────────────────────────────────────────────────────
// FUNÇÕES DE RENDERIZAÇÃO
// ─────────────────────────────────────────────────────────────

function renderizar() {
  renderStats();
  renderFila();
  renderEstoque();
  renderHistorico();
}

function renderStats() {
  let critico = 0, breve = 0, ok = 0;

  listaAlimentos.forEach(a => {
    const d = a.diasParaVencer();
    if (d <= 0)      critico++;
    else if (d <= 3) breve++;
    else             ok++;
  });

  document.getElementById('stat-total').textContent       = listaAlimentos.length;
  document.getElementById('stat-vence-hoje').textContent  = critico;
  document.getElementById('stat-vence-breve').textContent = breve;
  document.getElementById('stat-ok').textContent          = ok;
}

function renderFila() {
  const el = document.getElementById('fila-alertas');

  if (filaVencimento.tamanho === 0) {
    el.innerHTML = '<div class="vazio"><div class="icon">🎉</div>Nenhum alimento cadastrado ainda.</div>';
    return;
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
          <button class="btn btn-success" onclick="marcarAcao(${a.id}, 'consumido')">✅ Consumi</button>
          <button class="btn btn-danger"  onclick="marcarAcao(${a.id}, 'descartado')">🗑️ Descartei</button>
        </div>
      </div>`;
  }).join('');
}

function renderEstoque() {
  const el = document.getElementById('lista-estoque');

  if (listaAlimentos.length === 0) {
    el.innerHTML = '<div class="vazio"><div class="icon">🛒</div>Seu estoque está vazio. Cadastre alimentos.</div>';
    return;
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
            <button class="btn btn-success" onclick="marcarAcao(${a.id}, 'consumido')">✅ Consumi</button>
            <button class="btn btn-danger"  onclick="marcarAcao(${a.id}, 'descartado')">🗑️ Descartei</button>
          </div>
        </div>
      </div>`;
  }).join('');
}

function renderHistorico() {
  const el = document.getElementById('pilha-historico');

  if (pilhaHistorico.tamanho === 0) {
    el.innerHTML = '<div class="vazio"><div class="icon">📭</div>Nenhuma ação registrada ainda.</div>';
    return;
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
// NAVEGAÇÃO ENTRE ABAS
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

function capitalizar(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ─────────────────────────────────────────────────────────────
// DADOS DE EXEMPLO
// ─────────────────────────────────────────────────────────────

function carregarExemplos() {
  const hoje = new Date();
  const addDias = (d) => {
    const dt = new Date(hoje);
    dt.setDate(dt.getDate() + d);
    return dt.toISOString().split('T')[0];
  };

  const exemplos = [
    new Alimento('Leite integral',  '1',   'L',          addDias(0),   '🥛 Laticínio'),
    new Alimento('Tomate',          '3',   'unidade(s)', addDias(2),   '🥦 Vegetal'),
    new Alimento('Frango',          '500', 'g',          addDias(-1),  '🥩 Proteína'),
    new Alimento('Arroz',           '1',   'kg',         addDias(30),  '🍞 Grão/Cereal'),
    new Alimento('Banana',          '5',   'unidade(s)', addDias(4),   '🍎 Fruta'),
  ];

  exemplos.forEach(a => {
    listaAlimentos.push(a);
    filaVencimento.enqueue(a);
    pilhaHistorico.push(new Acao('cadastrado', a.nome, `${a.quantidade} ${a.unidade}`));
  });

  renderizar();
}

carregarExemplos();
