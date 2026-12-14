#!/usr/bin/env node
// Libera un puerto TCP si lo tiene un server node anterior que quedó colgado.
//
// Uso:
//   node ../scripts/liberar-puerto.mjs <puerto> [--lock <ruta>]
//   node ../scripts/liberar-puerto.mjs --env-port <ruta .env> --default 3000 [--lock <ruta>]
//
// Con --env-port el puerto sale de (en orden): process.env.PORT, la clave PORT del
// archivo .env indicado, o el valor de --default. Solo se lee la línea PORT del .env.
//
// Reglas de seguridad:
//   - Solo cierra procesos node (incluye next-server). Si el puerto lo tiene otro
//     programa, no mata nada y termina con código 1.
//   - Si el padre del server es el watcher (`nest start` / `next dev`), también lo cierra
//     para que no vuelva a levantar el server.
//   - --lock borra el archivo indicado solo si el puerto quedó libre.
//
// Códigos de salida: 0 = puerto libre (o no se puede comprobar), 1 = no se pudo liberar.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';

// ---------- Argumentos y lectura del puerto ----------

function parsearArgumentos(argv) {
  const opciones = { puerto: null, envPort: null, porDefecto: null, lock: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--env-port') opciones.envPort = argv[++i];
    else if (arg === '--default') opciones.porDefecto = argv[++i];
    else if (arg === '--lock') opciones.lock = argv[++i];
    else if (!arg.startsWith('--') && opciones.puerto === null) opciones.puerto = arg;
  }
  return opciones;
}

function esPuertoValido(valor) {
  if (valor === undefined || valor === null || !/^\d+$/.test(String(valor).trim())) return false;
  const n = Number(valor);
  return n >= 1 && n <= 65535;
}

// Devuelve el valor de PORT del .env (solo esa línea) o null si no existe.
function leerPuertoDeEnv(rutaEnv) {
  let contenido;
  try {
    contenido = fs.readFileSync(path.resolve(process.cwd(), rutaEnv), 'utf8');
  } catch {
    return null;
  }
  for (const linea of contenido.split(/\r?\n/)) {
    const coincidencia = linea.match(/^\s*(?:export\s+)?PORT\s*=\s*(.*)$/);
    if (!coincidencia) continue;
    let valor = coincidencia[1].trim();
    const comillas = valor.match(/^(["'])(.*?)\1/);
    valor = comillas ? comillas[2] : valor.replace(/\s+#.*$/, '').trim();
    return valor;
  }
  return null;
}

function resolverPuerto(opciones) {
  if (opciones.envPort === null) return opciones.puerto;
  if (esPuertoValido(process.env.PORT)) return process.env.PORT.trim();
  const delEnv = leerPuertoDeEnv(opciones.envPort);
  if (delEnv !== null) return delEnv;
  return opciones.porDefecto;
}

// ---------- Búsqueda de procesos que escuchan ----------

function ejecutar(comando, args) {
  try {
    return { salida: execFileSync(comando, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }) };
  } catch (error) {
    if (error.code === 'ENOENT') return { noExiste: true };
    // lsof/ss/fuser salen con 1 cuando no hay resultados
    return { salida: error.stdout ? String(error.stdout) : '' };
  }
}

function extraerNumeros(texto, regex) {
  return [...texto.matchAll(regex)].map((m) => Number(m[1]));
}

// Devuelve la lista de PIDs, o null si no hay ninguna herramienta disponible.
function buscarPids(puerto) {
  const lsof = ejecutar('lsof', ['-t', `-iTCP:${puerto}`, '-sTCP:LISTEN', '-n', '-P']);
  if (!lsof.noExiste) return extraerNumeros(lsof.salida, /^(\d+)$/gm);

  const ss = ejecutar('ss', ['-ltnpH', 'sport', '=', `:${puerto}`]);
  if (!ss.noExiste) return extraerNumeros(ss.salida, /pid=(\d+)/g);

  const fuser = ejecutar('fuser', ['-n', 'tcp', String(puerto)]);
  if (!fuser.noExiste) return extraerNumeros(fuser.salida, /(\d+)/g);

  return null;
}

function pidsEscuchando(puerto) {
  const pids = buscarPids(puerto);
  if (pids === null) return null;
  return [...new Set(pids)].filter((pid) => pid !== process.pid);
}

// ---------- Información de procesos ----------

function psCampo(campo, pid) {
  return ejecutar('ps', ['-o', `${campo}=`, '-p', String(pid)]).salida?.trim() ?? '';
}

function nombreProceso(pid) {
  return psCampo('comm', pid) || 'desconocido';
}

function esNode(pid) {
  try {
    return path.basename(fs.readlinkSync(`/proc/${pid}/exe`)).startsWith('node');
  } catch {
    // Sin /proc (macOS) o sin permisos: se mira lo que informa ps
    const base = (texto) => path.basename(texto ?? '');
    const comando = base(psCampo('comm', pid));
    const primerArg = base(psCampo('args', pid).split(/\s+/)[0]);
    return [comando, primerArg].some((n) => n === 'node' || n.startsWith('next-server'));
  }
}

// Si el padre es el watcher (`nest start` / `nest.js start` / `next dev`) devuelve su PID.
function buscarWatcher(pid) {
  const padre = Number(psCampo('ppid', pid));
  if (!padre || padre === process.pid || padre === 1) return null;
  if (!esNode(padre)) return null;
  const args = psCampo('args', padre);
  return /\bnest(?:\.js)?\s+start\b|\bnext\s+dev\b/.test(args) ? padre : null;
}

// ---------- Cierre ----------

function estaVivo(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

function enviarSenal(pid, senal) {
  try {
    process.kill(pid, senal);
  } catch (error) {
    if (error.code !== 'ESRCH') throw error;
  }
}

async function esperarPuertoLibre(puerto, milisegundos) {
  const limite = Date.now() + milisegundos;
  while (Date.now() < limite) {
    if (pidsEscuchando(puerto).length === 0) return true;
    await esperar(150);
  }
  return pidsEscuchando(puerto).length === 0;
}

function sugerenciaDePuerto(puerto) {
  return [
    `Cerrá ese programa o cambiá el puerto: variable PORT en el .env de la raíz (backend)`,
    `o la opción -p del script dev en web/package.json (web).`,
  ].join('\n') + `\n(Puerto en conflicto: ${puerto})`;
}

function salirPorProcesoAjeno(puerto, ajenos) {
  for (const pid of ajenos) {
    console.error(
      `Puerto ${puerto} ocupado por ${nombreProceso(pid)} (PID ${pid}), que no es un proceso node: no lo cierro.`,
    );
  }
  console.error(sugerenciaDePuerto(puerto));
  process.exit(1);
}

// Arma la lista de procesos a cerrar: cada server y, si existe, su watcher.
function armarObjetivos(pids) {
  const objetivos = pids.map((pid) => ({ pid, descripcion: `${nombreProceso(pid)} (PID ${pid})` }));
  for (const pid of pids) {
    const watcher = buscarWatcher(pid);
    if (watcher && !objetivos.some((o) => o.pid === watcher)) {
      objetivos.push({ pid: watcher, descripcion: `watcher node (PID ${watcher}) del server anterior` });
    }
  }
  return objetivos;
}

async function cerrarObjetivos(puerto, objetivos) {
  const forzados = new Set();
  for (const { pid } of objetivos) enviarSenal(pid, 'SIGTERM');

  if (!(await esperarPuertoLibre(puerto, 3000))) {
    for (const { pid } of objetivos) {
      if (!estaVivo(pid)) continue;
      enviarSenal(pid, 'SIGKILL');
      forzados.add(pid);
    }
    await esperarPuertoLibre(puerto, 1000);
  }

  for (const { pid, descripcion } of objetivos) {
    const nota = forzados.has(pid) ? ' (hizo falta SIGKILL)' : '';
    console.log(`Puerto ${puerto} ocupado por ${descripcion}: cerrado${nota}`);
  }
}

function borrarLockHuerfano(ruta) {
  const absoluta = path.resolve(process.cwd(), ruta);
  if (!fs.existsSync(absoluta)) return;
  fs.rmSync(absoluta, { force: true });
  console.log(`Lock huérfano borrado: ${ruta}`);
}

// ---------- Programa principal ----------

async function main() {
  const opciones = parsearArgumentos(process.argv.slice(2));
  const puerto = resolverPuerto(opciones);

  if (!esPuertoValido(puerto)) {
    console.error(`Puerto inválido: "${puerto ?? ''}". Debe ser un número entre 1 y 65535.`);
    process.exit(1);
  }

  if (process.platform !== 'linux' && process.platform !== 'darwin') {
    console.log(`liberar-puerto: plataforma ${process.platform} no soportada, no se comprueba el puerto ${puerto}.`);
    return;
  }

  const pids = pidsEscuchando(puerto);
  if (pids === null) {
    console.log(`liberar-puerto: no hay lsof, ss ni fuser; no se puede comprobar el puerto ${puerto}.`);
    return;
  }

  if (pids.length > 0) {
    const ajenos = pids.filter((pid) => !esNode(pid));
    if (ajenos.length > 0) salirPorProcesoAjeno(puerto, ajenos);

    await cerrarObjetivos(puerto, armarObjetivos(pids));

    if (pidsEscuchando(puerto).length > 0) {
      console.error(`No se pudo liberar el puerto ${puerto}: sigue ocupado.`);
      console.error(sugerenciaDePuerto(puerto));
      process.exit(1);
    }
  }

  if (opciones.lock) borrarLockHuerfano(opciones.lock);
}

await main();
