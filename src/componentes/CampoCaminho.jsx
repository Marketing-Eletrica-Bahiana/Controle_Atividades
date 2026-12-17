import { useRef } from 'react'
import { Copy } from 'lucide-react'
import { useAvisos } from './Avisos.jsx'

// Pasta do conteúdo no computador, guardada no cartão do Quadro. Usado na janela do cartão e na janela Editar demanda.
// O navegador não deixa um site abrir pastas: o botão copia para colar no Explorador de Arquivos.
// Quem só lê também pode copiar, por isso o campo não fica desativado, só sem edição.
export default function CampoCaminho({ valor, aoMudar, somenteLeitura = false, id = 'caminho-do-cartao' }) {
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
      <label className="campo__rotulo" htmlFor={id}>
        Caminho
      </label>
      <div className="campo-caminho">
        <input
          id={id}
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
