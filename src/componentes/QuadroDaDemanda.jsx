import { useState } from 'react'
import { useCartao, useColunas } from '../dados/cartoes.js'
import {
  ehGrupoInterno, ehInterno, entraNoCalendario, formatoDoNome, POSTAGEM_VAZIA, postagemDasOpcoes, publicoInterno, redesDoCalendario,
} from '../lib/postagens.js'
import CampoCaminho from './CampoCaminho.jsx'
import CamposDaPostagem, { OpcoesDaPostagem } from './CamposDaPostagem.jsx'

// Pedido da pessoa em 17/12/2026: pela janela Editar demanda, pôr a demanda no Calendário e colar o Caminho da pasta.
// Os dois moram no cartão do Quadro: com cartão, gravam nele; sem cartão, responder Sim ou colar o Caminho cria um.
// A pergunta e o Caminho aparecem sempre: escondidos atrás de "Criar cartão no Quadro", a pessoa não achava.
// Guarda só o que a pessoa mexeu: o resto vem do cartão quando ele chega do Firestore.
export function useQuadroDaDemanda(demanda, { nome, publico }) {
  const { dados: cartao, carregando } = useCartao(demanda.cartaoId || null)
  const { dados: colunas } = useColunas()
  const [criarMarcado, setCriar] = useState(false)
  const [calendarioEscolhido, setCalendario] = useState(null)
  const [envioEscolhido, setEnvio] = useState(null)
  const [postagemEditada, setPostagem] = useState(null)
  const [caminhoEditado, setCaminho] = useState(null)

  const temCartao = Boolean(cartao)
  const calendario = calendarioEscolhido ?? (temCartao && entraNoCalendario(cartao))
  const envio = envioEscolhido ?? Boolean(cartao?.postagem?.envio)
  const caminho = caminhoEditado ?? cartao?.caminho ?? ''
  // Sem cartão, o Calendário, o Envio Interno e o Caminho precisam de um: "Criar cartão no Quadro" fica marcado sozinho.
  const cartaoObrigatorio = !temCartao && (calendario || envio || Boolean(caminho.trim()))
  const criar = !temCartao && (criarMarcado || cartaoObrigatorio)
  const base = postagemEditada ?? { ...POSTAGEM_VAZIA, ...cartao?.postagem }
  // O formato vem do nome só quando o cartão ainda não tem postagem, como no Meu Cronômetro.
  const postagem = { ...base, formato: base.formato || (cartao?.postagem ? '' : formatoDoNome(nome)) }
  const gruposNoCartao = (cartao?.postagem?.redes ?? []).some(ehGrupoInterno)
  const mostrarInterna = ehInterno(cartao?.etiquetas ?? []) || gruposNoCartao || publicoInterno(publico) || envio
  const opcoes = { redeSocial: calendario, interna: calendario && mostrarInterna, envio }
  const novaPostagem = postagemDasOpcoes(postagem, opcoes)
  const nomeDaColuna = cartao?.entregue ? 'Entregues' : colunas?.find((c) => c.id === cartao?.coluna)?.nome
  const mexeuNaPostagem = calendarioEscolhido !== null || envioEscolhido !== null || postagemEditada !== null

  return {
    cartao,
    carregando,
    colunas,
    temCartao,
    nomeDaColuna,
    criar,
    cartaoObrigatorio,
    setCriar,
    calendario,
    setCalendario,
    envio,
    setEnvio,
    postagem,
    setPostagem,
    caminho,
    setCaminho,
    mostrarInterna,
    opcoes,
    novaPostagem,
    semRede: calendario && redesDoCalendario(novaPostagem).length === 0,
    // Sem a pessoa mexer, o cartão não é regravado: editar o tempo não muda a postagem nem o caminho de ninguém.
    mudancas: {
      ...(mexeuNaPostagem ? { postagem: novaPostagem } : {}),
      ...(caminhoEditado !== null ? { caminho: caminho.trim() } : {}),
    },
  }
}

export default function QuadroDaDemanda({ quadro, erro }) {
  const { cartao, carregando, temCartao, nomeDaColuna, criar, cartaoObrigatorio, calendario, envio } = quadro
  return (
    <section className="quadro-da-demanda" aria-label="Quadro e Calendário">
      <h3 className="bloco__subtitulo">Quadro e Calendário</h3>
      {carregando ? (
        <p className="texto-suave texto-pequeno">Procurando o cartão no Quadro...</p>
      ) : (
        <>
          {temCartao ? (
            <p className="texto-pequeno">
              Cartão no Quadro: <strong>{cartao.titulo}</strong>
              {nomeDaColuna && `, em ${nomeDaColuna}`}.
            </p>
          ) : (
            <div className="quadro-da-demanda__criar">
              <label className="opcao">
                <input type="checkbox" checked={criar} disabled={cartaoObrigatorio} onChange={(e) => quadro.setCriar(e.target.checked)} />
                Criar cartão no Quadro
              </label>
              <p className="campo__ajuda">
                {cartaoObrigatorio
                  ? 'O Calendário e o Caminho ficam no cartão do Quadro: ele é criado ao salvar.'
                  : 'Esta demanda ainda não tem cartão no Quadro. Responder Sim no Calendário ou colar o Caminho cria o cartão ao salvar.'}
              </p>
            </div>
          )}
          <OpcoesDaPostagem calendario={calendario} envio={envio} mostrarEnvio={quadro.mostrarInterna} aoMudarCalendario={quadro.setCalendario} aoMudarEnvio={quadro.setEnvio} />
          {(calendario || envio) && <CamposDaPostagem valor={quadro.postagem} aoMudar={quadro.setPostagem} {...quadro.opcoes} erroDasRedes={calendario ? erro : ''} />}
          <CampoCaminho id="caminho-da-demanda" valor={quadro.caminho} aoMudar={quadro.setCaminho} />
        </>
      )}
    </section>
  )
}
