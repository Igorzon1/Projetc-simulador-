// Gera um único anexo para assistentes que não conseguem ler o repositório.
// A lista é explícita para nunca incluir credenciais ou arquivos da máquina.
import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const files = ['AGENTS.md', 'docs/CONTEXTO.md', 'CHANGELOG.md']
const header = [
  '# IMPACTO • Contexto para uma nova conversa',
  '',
  'O repositório do projeto é https://github.com/Igorzon1/Projetc-simulador-',
  '',
  'Este anexo reúne as orientações, o estado e o histórico do projeto. Use a tarefa da mensagem atual como ponto de partida. Se tiver acesso ao repositório, confira se os documentos abaixo continuam atuais. Se faltar o código, indique quais arquivos precisa ler para realizar a tarefa.',
].join('\n')
const sections = files.map((path) => {
  const content = readFileSync(new URL(path, root), 'utf8').trim()
  if (!content.startsWith('# ')) throw new Error('Documento vazio ou inválido em ' + path)
  return ['Origem — ' + path, '', content].join('\n')
})
const target = new URL('CONTEXTO-IA.md', root)
writeFileSync(target, [header, ...sections].join('\n\n---\n\n') + '\n', 'utf8')
console.log('CONTEXTO-IA.md gerado com ' + files.length + ' documentos.')
