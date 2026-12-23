const API_URL = 'https://script.google.com/macros/s/AKfycbxkB2AWltxIzmnplzk5szbPvCutKFTS39CTCyxreI3PWrGdJ-T5i0u2Ho0dXZJTRVTe/exec';
const GOOGLE_CLIENT_ID = '1080037039680-0uftgbup0vc5o0rdjs90qmbhmu3fsi8k.apps.googleusercontent.com';
const nomeInput = document.getElementById('nome');
const formEnvio = document.getElementById('formEnvio');
const envioAcao = document.getElementById('envioAcao');
const envioToken = document.getElementById('envioToken');
const envioNome = document.getElementById('envioNome');
const envioFoto = document.getElementById('envioFoto');
const appArea = document.getElementById('appArea');
const loginStatus = document.getElementById('loginStatus');
const btnSair = document.getElementById('btnSair');
let idToken = null;
let tokenExp = 0;
// ========================================
// CONFIGURAÇÕES
// ========================================

const MODEL_URL =
  'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights';

const LIMITE_DISTANCIA = 0.45;

const video = document.getElementById('video');

const statusElemento = document.getElementById('status');

const btnIniciar = document.getElementById('btnIniciar');
const btnCadastrar = document.getElementById('btnCadastrar');
const btnReconhecer = document.getElementById('btnReconhecer');
const btnLimpar = document.getElementById('btnLimpar');
const btnParar = document.getElementById('btnParar');

let streamAtual = null;
let modelosCarregados = false;
let ocupado = false;

// Referência temporária, somente na memória.
let referenciaFacial = null;


// ========================================
// RELÓGIO
// ========================================

function atualizarRelogio() {

  document.getElementById('relogio').textContent =
    new Date().toLocaleString('pt-BR', {
      timeZone: 'America/Sao_Paulo'
    });

}

atualizarRelogio();

setInterval(atualizarRelogio, 1000);


// ========================================
// STATUS
// ========================================

function atualizarStatus(mensagem) {
  statusElemento.textContent = mensagem;
}


// ========================================
// CONTROLES
// ========================================

function atualizarBotoes() {

  const cameraAtiva =
    streamAtual !== null &&
    streamAtual.getVideoTracks().some(
      track => track.readyState === 'live'
    );

  btnIniciar.disabled = ocupado || cameraAtiva || !tokenValido();

  btnCadastrar.disabled = ocupado || !cameraAtiva || !tokenValido();

  btnReconhecer.disabled =
    ocupado || !cameraAtiva || !tokenValido();

  btnLimpar.disabled = ocupado || !referenciaFacial || !tokenValido();

  btnParar.disabled = ocupado || !cameraAtiva || !tokenValido();

}


// ========================================
// INICIAR CÂMERA
// ========================================

async function iniciarCamera() {

  if (ocupado || streamAtual) return;

  ocupado = true;

  atualizarBotoes();

  try {

    atualizarStatus('Iniciando câmera...');

    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false
    });

    console.log('Stream recebido:', stream);

    streamAtual = stream;

    video.srcObject = stream;

    video.muted = true;

    video.playsInline = true;

    await video.play();

    console.log('Vídeo iniciado:', {
      largura: video.videoWidth,
      altura: video.videoHeight,
      estado: video.readyState
    });

    atualizarStatus('Câmera funcionando!');

  } catch (erro) {

    console.error('Erro ao iniciar câmera:', erro);

    atualizarStatus(
      'Erro: ' + erro.name + ' - ' + erro.message
    );

    pararCamera();

  } finally {

    ocupado = false;

    atualizarBotoes();

  }

}


// ========================================
// PARAR CÂMERA
// ========================================

function pararCamera() {

  if (streamAtual) {

    streamAtual.getTracks().forEach(track => track.stop());

    streamAtual = null;

  }

  video.srcObject = null;

  atualizarBotoes();

}


// ========================================
// CARREGAR MODELOS FACIAIS
// ========================================

async function carregarModelos() {

  if (modelosCarregados) return;

  if (typeof faceapi === 'undefined') {
    throw new Error('Biblioteca face-api.js não carregada.');
  }

  atualizarStatus('Carregando modelos faciais...');

  await Promise.all([

    faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),

    faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),

    faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)

  ]);

  modelosCarregados = true;

}


// ========================================
// CAPTURAR REFERÊNCIA FACIAL
// ========================================

async function capturarDescriptor() {

  if (
    !streamAtual ||
    video.readyState < 2 ||
    video.videoWidth === 0
  ) {
    throw new Error('A câmera ainda não está pronta.');
  }

  await carregarModelos();

  const deteccoes = await faceapi
    .detectAllFaces(
      video,
      new faceapi.TinyFaceDetectorOptions({
        inputSize: 416,
        scoreThreshold: 0.3
      })
    )
    .withFaceLandmarks()
    .withFaceDescriptors();

  if (deteccoes.length === 0) {
    throw new Error('Nenhum rosto detectado.');
  }

  if (deteccoes.length > 1) {
    throw new Error('Mantenha apenas um rosto na câmera.');
  }

  const descriptor = Array.from(
    deteccoes[0].descriptor
  );

  if (
    descriptor.length !== 128 ||
    descriptor.some(valor => !Number.isFinite(valor))
  ) {
    throw new Error('Referência facial inválida.');
  }

  return descriptor;

}


// ========================================
// CADASTRAR ROSTO
// ========================================

async function cadastrarRosto() {
  if (ocupado || !streamAtual || !exigirLogin()) return;
  const nome = nomeInput.value.trim();
  if (!nome) { atualizarStatus('Informe o nome.'); nomeInput.focus(); return; }
  await enviarOperacao('cadastrar', nome);
}
let requisicaoPendente = null;
let temporizadorAviso = null;
function notificar(mensagem, erro = false) {
  const el = document.getElementById('notificacao');
  el.textContent = mensagem;
  el.className = erro ? 'notificacao erro' : 'notificacao';
  el.hidden = false;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => { el.hidden = true; }, 7000);
}
window.addEventListener('message', evento => {
  if (!/^https:\/\/[a-z0-9-]+\.googleusercontent\.com$/.test(evento.origin) &&
      evento.origin !== 'https://script.google.com') return;
  const frame = document.getElementById('frameResultado');
  if (evento.source !== frame.contentWindow) return;
  const dados = evento.data;
  if (!dados || dados.tipo !== 'controle-presenca-resultado' || !requisicaoPendente ||
      dados.reqId !== requisicaoPendente.id) return;
  clearTimeout(requisicaoPendente.timeout);
  requisicaoPendente = null;
  ocupado = false;
  atualizarBotoes();
  const mensagem = String(dados.mensagem || 'Resposta recebida.');
  atualizarStatus(mensagem);
  notificar(mensagem, !dados.sucesso);
});
async function enviarOperacao(acao, nome) {
  if (ocupado || !exigirLogin()) return;
  ocupado = true;
  atualizarBotoes();
  try {
    atualizarStatus('Capturando vetor facial...');
    const descriptor = await capturarDescriptor();
    if (!exigirLogin()) throw new Error('Sessão expirada.');
    const reqId = crypto.randomUUID();
    envioAcao.value = acao;
    envioToken.value = idToken;
    envioNome.value = nome;
    envioFoto.value = JSON.stringify(descriptor);
    document.getElementById('envioReq').value = reqId;
    formEnvio.action = API_URL;
    requisicaoPendente = {
      id: reqId,
      timeout: setTimeout(() => {
        requisicaoPendente = null;
        ocupado = false;
        atualizarBotoes();
        atualizarStatus('Não foi possível confirmar a resposta do servidor. Verifique o histórico do Apps Script antes de reenviar.');
        notificar('Resposta não confirmada. Verifique o histórico antes de tentar novamente.', true);
      }, 45000)
    };
    formEnvio.submit();
    atualizarStatus('Aguardando confirmação do servidor...');
  } catch (erro) {
    if (requisicaoPendente) clearTimeout(requisicaoPendente.timeout);
    requisicaoPendente = null;
    ocupado = false;
    atualizarBotoes();
    atualizarStatus('Erro: ' + erro.message);
    notificar('Erro: ' + erro.message, true);
    console.error(erro);
  }
}

// ========================================
// CALCULAR DISTÂNCIA FACIAL
// ========================================

function calcularDistancia(a, b) {

  if (
    !Array.isArray(a) ||
    !Array.isArray(b) ||
    a.length !== 128 ||
    b.length !== 128
  ) {
    throw new Error('Vetores faciais incompatíveis.');
  }

  let soma = 0;

  for (let i = 0; i < a.length; i++) {

    soma += Math.pow(a[i] - b[i], 2);

  }

  return Math.sqrt(soma);

}


// ========================================
// RECONHECER ROSTO
// ========================================

async function reconhecerRosto() {
  if (ocupado || !streamAtual || !exigirLogin()) return;
  await enviarOperacao('reconhecer', '');
}

// ========================================
// LIMPAR REFERÊNCIA
// ========================================

function limparCadastro() {

  if (ocupado) return;

  referenciaFacial = null;

  atualizarStatus('Referência facial removida da memória.');

  atualizarBotoes();

}


// ========================================
// EVENTOS
// ========================================

btnIniciar.addEventListener('click', iniciarCamera);

btnCadastrar.addEventListener('click', cadastrarRosto);

btnReconhecer.addEventListener('click', reconhecerRosto);

btnLimpar.addEventListener('click', limparCadastro);

btnParar.addEventListener('click', () => {

  pararCamera();

  atualizarStatus('Câmera desligada.');

});



atualizarBotoes();
function tokenValido() { return !!idToken && Date.now() < tokenExp - 60000; }
function exigirLogin() {
  if (tokenValido()) return true;
  sair(); atualizarStatus('Sessao expirada. Entre novamente.'); return false;
}
function sair() {
  idToken = null; tokenExp = 0; envioToken.value = '';
  referenciaFacial = null; pararCamera();
  appArea.hidden = true; btnSair.hidden = true;
  document.getElementById("loginArea").hidden = false;
  mostrarTela("telaInicial");
  loginStatus.textContent = 'Entre para continuar.';
  if (window.google?.accounts?.id) google.accounts.id.disableAutoSelect();
  atualizarBotoes();
}
btnSair.addEventListener('click', sair);
function receberCredencial(resposta) {
  try {
    const token = resposta.credential;
    const base64 = token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
    const dados = JSON.parse(atob(base64)); // apenas interface; backend valida token
    if (dados.aud !== GOOGLE_CLIENT_ID || !Number.isFinite(Number(dados.exp))) throw new Error('Token inesperado.');
    idToken = token; tokenExp = Number(dados.exp) * 1000;
    if (!tokenValido()) throw new Error('Token expirado.');
    appArea.hidden = false; btnSair.hidden = false;
    document.getElementById("loginArea").hidden = true;
    mostrarTela("telaInicial");
    loginStatus.textContent = 'Conta Google: ' + (dados.email || 'conectada');
    atualizarStatus('Login recebido. Permissoes serao verificadas pelo servidor.');
    atualizarBotoes();
  } catch (erro) { sair(); loginStatus.textContent = 'Falha no login: ' + erro.message; }
}
window.addEventListener('load', () => {
  if (!window.google?.accounts?.id) { loginStatus.textContent = 'Falha ao carregar Google Identity Services.'; return; }
  google.accounts.id.initialize({client_id: GOOGLE_CLIENT_ID, callback: receberCredencial, auto_select:false});
  google.accounts.id.renderButton(document.getElementById('googleLogin'), {theme:'outline', size:'large'});
});

// Navegacao local, sem novas chamadas HTTP.
function mostrarTela(id) {
  for (const tela of ['telaInicial','telaCadastro','telaTarefa']) {
    document.getElementById(tela).hidden = tela !== id;
  }
  if (id !== 'telaCadastro') {
    pararCamera();
    atualizarStatus('Câmera desligada.');
  }
}
document.getElementById('opCadastrar').addEventListener('click', () => mostrarTela('telaCadastro'));
document.getElementById('opTarefa').addEventListener('click', () => mostrarTela('telaTarefa'));
document.querySelectorAll('[data-voltar]').forEach(botao => botao.addEventListener('click', () => mostrarTela('telaInicial')));
