// Manejo seguro de contraseñas con scrypt (viene incluido en Node, sin librerías).
// Nunca se guarda la contraseña: se guarda un "hash", que no se puede revertir.
const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);

// Convierte una contraseña en "sal:hash". La sal es un valor aleatorio distinto
// para cada usuario: dos personas con la misma contraseña tienen hashes distintos.
async function hashPassword(password) {
  const sal = crypto.randomBytes(16);
  const hash = await scrypt(password, sal, 64);
  return `${sal.toString('hex')}:${hash.toString('hex')}`;
}

// Comprueba una contraseña contra el "sal:hash" guardado.
async function verificarPassword(password, guardado) {
  const [salHex, hashHex] = String(guardado).split(':');
  if (!salHex || !hashHex) return false;
  const esperado = Buffer.from(hashHex, 'hex');
  const calculado = await scrypt(password, Buffer.from(salHex, 'hex'), esperado.length);
  // timingSafeEqual compara sin revelar, por el tiempo que tarda, cuántos
  // caracteres coincidieron.
  return crypto.timingSafeEqual(calculado, esperado);
}

module.exports = { hashPassword, verificarPassword };