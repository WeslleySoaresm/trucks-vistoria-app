const http = require('node:http');

const emails = {
  'fake-admin-a': 'admin-a@example.test',
  'fake-equipe-a': 'equipe-a@example.test',
  'fake-admin-b': 'admin-b@example.test',
  'fake-equipe-b': 'equipe-b@example.test',
  'fake-gestor-a': 'gestor-a@example.test'
};

http.createServer((request, response) => {
  const token = (request.headers.authorization || '').replace(/^Bearer /, '');
  const email = emails[token];
  if (request.url !== '/auth/v1/user' || !email) {
    response.writeHead(401);
    response.end();
    return;
  }
  response.writeHead(200, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify({ email }));
}).listen(55871, '127.0.0.1', () => console.log('Autenticação fictícia: 127.0.0.1:55871'));
