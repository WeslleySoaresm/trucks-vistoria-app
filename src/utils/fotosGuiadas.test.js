import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANGULOS_FOTO, progressoFotos } from './fotosGuiadas.js';

test('exige cada ângulo, mesmo quando existem fotografias repetidas ou antigas', () => {
  const progresso = progressoFotos([
    { categoria: 'frente' },
    { categoria: 'frente' },
    {}
  ], 'nao');

  assert.equal(progresso.concluidas, 1);
  assert.equal(progresso.total, 6);
  assert.equal(progresso.proxima.id, 'traseira');
});

test('exige fotografia de avarias apenas quando existem avarias', () => {
  const fotos = ANGULOS_FOTO.map(angulo => ({ categoria: angulo.id }));
  assert.equal(progressoFotos(fotos, 'nao').emFalta.length, 0);
  assert.equal(progressoFotos(fotos, 'sim').proxima.id, 'avaria');
  assert.equal(progressoFotos([...fotos, { categoria: 'avaria' }], 'sim').emFalta.length, 0);
});

test('a remoção ou reclassificação de uma fotografia volta a exigir o ângulo', () => {
  const fotos = ANGULOS_FOTO.map(angulo => ({ categoria: angulo.id }));
  fotos[0].categoria = 'extra';
  assert.deepEqual(progressoFotos(fotos, 'nao').emFalta.map(angulo => angulo.id), ['frente']);
});
