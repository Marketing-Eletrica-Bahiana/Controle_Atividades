import { useState } from 'react'
import { useCartao, useColunas } from '../dados/cartoes.js'
import {
  ehGrupoInterno, ehInterno, entraNoCalendario, formatoDoNome, POSTAGEM_VAZIA, postagemDasOpcoes, publicoInterno, redesDoCalendario,
} from '../lib/postagens.js'
import CamposDaPostagem, { OpcoesDaPostagem } from './CamposDaPostagem.jsx'

// Pedido da pessoa em 17/12/2026: pela janela Editar demanda, pôr a demanda no Calendário. A postagem mora no cartão do
// Quadro: com cartão, a pergunta "Adicionar ao Calendário?" grava nele; sem cartão, dá para criar um.
// Guarda só o que a pessoa mexeu: o resto vem do cartão quando ele chega do Firestore.
export function useQuadroDaDemanda(demanda, { nome, publico }) {
  const { dados: cartao, carregando } = useCartao(demanda.cartaoId || null)
  const { dados: colunas } = useColunas()
  const [criar, setCriar] = useState(false)
  const [calendarioEscolhido, setCalendario] = useState(null)
  const [envioEscolhido, setEnvio] = useState(null)
  const [postagemEditada, setPostagem] = useState(null)

  const temCartao = Boolean(cartao)
  const noQuadro = temCartao || criar
  const calendario = noQuadro && (calendarioEscolhido ?? (temCartao && entraNoCalendario(cartao)))
  const envio = noQuadro && (envioEscolhido ?? Boolean(cartao?.postagem?.envio))
  const base = postagemEditada ?? { ...POSTAGEM_VAZIA, ...cartao?.postagem }
  // O formato vem do nome só quando o cartão ainda não tem postagem, como no Meu Cronômetro.
  const postagem = { ...base, formato: base.formato || (cartao?.postagem ? '' : formatoDoNome(nome)) }
  const gruposNoCartao = (cartao?.postagem?.redes ?? []).some(ehGrupoInterno)
  const mostrarInterna = ehInterno(cartao?.etiquetas ?? []) || gruposNoCartao || publicoInterno(publico) || envio
  const opcoes = { redeSocial: calendario, interna: calendario && mostrarInterna, envio }
  const novaPostagem = postagemDasOpcoes(postagem, opcoes)
  const nomeDaColuna = cartao?.entregue ? 'Entregues' : colunas?.find((c) => c.id === cartao?.coluna)?.nome

  return {
    cartao,
    carregando,
    colunas,
    temCartao,
    nomeDaColuna,
    criar,
    setCriar,
    calendario,
    setCalendario,
    envio,
    setEnvio,
    postagem,
    setPostagem,
    mostrarInterna,
    opcoes,
    novaPostagem,
    semRede: calendario && redesDoCalendario(novaPostagem).length === 0,
    // Sem a pessoa mexer, o cartão não é regravado: editar o tempo não muda a postagem de ninguém.
    mexeu: calendarioEscolhido !== null || envioEscolhido !== null || postagemEditada !== null,
  }
}

export default function QuadroDaDemanda({ quadro, erro }) {
  const { cartao, carregando, temCartao, nomeDaColuna, criar, setCriar, calendario, envio } = quadro
  return (
    <section className="quadro-da-demanda" aria-label="Quadro e Calendário">
      <h3 className="bloco__subtitulo">Quadro e Calendário</h3>
      {carregando ? (
        <p className="texto-suave texto-pequeno">Procurando o cartão no Quadro...</p>
      ) : temCartao ? (
        <p className="texto-pequeno">
          Cartão no Quadro: <strong>{cartao.titulo}</strong>
          {nomeDaColuna && `, em ${nomeDaColuna}`}.
        </p>
      ) : (
        <>
          <label className="opcao">
            <input type="checkbox" checked={criar} onChange={(e) => setCriar(e.target.checked)} />
            Criar cartão no Quadro
          </label>
          {!criar && <p className="campo__ajuda">Esta demanda não tem cartão no Quadro. Sem cartão, ela não entra no Calendário.</p>}
        </>
      )}
      {!carregando && (temCartao || criar) && (
        <>
          <OpcoesDaPostagem calendario={calendario} envio={envio} mostrarEnvio={quadro.mostrarInterna} aoMudarCalendario={quadro.setCalendario} aoMudarEnvio={quadro.setEnvio} />
          {(calendario || envio) && <CamposDaPostagem valor={quadro.postagem} aoMudar={quadro.setPostagem} {...quadro.opcoes} erroDasRedes={calendario ? erro : ''} />}
        </>
      )}
    </section>
  )
}
