import { useId, useMemo, useState } from 'react'
import { CampoLista, ErroCampo, SimNao } from '../../componentes/Campos.jsx'
import CamposDaPostagem, { OpcoesDaPostagem } from '../../componentes/CamposDaPostagem.jsx'
import { useHistoricoDaArea } from '../../dados/demandas.js'
import { useListas } from '../../dados/listas.js'
import { usePalavras, useTipos } from '../../dados/tipos.js'
import { classificar, prepararHistorico, textoDaOrigem } from '../../lib/classificacao.js'
import { hojeISO, mesDe } from '../../lib/datas.js'
import { ERRO_SEM_REDE, formatoDoNome, POSTAGEM_VAZIA, postagemDasOpcoes, publicoDePostagem, publicoInterno, redesDoCalendario } from '../../lib/postagens.js'
import { vaiParaOQuadro } from '../../lib/quadro.js'
import { regraAutomatica } from '../../lib/regras.js'
import { formatarTempo, horasParaSegundos } from '../../lib/tempo.js'

const VAZIO = { nome: '', tipo: '', publico: '', solicitante: '', usoIA: '', usoTemplate: '' }

// Campos de uma demanda nova, usados no formulário do cronômetro e no lançamento manual.
// Classifica o tipo enquanto o nome é digitado. Campos mexidos à mão param de mudar sozinhos.
export function useCamposDaDemanda(area, pessoa, inicial = {}) {
  const { dados: tipos } = useTipos(area)
  const { dados: palavras } = usePalavras(area)
  const { dados: listas } = useListas()
  const historicoBruto = useHistoricoDaArea(area)
  const historico = useMemo(() => prepararHistorico(historicoBruto ?? []), [historicoBruto])

  const [dados, setDados] = useState({ ...VAZIO, ...inicial })
  const [manual, setManual] = useState({})
  // Sem escolha da pessoa, o público dá o padrão de "Criar cartão no Quadro".
  const [noQuadroEscolhido, setNoQuadro] = useState(null)
  const [ehPostEscolhido, setEhPost] = useState(null)
  const [ehEnvioEscolhido, setEhEnvio] = useState(false)
  const [dadosDaPostagem, setPostagem] = useState(POSTAGEM_VAZIA)

  const classificacao = useMemo(
    () => classificar(dados.nome, { historico, palavras: palavras ?? [], tipos: tipos ?? [], email: pessoa.email, mesAtual: mesDe(hojeISO()) }),
    [dados.nome, historico, palavras, tipos, pessoa.email],
  )
  const tipo = manual.tipo ? dados.tipo : classificacao.tipo
  const tipoDaTabela = tipos?.find((t) => t.nome === tipo)
  const regra = regraAutomatica(dados.nome, tipo)
  const valor = (campo) => (manual[campo] ? dados[campo] : (regra?.[campo] ?? dados[campo]))
  const publico = manual.publico ? dados.publico : (tipoDaTabela?.publico ?? dados.publico)
  const solicitante = valor('solicitante')
  const usoIA = valor('usoIA')
  const usoTemplate = valor('usoTemplate')
  const noQuadro = noQuadroEscolhido ?? vaiParaOQuadro(publico)
  // A postagem mora no cartão: sem cartão não há postagem. "ehPost" é o Sim de "Adicionar ao Calendário?": com o público
  // Externo, marcar o cartão já responde Sim. Os grupos internos aparecem junto com as redes no público interno.
  const ehPost = noQuadro && (ehPostEscolhido ?? publicoDePostagem(publico))
  const mostrarInterna = publicoInterno(publico) || ehEnvioEscolhido
  const ehInterna = ehPost && mostrarInterna
  const ehEnvio = noQuadro && ehEnvioEscolhido
  const postagem = { ...dadosDaPostagem, formato: dadosDaPostagem.formato || formatoDoNome(dados.nome) }
  const postagemParaGravar = postagemDasOpcoes(postagem, { redeSocial: ehPost, interna: ehInterna, envio: ehEnvio })

  return {
    noQuadro,
    setNoQuadro,
    ehPost,
    setEhPost,
    ehInterna,
    mostrarInterna,
    semRede: ehPost && redesDoCalendario(postagemParaGravar).length === 0,
    ehEnvio,
    setEhEnvio,
    postagem,
    setPostagem,
    tipos,
    listas,
    classificacao,
    regra,
    tipoManual: Boolean(manual.tipo),
    nome: dados.nome,
    tipo,
    publico,
    solicitante,
    usoIA,
    usoTemplate,
    tipoDaTabela,
    mudarNome: (nome) => setDados((atual) => ({ ...atual, nome })),
    mudar: (campo, novo) => {
      setDados((atual) => ({ ...atual, [campo]: novo }))
      setManual((atual) => ({ ...atual, [campo]: true }))
    },
    // Trocar o tipo à mão para a sugestão automática e faz o Público acompanhar o tipo novo.
    escolherTipo: (novo) => {
      setDados((atual) => ({ ...atual, tipo: novo }))
      setManual((atual) => ({ ...atual, tipo: true, publico: false }))
    },
    limpar: () => {
      setDados(VAZIO)
      setManual({})
      setNoQuadro(null)
      setEhPost(null)
      setEhEnvio(false)
      setPostagem(POSTAGEM_VAZIA)
    },
    paraGravar: (dataSolicitacao) => ({
      area,
      nome: dados.nome.trim(),
      tipo,
      tipoDaTabela,
      publico,
      solicitante,
      usoIA,
      usoTemplate,
      dataSolicitacao,
      noQuadro,
      postagem: postagemParaGravar,
    }),
  }
}

export function CampoTipo({ campos, erro }) {
  const { nome, tipo, tipos, tipoDaTabela, classificacao, tipoManual, escolherTipo } = campos
  const id = useId()
  const semTipo = nome.trim() && !tipo
  return (
    <div className={`campo campo-tipo ${semTipo ? 'campo-tipo--faltando' : ''}`}>
      <label className="campo__rotulo" htmlFor={id}>
        Tipo
      </label>
      <select id={id} value={tipo} onChange={(e) => escolherTipo(e.target.value)} aria-invalid={Boolean(semTipo || erro)}>
        <option value="">Escolha o tipo</option>
        {(tipos ?? []).map((t) => (
          <option key={t.id} value={t.nome}>
            {t.nome}
          </option>
        ))}
      </select>
      <ErroCampo texto={erro} />
      {!tipoManual && classificacao.origem && <span className="campo__ajuda">{textoDaOrigem(classificacao)}</span>}
      {tipoManual && tipo && <span className="campo__ajuda">Escolhido por você</span>}
      {!tipoManual && classificacao.alternativas.length > 0 && (
        <div className="alternativas" aria-label="Outros tipos possíveis">
          {classificacao.alternativas.map((alternativa) => (
            <button key={alternativa} type="button" className="etiqueta-clicavel" onClick={() => escolherTipo(alternativa)}>
              {alternativa}
            </button>
          ))}
        </div>
      )}
      {tipoDaTabela && (
        <span className="campo__ajuda">
          Estimativa sem IA: {formatarTempo(horasParaSegundos(tipoDaTabela.minH))} a {formatarTempo(horasParaSegundos(tipoDaTabela.maxH))}
        </span>
      )}
    </div>
  )
}

export function CampoNoQuadro({ campos }) {
  return (
    <>
      <label className="opcao">
        <input type="checkbox" checked={campos.noQuadro} onChange={(e) => campos.setNoQuadro(e.target.checked)} />
        Criar cartão no Quadro
      </label>
      {!campos.noQuadro && <p className="campo__ajuda">Sem cartão, a demanda fica só no cronômetro e não entra no calendário de postagens.</p>}
    </>
  )
}

// Sim em "Adicionar ao Calendário?" sem nenhuma rede marcada: a demanda não começa (a postagem não entraria no calendário).
export const errosDaPostagem = (campos) => (campos.semRede ? { redes: ERRO_SEM_REDE } : {})

export function CampoDaPostagem({ campos, erro }) {
  if (!campos.noQuadro) return null
  const { ehPost, ehInterna, ehEnvio } = campos
  return (
    <>
      <OpcoesDaPostagem calendario={ehPost} envio={ehEnvio} mostrarEnvio={campos.mostrarInterna} aoMudarCalendario={campos.setEhPost} aoMudarEnvio={campos.setEhEnvio} />
      {(ehPost || ehEnvio) && (
        <>
          <CamposDaPostagem
            valor={campos.postagem}
            aoMudar={campos.setPostagem}
            redeSocial={ehPost}
            interna={ehInterna}
            envio={ehEnvio}
            erroDasRedes={ehPost ? erro : ''}
          />
          {ehPost && <p className="campo__ajuda">Com a data, a postagem já entra no calendário. Sem data, ela fica na lista Sem data, na tela Calendário.</p>}
        </>
      )}
    </>
  )
}

// Público, Solicitante, Uso de IA e Uso de Template. "children" entra no fim da primeira linha (a data de solicitação).
// Pedido da pessoa em 25/11/2026: nenhuma demanda nasce sem Público, Solicitante, Uso de IA e Uso de Template.
// Vale no Meu Cronômetro, no "Iniciar o cronômetro" do cartão e no lançamento manual de demanda nova. Recebe um objeto
// com esses quatro campos (os da tela ou os de uma demanda já gravada, como na janela "Antes de concluir").
export function errosDaClassificacao({ publico, solicitante, usoIA, usoTemplate }) {
  const erros = {}
  if (!publico) erros.publico = 'Escolha o público.'
  if (!solicitante) erros.solicitante = 'Escolha o solicitante.'
  if (!usoIA) erros.usoIA = 'Marque Sim ou Não.'
  if (!usoTemplate) erros.usoTemplate = 'Marque Sim ou Não.'
  return erros
}

export const faltaClassificacao = (demanda) => Object.keys(errosDaClassificacao(demanda ?? {})).length > 0

export function CamposDaClassificacao({ campos, children, erros = {} }) {
  const { listas, publico, solicitante, usoIA, usoTemplate, regra, mudar } = campos
  return (
    <>
      <div className="grade-tres">
        <CampoLista rotulo="Público" valor={publico} opcoes={listas?.publicos} aoMudar={(v) => mudar('publico', v)} erro={erros.publico} />
        <CampoLista rotulo="Solicitante" valor={solicitante} opcoes={listas?.solicitantes} aoMudar={(v) => mudar('solicitante', v)} erro={erros.solicitante} />
        {children}
        <SimNao rotulo="Uso de IA" valor={usoIA} aoMudar={(v) => mudar('usoIA', v)} erro={erros.usoIA} />
        <SimNao rotulo="Uso de Template" valor={usoTemplate} aoMudar={(v) => mudar('usoTemplate', v)} erro={erros.usoTemplate} />
      </div>
      {regra && <p className="campo__ajuda">Uso de IA, Template e Solicitante preenchidos pela regra: {regra.motivo}.</p>}
    </>
  )
}
