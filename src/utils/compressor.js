const MAX_DIMENSION = 1600;
const MAX_FILE_SIZE = 25 * 1024 * 1024;
const HEIC_EXTENSIONS = /\.(heic|heif)$/i;

function carregarImagem(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();

    image.decoding = 'async';
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(
        HEIC_EXTENSIONS.test(file.name || '')
          ? 'O formato HEIC não pôde ser convertido neste aparelho. Exporte a imagem como JPEG na galeria e tente novamente.'
          : 'Não foi possível ler esta imagem. Escolha outra foto.'
      ));
    };
    image.src = url;
  });
}

function calcularDimensoes(width, height) {
  const maiorLado = Math.max(width, height);
  if (maiorLado <= MAX_DIMENSION) return [width, height];

  const escala = MAX_DIMENSION / maiorLado;
  return [Math.round(width * escala), Math.round(height * escala)];
}

function canvasParaBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => blob
        ? resolve(blob)
        : reject(new Error('Não foi possível compactar a imagem.')),
      'image/jpeg',
      0.78
    );
  });
}

export async function otimizarImagem(arquivo) {
  if (!arquivo?.type?.startsWith('image/') && !HEIC_EXTENSIONS.test(arquivo?.name || '')) {
    throw new Error('Selecione um arquivo de imagem válido.');
  }

  if (arquivo.size > MAX_FILE_SIZE) {
    throw new Error('A foto ultrapassa 25 MB. Escolha uma imagem menor.');
  }

  let bitmap = null;
  let image = null;
  let canvas = null;

  try {
    try {
      bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
    } catch {
      image = await carregarImagem(arquivo);
    }

    const source = bitmap || image;
    const [width, height] = calcularDimensoes(source.width, source.height);
    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Não foi possível preparar a imagem neste aparelho.');

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, 0, 0, width, height);

    return await canvasParaBlob(canvas);
  } finally {
    bitmap?.close();
    if (image) {
      image.src = '';
      image.onload = null;
      image.onerror = null;
    }
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}
