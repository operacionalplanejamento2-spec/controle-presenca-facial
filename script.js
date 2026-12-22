const MODEL_URL =
  'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights';

const video = document.getElementById('video');
const statusElemento = document.getElementById('status');

const btnIniciar = document.getElementById('btnIniciar');
const btnDetectar = document.getElementById('btnDetectar');
const btnParar = document.getElementById('btnParar');

let streamAtual = null;
let modeloCarregado = false;
let ocupado = false;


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
// INICIAR CÂMERA
// ========================================

async function iniciarCamera() {

  if (ocupado) return;

  ocupado = true;
  btnIniciar.disabled = true;

  try {

    atualizarStatus('Solicitando acesso à câmera...');

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Câmera indisponível neste navegador.');
    }

    streamAtual = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'user',
        width: { ideal: 640 },
        height: { ideal: 480 }
      },
      audio: false
    });

    video.srcObject = streamAtual;

    await video.play();

    atualizarStatus('Câmera funcionando!');

    btnDetectar.disabled = false;
    btnParar.disabled = false;

  } catch (erro) {

    pararCamera();

    atualizarStatus('Erro na câmera: ' + erro.message);

    console.error(erro);

  } finally {

    ocupado = false;

  }

}


// ========================================
// CARREGAR MODELO
// ========================================

async function carregarModelo() {

  if (modeloCarregado) return;

  if (typeof faceapi === 'undefined') {
    throw new Error('Biblioteca face-api.js não carregada.');
  }

  atualizarStatus('Carregando modelo facial...');

  await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);

  modeloCarregado = true;

}


// ========================================
// DETECTAR ROSTO
// ========================================

async function detectarRosto() {

  if (ocupado || !streamAtual) return;

  ocupado = true;
  btnDetectar.disabled = true;

  try {

    await carregarModelo();

    atualizarStatus('Procurando rosto...');

    const deteccoes = await faceapi.detectAllFaces(
      video,
      new faceapi.TinyFaceDetectorOptions({
        inputSize: 416,
        scoreThreshold: 0.3
      })
    );

    if (deteccoes.length === 0) {

      atualizarStatus('Nenhum rosto detectado.');

    } else if (deteccoes.length === 1) {

      atualizarStatus('Rosto detectado com sucesso!');

    } else {

      atualizarStatus(
        deteccoes.length + ' rostos detectados.'
      );

    }

  } catch (erro) {

    atualizarStatus('Erro: ' + erro.message);

    console.error(erro);

  } finally {

    ocupado = false;
    btnDetectar.disabled = !streamAtual;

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

  btnIniciar.disabled = false;
  btnDetectar.disabled = true;
  btnParar.disabled = true;

}


// ========================================
// EVENTOS
// ========================================

btnIniciar.addEventListener('click', iniciarCamera);

btnDetectar.addEventListener('click', detectarRosto);

btnParar.addEventListener('click', () => {

  pararCamera();

  atualizarStatus('Câmera desligada.');

});
