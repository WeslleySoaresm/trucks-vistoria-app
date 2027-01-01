const assert = require('node:assert/strict');

const api = 'http://127.0.0.1:55872/api';
const own = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1';
const colleague = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2';
const foreign = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
const legacy = 'cccccccc-cccc-cccc-cccc-ccccccccccc1';

async function request(path, token, method = 'GET', body) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(api + path, { method, headers, body: body && JSON.stringify(body) });
  const text = await response.text();
  let value;
  try { value = JSON.parse(text); } catch { value = text; }
  return { status: response.status, value };
}

async function run() {
  assert.equal((await request('/Vistoria?visao=dados')).status, 401);
  assert.equal((await request('/Vistoria', 'fake-admin-a')).status, 400);
  assert.equal((await request('/Vistoria?visao=dados', 'fake-equipe-a')).status, 403);
  assert.equal((await request('/Vistoria?visao=meta', 'fake-gestor-a')).status, 403);

  const employee = await request('/Vistoria?visao=meta', 'fake-equipe-a');
  assert.equal(employee.status, 200);
  assert.deepEqual(employee.value.map(item => item.id), [own]);
  assert.equal(employee.value[0].evidencias.length, 1);
  const history = await request('/Vistoria?visao=historico', 'fake-equipe-a');
  assert.deepEqual(history.value.map(item => item.id), [own]);

  const manager = await request('/Vistoria?visao=dados', 'fake-gestor-a');
  assert.deepEqual(manager.value.map(item => item.id).sort(), [own, colleague].sort());
  const dashboard = await request('/Vistoria?visao=painel', 'fake-gestor-a');
  assert.equal(dashboard.status, 200);
  assert.deepEqual(dashboard.value.map(item => item.id).sort(), [own, colleague].sort());
  assert.equal(dashboard.value.find(item => item.id === own).qtdFotos, 1);
  assert.ok(dashboard.value.every(item => !('observacao' in item) && !('localizacao' in item) && !('evidencias' in item)));
  assert.ok(!manager.value.some(item => item.id === legacy || item.id === foreign));

  const payload = {
    Placa: 'NOVO001', ClienteNome: 'Ficticio', UsuarioId: '44444444-4444-4444-4444-444444444444',
    EmpresaNome: 'Empresa B', Equipe: 'Equipe 1', Evidencias: []
  };
  const created = await request('/Vistoria', 'fake-equipe-a', 'POST', payload);
  assert.equal(created.status, 200, JSON.stringify(created.value));
  const nowOwn = await request('/Vistoria?visao=meta', 'fake-equipe-a');
  const createdRecord = nowOwn.value.find(item => item.id === created.value.id);
  assert.equal(createdRecord.usuarioId, '22222222-2222-2222-2222-222222222222');
  assert.equal(createdRecord.empresaNome, 'Empresa A');
  assert.ok(!(await request('/Vistoria?visao=dados', 'fake-admin-b')).value.some(item => item.id === created.value.id));

  assert.equal((await request(`/Vistoria/${own}?visao=meta`, 'fake-equipe-a', 'DELETE')).status, 403);
  assert.equal((await request('/usuario/permissoes/acoes/roles/funcionario', 'fake-admin-a', 'PUT', {
    permissions: { 'meta.excluir': true }
  })).status, 204);
  assert.equal((await request(`/Vistoria/${colleague}?visao=meta`, 'fake-equipe-a', 'DELETE')).status, 404);
  assert.equal((await request(`/Vistoria/${foreign}?visao=dados`, 'fake-admin-a', 'DELETE')).status, 404);
  assert.equal((await request('/Vistoria/acoes/excluir-massa?visao=dados', 'fake-admin-a', 'DELETE', [own, foreign])).status, 404);
  assert.ok((await request('/Vistoria?visao=dados', 'fake-admin-a')).value.some(item => item.id === own));
  assert.equal((await request(`/Vistoria/${own}?visao=meta`, 'fake-equipe-a', 'DELETE')).status, 200);

  assert.equal((await request('/usuario/permissoes/acoes/roles/funcionario', 'fake-admin-a', 'PUT', {
    permissions: { 'nova.criar': false }
  })).status, 204);
  assert.equal((await request('/Vistoria', 'fake-equipe-a', 'POST', payload)).status, 403);
  console.log('Vistorias: quarentena, autenticação, escopos, dados mínimos, criação e exclusão passaram.');
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
