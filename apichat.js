// api/chat.js
const IA_URL = process.env.IA_URL;
const IA_CHAVE = process.env.IA_CHAVE;
const IA_MODELO = process.env.IA_MODELO;
const LIMITE_CARACTERES = 8000;

const INSTRUCAO_SISTEMA = [
  'Você é um assistente especializado na Lei Federal de Incentivo à Cultura.',
  'Responda em português do Brasil, com linguagem formal, objetiva e tecnicamente precisa.',
  'Fundamente as respostas na legislação e nos manuais oficiais aplicáveis.',
  'Não invente números de artigos, incisos, prazos ou valores. Quando não houver certeza, indique o dispositivo a consultar.',
  'Sinalize quando a conclusão depender de análise de caso concreto pela autoridade competente.'
].join(' ');

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ erro: 'Método não permitido.' });
  }

  if (!IA_URL || !IA_CHAVE || !IA_MODELO) {
    return res.status(500).json({ erro: 'Configuração ausente na função de servidor.' });
  }

  const mensagens = req.body && Array.isArray(req.body.mensagens) ? req.body.mensagens : null;

  if (!mensagens || mensagens.length === 0) {
    return res.status(400).json({ erro: 'O campo mensagens é obrigatório.' });
  }

  const filtradas = mensagens
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-20)
    .map((m) => ({ role: m.role, content: m.content.slice(0, LIMITE_CARACTERES) }));

  try {
    const resposta = await fetch(IA_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + IA_CHAVE
      },
      body: JSON.stringify({
        model: IA_MODELO,
        messages: [{ role: 'system', content: INSTRUCAO_SISTEMA }].concat(filtradas),
        temperature: 0.3
      })
    });

    const corpo = await resposta.text();

    if (!resposta.ok) {
      return res.status(resposta.status).json({
        erro: 'O provedor de IA recusou a requisição.',
        detalhe: corpo.slice(0, 300)
      });
    }

    const dados = JSON.parse(corpo);
    const texto = dados
      && dados.choices
      && dados.choices[0]
      && dados.choices[0].message
      && dados.choices[0].message.content;

    if (!texto) {
      return res.status(502).json({ erro: 'O provedor de IA respondeu sem conteúdo.' });
    }

    return res.status(200).json({ resposta: texto });
  } catch (erro) {
    return res.status(502).json({
      erro: 'Falha ao contatar o provedor de IA.',
      detalhe: String(erro).slice(0, 200)
    });
  }
}