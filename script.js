// Substitua pelo link /exec da sua implantacao do Apps Script.
const API_URL = 'https://script.google.com/macros/s/AKfycbxkB2AWltxIzmnplzk5szbPvCutKFTS39CTCyxreI3PWrGdJ-T5i0u2Ho0dXZJTRVTe/exec';
const envioAcao = document.getElementById('envioAcao');
const nomeInput = document.getElementById('nome');
const formEnvio = document.getElementById('formEnvio');
const envioNome = document.getElementById('envioNome');
const envioFoto = document.getElementById('envioFoto');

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

  btnIniciar.disabled = ocupado || cameraAtiva;

  btnCadastrar.disabled = ocupado || !cameraAtiva;

  btnReconhecer.disabled =
    ocupado || !cameraAtiva;

  btnLimpar.disabled = ocupado || !referenciaFacial;

  btnParar.disabled = ocupado || !cameraAtiva;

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
  if (ocupado || !streamAtual) return;
  const nome = nomeInput.value.trim();
  if (!nome) { atualizarStatus('Informe o nome do colaborador.'); nomeInput.focus(); return; }
  if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(API_URL)) {
    atualizarStatus('Configure API_URL com o endereco /exec do Apps Script.'); return;
  }
  // Abrir aba na acao do clique evita bloqueadores de pop-up.
  const resultado = window.open('', 'resultadoCadastro');
  if (!resultado) { atualizarStatus('Permita pop-ups para visualizar o resultado do cadastro.'); return; }
  resultado.document.write('<p>Preparando envio do cadastro...</p>');
  ocupado = true;
  atualizarBotoes();
  try {
    atualizarStatus('Validando rosto e gerando vetor facial...');
    const descriptor = await capturarDescriptor();
    // A coluna foto guarda o vetor facial, nao uma imagem.
    const foto = JSON.stringify(descriptor);
    envioAcao.value = 'cadastrar';
    envioNome.value = nome;
    envioFoto.value = foto;
    formEnvio.action = API_URL;
    formEnvio.submit();
    referenciaFacial = descriptor;
    atualizarStatus('Cadastro enviado. Confira a confirmacao na nova aba antes de considerar salvo.');
  } catch (erro) {
    resultado.close();
    atualizarStatus('Erro no cadastro: ' + erro.message);
    console.error(erro);
  } finally {
    ocupado = false;
    atualizarBotoes();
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
  if (ocupado || !streamAtual) return;
  const resultado = window.open('', 'resultadoCadastro');
  if (!resultado) {
    atualizarStatus('Permita pop-ups para visualizar o reconhecimento.');
    return;
  }
  resultado.document.write('<p>Preparando reconhecimento...</p>');
  ocupado = true;
  atualizarBotoes();
  try {
    atualizarStatus('Capturando rosto e consultando cadastros...');
    const descriptor = await capturarDescriptor();
    envioAcao.value = 'reconhecer';
    envioNome.value = '';
    envioFoto.value = JSON.stringify(descriptor);
    formEnvio.action = API_URL;
    formEnvio.submit();
    atualizarStatus('Consulta enviada. Veja o resultado na nova aba.');
  } catch (erro) {
    resultado.close();
    atualizarStatus('Erro no reconhecimento: ' + erro.message);
    console.error(erro);
  } finally {
    ocupado = false;
    atualizarBotoes();
  }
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
