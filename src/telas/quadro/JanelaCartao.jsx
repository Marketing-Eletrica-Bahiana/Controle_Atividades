import { useRef, useState } from 'react'
import { ClockPlus, Copy, ExternalLink, Pause, Play, Send, Trash2 } from 'lucide-react'
import { useAvisos } from '../../componentes/Avisos.jsx'
import CampoData from '../../componentes/CampoData.jsx'
import { ErroCampo } from '../../componentes/Campos.jsx'
import Imagens from '../../componentes/Imagens.jsx'
import CamposDaPostagem, { OpcoesDaPostagem } from '../../componentes/CamposDaPostagem.jsx'
import Janela from '../../componentes/Janela.jsx'
import { dataHora } from '../../componentes/JanelaDetalhes.jsx'
import { EtiquetaSituacao } from '../../componentes/Seletores.jsx'
import { comentar, excluirCartao, salvarCartao } from '../../dados/cartoes.js'
import { useDemandasDoCartao } from '../../dados/demandas.js'
import { formatarData } from '../../lib/datas.js'
import { veTodasAsAreas } from '../../lib/papeis.js'
import { ehGrupoInterno, ehInterno, entraNoCalendario, ERRO_SEM_REDE, POSTAGEM_VAZIA, postagemDasOpcoes, redesDoCalendario, tiposDaPostagem } from '../../lib/postagens.js'
import { COLUNA_ENTREGUES, ETIQUETAS } from '../../lib/quadro.js'
import { formatarTempo } from '../../lib/tempo.js'

const ACOES = {
  criacao: 'criou o cartão',
  movimento: 'moveu o cartão',
  edicao: 'editou',
  importacao: 'importou do Trello',
}

const mostrarValor = (valor, campo) => {
  if (campo === 'prazo') return formatarData(valor)
  return Array.isArray(valor) ? valor.join(', ') : (valor ?? '')
}

export default function JanelaCartao({ cartao, ...resto }) {
  return (
    <Janela aberta={Boolean(cartao)} titulo="Cartão" aoFechar={resto.aoFechar} largura={720}>
      {cartao && <Conteudo key={cartao.id} cartao={cartao} {...resto} />}
    </Janela>
  )
}

function Conteudo({
  cartao, colunas, membros, membro, pessoa, podeMexer, podeApagar, podeUsarCronometro, rodando, temDemanda,
  nomeDaColuna, nomeDaPessoa, confirmar, aoCronometro, aoTempoManual, aoEntregar, aoFechar,
}) {
  const { avisar, executar } = useAvisos()
  const [dados, setDados] = useState({
    titulo: cartao.titulo ?? '',
    descricao: cartao.descricao ?? '',
    caminho: cartao.caminho ?? '',
    coluna: cartao.entregue ? COLUNA_ENTREGUES : cartao.coluna,
    etiquetas: cartao.etiquetas ?? [],
    responsaveis: cartao.responsaveis ?? [],
    prazo: cartao.prazo ?? null,
  })
  // "Adicionar ao Calendário?" começa mostrando se o cartão está no calendário hoje.
  const [calendario, setCalendario] = useState(() => entraNoCalendario(cartao))
  const [envio, setEnvio] = useState(() => tiposDaPostagem(cartao).envio)
  const [postagem, setPostagem] = useState({ ...POSTAGEM_VAZIA, ...cartao.postagem })
  const [erro, setErro] = useState('')
  const [erroDasRedes, setErroDasRedes] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const mudar = (campo, valor) => setDados((atual) => ({ ...atual, [campo]: valor }))
  const alternar = (campo, valor) =>
    setDados((atual) => ({ ...atual, [campo]: atual[campo].includes(valor) ? atual[campo].filter((v) => v !== valor) : [...atual[campo], valor] }))

  // Os grupos internos e o Envio Interno aparecem no cartão interno ou quando já estão marcados.
  const mostrarInterna = ehInterno(dados.etiquetas) || (cartao.postagem?.redes ?? []).some(ehGrupoInterno) || envio
  const opcoes = { redeSocial: calendario, interna: calendario && mostrarInterna, envio }

  const pessoasDaLista = membros.filter((m) => m.ativo !== false || dados.responsaveis.includes(m.id))

  async function salvar(evento) {
    evento.preventDefault()
    const novaPostagem = postagemDasOpcoes(postagem, opcoes)
    const semTitulo = !dados.titulo.trim()
    const semRede = calendario && redesDoCalendario(novaPostagem).length === 0
    setErro(semTitulo ? 'Informe o título do cartão.' : '')
    setErroDasRedes(semRede ? ERRO_SEM_REDE : '')
    if (semTitulo || semRede) return
    setOcupado(true)
    let mudou = false
    const deuCerto = await executar(async () => {
      const novos = { ...dados, titulo: dados.titulo.trim(), caminho: dados.caminho.trim(), postagem: novaPostagem }
      mudou = await salvarCartao(cartao, novos, membro.email, nomeDaColuna, mostrarValor)
    })
    setOcupado(false)
    if (!deuCerto) return
    avisar(mudou ? 'Cartão atualizado.' : 'Nada foi alterado.')
    aoFechar()
    if (dados.coluna === COLUNA_ENTREGUES && !cartao.entregue) aoEntregar(cartao)
  }

  async function excluir() {
    const sim = await confirmar({
      titulo: 'Excluir este cartão?',
      texto: `"${cartao.titulo}" sai do quadro. O tempo já registrado nas demandas continua valendo.`,
      botao: 'Excluir',
      perigo: true,
    })
    if (!sim) return
    if (await executar(() => excluirCartao(cartao), 'Cartão excluído.')) aoFechar()
  }

  return (
    <div className="janela-cartao">
      <form className="formulario" onSubmit={salvar} noValidate>
        <fieldset className="janela-cartao__campos" disabled={!podeMexer}>
          <label className="campo">
            <span className="campo__rotulo">Título</span>
            <input value={dados.titulo} onChange={(e) => mudar('titulo', e.target.value)} aria-invalid={Boolean(erro)} />
            <ErroCampo texto={erro} />
          </label>
          <div className="grade-duas grade-duas--formulario">
            <label className="campo">
              <span className="campo__rotulo">Coluna</span>
              <select value={dados.coluna} onChange={(e) => mudar('coluna', e.target.value)}>
                {colunas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </label>
            <CampoData rotulo="Prazo" valor={dados.prazo} aoMudar={(v) => mudar('prazo', v)} />
          </div>
          <fieldset className="campo">
            <legend className="campo__rotulo">Etiquetas</legend>
            <div className="janela-cartao__opcoes">
              {ETIQUETAS.map((etiqueta) => (
                <label key={etiqueta} className="opcao">
                  <input type="checkbox" checked={dados.etiquetas.includes(etiqueta)} onChange={() => alternar('etiquetas', etiqueta)} />
                  {etiqueta}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="campo">
            <legend className="campo__rotulo">Responsáveis</legend>
            <div className="janela-cartao__opcoes">
              {pessoasDaLista.map((m) => (
                <label key={m.id} className="opcao">
                  <input type="checkbox" checked={dados.responsaveis.includes(m.id)} onChange={() => alternar('responsaveis', m.id)} />
                  {m.nome}
                </label>
              ))}
            </div>
          </fieldset>
          <OpcoesDaPostagem calendario={calendario} envio={envio} mostrarEnvio={mostrarInterna} aoMudarCalendario={setCalendario} aoMudarEnvio={setEnvio} />
          {(calendario || envio) && (
            <CamposDaPostagem valor={postagem} aoMudar={setPostagem} {...opcoes} erroDasRedes={calendario ? erroDasRedes : ''} />
          )}
          <label className="campo">
            <span className="campo__rotulo">Descrição</span>
            <textarea rows={5} value={dados.descricao} onChange={(e) => mudar('descricao', e.target.value)} />
          </label>
        </fieldset>
        <CampoCaminho valor={dados.caminho} aoMudar={(v) => mudar('caminho', v)} somenteLeitura={!podeMexer} />
        <div className="janela-modal__acoes janela-cartao__acoes">
          {podeApagar && (
            <button type="button" className="botao botao--perigo" onClick={excluir}>
              <Trash2 aria-hidden="true" />
              Excluir
            </button>
          )}
          <button type="button" className="botao botao--secundario" onClick={aoFechar}>
            {podeMexer ? 'Cancelar' : 'Fechar'}
          </button>
          {podeMexer && (
            <button type="submit" className="botao botao--principal" disabled={ocupado}>
              Salvar
            </button>
          )}
        </div>
      </form>

      {cartao.trello?.url && (
        <a className="janela-cartao__trello" href={cartao.trello.url} target="_blank" rel="noreferrer">
          <ExternalLink aria-hidden="true" />
          Ver anexos e imagens no Trello
        </a>
      )}

      <TempoDoCartao
        cartao={cartao}
        membro={membro}
        podeUsarCronometro={podeUsarCronometro}
        rodando={rodando}
        temDemanda={temDemanda}
        aoCronometro={() => aoCronometro(cartao)}
        aoTempoManual={() => aoTempoManual(cartao)}
      />
      <section className="janela-cartao__secao">
        <h3 className="bloco__subtitulo">Imagens</h3>
        <Imagens dono={{ cartaoId: cartao.id }} podeAdicionar={podeMexer} />
      </section>
      <Comentarios cartao={cartao} pessoa={pessoa} podeMexer={podeMexer} />

      {(cartao.historico ?? []).length > 0 && (
        <details className="janela-cartao__historico">
          <summary>Histórico</summary>
          <ol className="historico">
            {[...cartao.historico].reverse().map((h, i) => (
              <li key={i}>
                <span className="historico__quando">{dataHora(h.quando)}</span>
                <span>
                  <strong>{nomeDaPessoa(h.quem)}</strong> {ACOES[h.acao] ?? h.acao}
                  {h.acao === 'edicao' && h.campo && ` ${h.campo}`}
                  {(h.antes || h.depois) && (
                    <span className="texto-suave">
                      {': '}
                      {h.antes || 'vazio'} para {h.depois || 'vazio'}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  )
}

// Pasta do conteúdo no computador. O navegador não deixa um site abrir pastas: o botão copia para colar no Explorador de Arquivos.
// Fica fora do bloco desativado para quem só lê também poder copiar.
function CampoCaminho({ valor, aoMudar, somenteLeitura }) {
  const { avisar } = useAvisos()
  const campo = useRef(null)

  // Alguns navegadores bloqueiam a área de transferência: aí o caminho fica selecionado e tenta do jeito antigo.
  async function copiar() {
    let copiou = false
    try {
      await navigator.clipboard.writeText(valor.trim())
      copiou = true
    } catch {
      campo.current.select()
      copiou = document.execCommand('copy')
    }
    if (copiou) avisar('Caminho copiado. Cole na barra de endereço do Explorador de Arquivos.')
    else avisar('Não deu para copiar. O caminho está selecionado: use Ctrl+C.', 'erro')
  }

  return (
    <div className="campo">
      <label className="campo__rotulo" htmlFor="caminho-do-cartao">
        Caminho
      </label>
      <div className="campo-caminho">
        <input
          id="caminho-do-cartao"
          ref={campo}
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          readOnly={somenteLeitura}
          placeholder={somenteLeitura ? '' : 'Cole aqui o caminho da pasta no computador'}
          autoComplete="off"
          spellCheck={false}
        />
        <button type="button" className="botao botao--secundario" onClick={copiar} disabled={!valor.trim()}>
          <Copy aria-hidden="true" />
          Copiar
        </button>
      </div>
    </div>
  )
}

function TempoDoCartao({ cartao, membro, podeUsarCronometro, rodando, temDemanda, aoCronometro, aoTempoManual }) {
  const vinculos = cartao.vinculos ?? []
  const veTudo = veTodasAsAreas(membro.papel)
  const areas = vinculos.map((v) => v.area).filter((area) => veTudo || (membro.areas ?? []).includes(area))
  const { dados: demandas } = useDemandasDoCartao(cartao.id, areas)
  const lista = demandas ?? []
  const total = lista.reduce((soma, d) => soma + (d.tempoGastoSeg ?? 0), 0)

  return (
    <section className="janela-cartao__secao">
      <h3 className="bloco__subtitulo">Cronômetro</h3>
      {lista.length > 0 ? (
        <>
          <ul className="janela-cartao__tempos">
            {lista.map((d) => (
              <li key={d.id}>
                <span>{d.responsavelNome}</span>
                <EtiquetaSituacao status={d.status} />
                <span className="numero">{formatarTempo(d.tempoGastoSeg ?? 0)}</span>
              </li>
            ))}
          </ul>
          <p className="janela-cartao__total">
            Tempo total: <strong className="numero">{formatarTempo(total)}</strong>
          </p>
        </>
      ) : (
        <p className="texto-suave texto-pequeno">Ninguém registrou tempo neste cartão ainda.</p>
      )}
      {podeUsarCronometro && (
        <div className="janela-cartao__botoes">
          <button type="button" className="botao botao--secundario" onClick={aoCronometro}>
            {rodando ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            {rodando ? 'Pausar o cronômetro' : temDemanda ? 'Retomar o cronômetro' : 'Iniciar o cronômetro'}
          </button>
          {/* Como no Meu Cronômetro, não soma tempo manual na demanda que está rodando. */}
          <button type="button" className="botao botao--secundario" onClick={aoTempoManual} disabled={rodando}>
            <ClockPlus aria-hidden="true" />
            Adicionar tempo manual
          </button>
        </div>
      )}
      {podeUsarCronometro && rodando && <p className="texto-suave texto-pequeno">Para adicionar tempo manual, pause o cronômetro antes.</p>}
    </section>
  )
}

function Comentarios({ cartao, pessoa, podeMexer }) {
  const { executar } = useAvisos()
  const [texto, setTexto] = useState('')
  const lista = [...(cartao.comentarios ?? [])].reverse()

  async function enviar(evento) {
    evento.preventDefault()
    if (!texto.trim()) return
    if (await executar(() => comentar(cartao, texto, pessoa))) setTexto('')
  }

  return (
    <section className="janela-cartao__secao">
      <h3 className="bloco__subtitulo">Comentários</h3>
      {podeMexer && (
        <form className="janela-cartao__comentar" onSubmit={enviar}>
          <label className="campo">
            <span className="campo__rotulo">Novo comentário</span>
            <textarea rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} />
          </label>
          <button type="submit" className="botao botao--secundario" disabled={!texto.trim()}>
            <Send aria-hidden="true" />
            Comentar
          </button>
        </form>
      )}
      {lista.length > 0 ? (
        <ol className="janela-cartao__comentarios">
          {lista.map((c, i) => (
            <li key={i}>
              <p className="janela-cartao__autor">
                <strong>{c.nome}</strong> <span className="texto-suave texto-pequeno">{dataHora(c.quando)}</span>
              </p>
              <p className="janela-cartao__texto">{c.texto}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="texto-suave texto-pequeno">Sem comentários.</p>
      )}
    </section>
  )
}
