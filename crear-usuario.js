// Crea un empleado desde la terminal:   node crear-usuario.js
// No hay registro público: solo quien tenga acceso al servidor puede crear cuentas.
const readline = require('readline');
const pool = require('./db');
const { hashPassword } = require('./auth');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

// Pregunta normal
function preguntar(texto) {
  return new Promise((resolver) => rl.question(texto, resolver));
}

// Pregunta ocultando lo que se escribe (para la contraseña)
function preguntarOculto(texto) {
  return new Promise((resolver) => {
    const salidaOriginal = rl._writeToOutput;
    process.stdout.write(texto);
    rl._writeToOutput = () => {};
    rl.question('', (respuesta) => {
      rl._writeToOutput = salidaOriginal;
      process.stdout.write('\n');
      resolver(respuesta);
    });
  });
}

async function main() {
  const nombre = (await preguntar('Nombre completo: ')).trim();
  const email = (await preguntar('Correo: ')).trim().toLowerCase();
  const rolEntrada = (await preguntar('Rol (admin o empleado) [empleado]: ')).trim().toLowerCase();
  const rol = rolEntrada || 'empleado';
  const password = await preguntarOculto('Contraseña (mínimo 8 caracteres): ');
  const repetir = await preguntarOculto('Repite la contraseña: ');
  rl.close();

  if (!nombre || !email.includes('@')) throw new Error('Nombre o correo inválido');
  if (!['admin', 'empleado'].includes(rol)) throw new Error('El rol debe ser admin o empleado');
  if (password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres');
  if (password !== repetir) throw new Error('Las contraseñas no coinciden');

  const hash = await hashPassword(password);
  await pool.query(
    'INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES ($1, $2, $3, $4)',
    [nombre, email, hash, rol]
  );
  console.log(`Usuario creado: ${nombre} (${email}) con rol ${rol}`);
}

main()
  .catch((error) => {
    if (error.code === '23505') {
      console.error('Error: ya existe un usuario con ese correo');
    } else {
      console.error('Error:', error.message);
    }
    process.exitCode = 1;
  })
  .finally(() => pool.end());