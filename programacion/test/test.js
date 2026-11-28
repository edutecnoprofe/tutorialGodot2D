/* Test de práctica: diccionarios, arrays y lo usado en los tutoriales (Godot 4.6, GDScript).
 * Genera preguntas al azar a partir de una semilla. Cada pregunta tiene una sola respuesta válida.
 * Funciona en el navegador (window.TestDicc) y en Node (module.exports) para validar con Godot.
 */
(function () {
  "use strict";

  // ---------- azar con semilla ----------
  function rngDe(seed) {
    let a = seed >>> 0;
    const r = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
    r.pick = (arr) => { if (!arr.length) throw new Error("pick vacío"); return arr[Math.floor(r() * arr.length)]; };
    r.shuffle = (arr) => {
      const b = arr.slice();
      for (let i = b.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [b[i], b[j]] = [b[j], b[i]];
      }
      return b;
    };
    r.sample = (arr, n) => r.shuffle(arr).slice(0, n);
    return r;
  }

  // ---------- formato como el print() de Godot 4 ----------
  function fmtIn(v) {
    if (typeof v === "string") return '"' + v + '"';
    return fmt(v);
  }
  function fmt(v) {
    if (v === undefined) return undefined;
    if (v === null) return "<null>";
    if (typeof v === "boolean") return v ? "true" : "false";
    if (typeof v === "number") return String(v);
    if (typeof v === "string") return v;
    if (Array.isArray(v)) return "[" + v.map(fmtIn).join(", ") + "]";
    if (v instanceof Dic) {
      if (!v.k.length) return "{  }";
      return "{ " + v.k.map((k, i) => fmtIn(k) + ": " + fmtIn(v.v[i])).join(", ") + " }";
    }
    return String(v);
  }
  // literal de GDScript para escribir en el código
  function lit(v) {
    if (typeof v === "string") return '"' + v + '"';
    if (Array.isArray(v)) return "[" + v.map(lit).join(", ") + "]";
    if (v instanceof Dic) return "{" + v.k.map((k, i) => lit(k) + ": " + lit(v.v[i])).join(", ") + "}";
    return String(v);
  }

  // Diccionario ordenado (como el de Godot: guarda el orden de inserción)
  function Dic(pares) {
    this.k = [];
    this.v = [];
    (pares || []).forEach(([k, v]) => this.set(k, v));
  }
  Dic.prototype.has = function (k) { return this.k.indexOf(k) >= 0; };
  Dic.prototype.get = function (k) { return this.v[this.k.indexOf(k)]; };
  Dic.prototype.set = function (k, v) {
    const i = this.k.indexOf(k);
    if (i >= 0) this.v[i] = v; else { this.k.push(k); this.v.push(v); }
  };
  Dic.prototype.erase = function (k) {
    const i = this.k.indexOf(k);
    if (i >= 0) { this.k.splice(i, 1); this.v.splice(i, 1); return true; }
    return false;
  };
  Dic.prototype.clone = function () { const d = new Dic(); d.k = this.k.slice(); d.v = this.v.map(clonar); return d; };
  function clonar(x) {
    if (x instanceof Dic) return x.clone();
    if (Array.isArray(x)) return x.map(clonar);
    return x;
  }

  const ERROR = "Da error";

  // ---------- temas ----------
  const NOMBRES = ["Ana", "Luis", "Marta", "Pablo", "Sara", "Hugo", "Lucía", "Iker", "Noa", "Leo", "Julia", "Mario"];
  const TEMAS = [
    { var: "notas", tipo: "Dictionary[String, int]", claves: NOMBRES, lo: 2, hi: 10, que: "notas de alumnos" },
    { var: "edades", tipo: "Dictionary[String, int]", claves: NOMBRES, lo: 14, hi: 18, que: "edades" },
    { var: "precios", tipo: "Dictionary[String, int]", claves: ["manzana", "pera", "kiwi", "plátano", "uva", "melón", "fresa"], lo: 1, hi: 6, que: "precios en euros" },
    { var: "inventario", tipo: "Dictionary[String, int]", claves: ["poción", "espada", "llave", "escudo", "flecha", "gema", "mapa"], lo: 1, hi: 9, que: "objetos y unidades" },
    { var: "puntos", tipo: "Dictionary[String, int]", claves: ["rojo", "azul", "verde", "amarillo", "morado"], lo: 0, hi: 20, que: "puntos por equipo" },
  ];

  // ---------- utilidades de opciones ----------
  // Construye opciones: la correcta + distractores distintos (hasta n en total), en orden aleatorio.
  function opciones(r, correcta, candidatos, n) {
    const vistos = new Set([correcta]);
    const malas = [];
    for (const c of candidatos) {
      if (c === undefined || c === null) continue;
      const s = String(c);
      if (!vistos.has(s)) { vistos.add(s); malas.push(s); }
    }
    const elegidas = r.shuffle(malas).slice(0, n - 1);
    if (elegidas.length < n - 1) throw new Error("pocas opciones para " + correcta);
    const todas = r.shuffle([correcta].concat(elegidas));
    return { opciones: todas, correcta: todas.indexOf(correcta) };
  }
  function vecinos(x, lo) {
    const out = [x + 1, x - 1, x + 2, x - 2, x + 3];
    return out.filter((v) => lo === undefined || v >= lo);
  }

  // ======================================================================
  // 1. Consulta sobre un diccionario después de varias operaciones
  // ======================================================================
  function genDiccionario(r, nivel) {
    const t = r.pick(TEMAS);
    const n0 = nivel >= 2 ? 4 : 3;
    const claves = r.sample(t.claves, n0 + 3);
    const ini = claves.slice(0, n0).map((k) => [k, r.int(t.lo, t.hi)]);
    const libres = claves.slice(n0);
    const d = new Dic(ini);
    const ops = []; // {linea, aplica(dic), tipo, k}
    const nops = nivel; // 1, 2 o 3 operaciones
    let reAnadida = null;
    for (let i = 0; i < nops; i++) {
      const tipos = ["add", "cambia", "suma", "borra"];
      if (nivel >= 3 && i === nops - 1 && ops.some((o) => o.tipo === "borra")) tipos.push("readd", "readd");
      let tipo = r.pick(tipos);
      const existentes = d.k.slice();
      if (tipo === "borra" && existentes.length <= 2) tipo = "add";
      if (tipo === "add" && !libres.length) tipo = "cambia";
      let op;
      if (tipo === "add") {
        const k = libres.shift(), v = r.int(t.lo, t.hi);
        op = { tipo, k, v, linea: `${t.var}[${lit(k)}] = ${v}`, aplica: (x) => x.set(k, v) };
      } else if (tipo === "cambia") {
        const k = r.pick(existentes);
        let v = r.int(t.lo, t.hi);
        if (v === d.get(k)) v = v === t.hi ? v - 1 : v + 1;
        op = { tipo, k, v, linea: `${t.var}[${lit(k)}] = ${v}`, aplica: (x) => x.set(k, v) };
      } else if (tipo === "suma") {
        const k = r.pick(existentes), n = r.int(1, 3);
        op = { tipo, k, n, linea: `${t.var}[${lit(k)}] += ${n}`, aplica: (x) => { if (!x.has(k)) throw ERROR; x.set(k, x.get(k) + n); } };
      } else if (tipo === "borra") {
        const k = r.pick(existentes);
        op = { tipo, k, linea: `${t.var}.erase(${lit(k)})`, aplica: (x) => x.erase(k) };
      } else { // readd: vuelve a añadir una clave borrada (se va al final)
        const b = ops.find((o) => o.tipo === "borra");
        const k = b.k, v = r.int(t.lo, t.hi);
        reAnadida = k;
        op = { tipo, k, v, linea: `${t.var}[${lit(k)}] = ${v}`, aplica: (x) => x.set(k, v) };
      }
      op.aplica(d);
      ops.push(op);
    }

    // consulta
    const borradas = ops.filter((o) => o.tipo === "borra" && !d.has(o.k)).map((o) => o.k);
    const tiposQ = ["leer", "size", "has"];
    if (nivel >= 2) tiposQ.push("keys", "values", "get");
    if (nivel >= 3) tiposQ.push("keys", "error");
    if (reAnadida) tiposQ.push("keys", "keys");
    let q = r.pick(tiposQ);
    if (q === "error" && !borradas.length) q = "get";
    const tocadas = ops.map((o) => o.k).filter((k) => d.has(k));
    let consulta, calc;
    if (q === "leer") {
      const k = tocadas.length && r() < 0.7 ? r.pick(tocadas) : r.pick(d.k);
      consulta = `${t.var}[${lit(k)}]`; calc = (x) => (x.has(k) ? x.get(k) : ERROR);
    } else if (q === "size") {
      consulta = `${t.var}.size()`; calc = (x) => x.k.length;
    } else if (q === "has") {
      const cand = borradas.concat(tocadas, [r.pick(libres.concat(t.claves))]);
      const k = r.pick(cand);
      consulta = `${t.var}.has(${lit(k)})`; calc = (x) => x.has(k);
    } else if (q === "keys") {
      consulta = `${t.var}.keys()`; calc = (x) => x.k.slice();
    } else if (q === "values") {
      consulta = `${t.var}.values()`; calc = (x) => x.v.slice();
    } else if (q === "get") {
      const k = r() < 0.5 && borradas.length ? r.pick(borradas) : r() < 0.5 ? r.pick(d.k) : r.pick(libres.length ? libres : t.claves.filter((c) => !d.has(c)));
      consulta = `${t.var}.get(${lit(k)}, 0)`; calc = (x) => (x.has(k) ? x.get(k) : 0);
    } else { // error: leer una clave borrada con corchetes
      const k = r.pick(borradas);
      consulta = `${t.var}[${lit(k)}]`; calc = (x) => (x.has(k) ? x.get(k) : ERROR);
    }

    const correcta = fmt(calc(d));
    // distractores: el resultado si se comete un error típico al seguir el código
    const cands = [];
    const simula = (cambio) => {
      try {
        const x = new Dic(ini);
        ops.forEach((o, i) => cambio(o, i, x));
        return fmt(calc(x));
      } catch (e) { return ERROR; }
    };
    cands.push(simula((o, i, x) => { if (i !== ops.length - 1) o.aplica(x); }));          // olvida la última
    cands.push(simula((o, i, x) => { if (i !== 0) o.aplica(x); }));                         // olvida la primera
    cands.push(simula((o, i, x) => { if (o.tipo !== "borra") o.aplica(x); }));              // erase no hace nada
    cands.push(simula((o, i, x) => {                                                         // reañadir vuelve a su sitio
      if (o.tipo === "readd") { const pos = ini.findIndex((p) => p[0] === o.k); x.k.splice(Math.min(pos, x.k.length), 0, o.k); x.v.splice(Math.min(pos, x.v.length), 0, o.v); }
      else o.aplica(x);
    }));
    cands.push(simula((o, i, x) => { if (o.tipo === "suma") x.set(o.k, o.n); else o.aplica(x); })); // += como =
    const res = calc(d);
    if (typeof res === "number") vecinos(res, 0).forEach((v) => cands.push(String(v)));
    if (typeof res === "boolean") cands.push(fmt(!res), ERROR, "null");
    if (Array.isArray(res)) {
      cands.push(fmt(res.slice().reverse()), fmt(res.slice(1)), fmt(res.slice().sort()), fmt(ini.map((p) => (q === "values" ? p[1] : p[0]))));
      if (q === "keys") cands.push(fmt(res.concat(borradas)), fmt(d.v.slice()));
      else cands.push(fmt(d.k.slice()));
    }
    if (correcta !== ERROR) cands.push(ERROR); else cands.push("0", "null", String(ini.find((p) => p[0] === borradas[0])[1]));
    if (q === "leer" || q === "get") d.v.forEach((v) => cands.push(String(v)));
    const o = opciones(r, correcta, cands, 4);

    const codigo = [`var ${t.var}: ${t.tipo} = ${lit(new Dic(ini))}`]
      .concat(ops.map((o) => o.linea))
      .concat([`print(${consulta})`]).join("\n");
    return {
      tipo: "consulta", tema: "Diccionarios",
      enunciado: "¿Qué muestra el <code>print</code>?",
      codigo, opciones: o.opciones, correcta: o.correcta,
      explicacion: explicaDic(t.var, ops, d, consulta, correcta),
      gd: { lineas: codigo.split("\n"), salida: correcta },
    };
  }
  function explicaDic(nom, ops, d, consulta, correcta) {
    const pasos = ops.map((o) => {
      if (o.tipo === "add") return `<code>${o.k}</code> no existía: se añade al final`;
      if (o.tipo === "cambia") return `<code>${o.k}</code> ya existía: cambia su valor a ${o.v} (no se repite la clave)`;
      if (o.tipo === "suma") return `<code>${o.k}</code> suma ${o.n}`;
      if (o.tipo === "borra") return `<code>erase</code> quita la pareja de <code>${o.k}</code>`;
      return `<code>${o.k}</code> se vuelve a añadir y va al <b>final</b>, no a su sitio anterior`;
    });
    let fin = `Queda <code>${fmt(d)}</code>, así que <code>${consulta}</code> → <code>${correcta}</code>.`;
    if (correcta === ERROR) fin = `Queda <code>${fmt(d)}</code>: la clave ya no existe y leerla con corchetes da error (con <code>get</code> o <code>has</code> no fallaría).`;
    return pasos.join("; ") + ". " + fin;
  }

  // ======================================================================
  // 2. Consulta sobre un array después de varias operaciones
  // ======================================================================
  function genArray(r, nivel) {
    const deTexto = r() < 0.4;
    const pool = deTexto ? r.sample(["Ana", "Luis", "Marta", "Pablo", "Sara", "Hugo", "Noa", "Leo"], 7) : r.sample([3, 5, 7, 8, 10, 12, 15, 20, 25, 4, 9], 7);
    const nom = deTexto ? r.pick(["nombres", "lista", "cola"]) : r.pick(["numeros", "datos", "puntos"]);
    const tipo = deTexto ? "Array[String]" : "Array[int]";
    const n0 = nivel >= 2 ? 4 : 3;
    const ini = pool.slice(0, n0);
    const libres = pool.slice(n0);
    const a = ini.slice();
    const ops = [];
    for (let i = 0; i < nivel; i++) {
      const tipos = ["append", "insert", "remove_at", "asigna"];
      if (nivel >= 2) tipos.push("erase", "pop_back");
      let tp = r.pick(tipos);
      if ((tp === "remove_at" || tp === "erase" || tp === "pop_back") && a.length <= 2) tp = "append";
      if ((tp === "append" || tp === "insert" || tp === "asigna") && !libres.length) tp = "remove_at";
      let op;
      if (tp === "append") { const x = libres.shift(); op = { tp, linea: `${nom}.append(${lit(x)})`, aplica: (b) => b.push(x), mal: (b) => b.unshift(x) }; }
      else if (tp === "insert") { const x = libres.shift(), p = r.int(0, a.length - 1); op = { tp, linea: `${nom}.insert(${p}, ${lit(x)})`, aplica: (b) => b.splice(p, 0, x), mal: (b) => b.splice(p + 1, 0, x) }; }
      else if (tp === "remove_at") { const p = r.int(0, a.length - 1); op = { tp, linea: `${nom}.remove_at(${p})`, aplica: (b) => b.splice(p, 1), mal: (b) => { if (p >= 1) b.splice(p - 1, 1); } }; }
      else if (tp === "asigna") { const x = libres.shift(), p = r.int(0, a.length - 1); op = { tp, linea: `${nom}[${p}] = ${lit(x)}`, aplica: (b) => { b[p] = x; }, mal: (b) => { if (p >= 1) b[p - 1] = x; } }; }
      else if (tp === "erase") { const x = r.pick(a); op = { tp, linea: `${nom}.erase(${lit(x)})`, aplica: (b) => { const j = b.indexOf(x); if (j >= 0) b.splice(j, 1); }, mal: () => {} }; }
      else { op = { tp, linea: `${nom}.pop_back()`, aplica: (b) => b.pop(), mal: (b) => b.shift() }; }
      op.aplica(a);
      ops.push(op);
    }
    const qs = ["idx", "size", "print"];
    if (nivel >= 2) qs.push("find", "has", "idx");
    if (nivel >= 3) qs.push("ultimo", "print");
    const q = r.pick(qs);
    let consulta, calc;
    if (q === "idx") { const p = r.int(0, a.length - 1); consulta = `${nom}[${p}]`; calc = (b) => (p < b.length ? b[p] : ERROR); }
    else if (q === "size") { consulta = `${nom}.size()`; calc = (b) => b.length; }
    else if (q === "print") { consulta = nom; calc = (b) => b.slice(); }
    else if (q === "find") { const x = r() < 0.75 ? r.pick(a) : r.pick(pool.filter((v) => a.indexOf(v) < 0).concat(a)); consulta = `${nom}.find(${lit(x)})`; calc = (b) => b.indexOf(x); }
    else if (q === "has") { const x = r.pick(pool); consulta = `${nom}.has(${lit(x)})`; calc = (b) => b.indexOf(x) >= 0; }
    else { consulta = `${nom}[-1]`; calc = (b) => b[b.length - 1]; }
    const res = calc(a);
    const correcta = fmt(res);
    const cands = [];
    const simula = (f) => { try { const b = ini.slice(); ops.forEach((o, i) => f(o, i, b)); return fmt(calc(b)); } catch (e) { return ERROR; } };
    cands.push(simula((o, i, b) => (i === ops.length - 1 ? null : o.aplica(b))));
    cands.push(simula((o, i, b) => (i === 0 ? null : o.aplica(b))));
    ops.forEach((_, j) => cands.push(simula((o, i, b) => (i === j ? o.mal(b) : o.aplica(b)))));
    if (q === "idx") { const p = Number(consulta.match(/\[(\d+)\]/)[1]); cands.push(fmt(a[p + 1]), fmt(a[p - 1]), ERROR); a.forEach((v) => cands.push(fmt(v))); }
    if (q === "ultimo") { cands.push(fmt(a[0]), fmt(a[a.length - 2]), ERROR); }
    if (typeof res === "number") vecinos(res, -1).forEach((v) => cands.push(String(v)));
    if (typeof res === "boolean") cands.push(fmt(!res), ERROR, "-1");
    if (Array.isArray(res)) cands.push(fmt(res.slice().reverse()), fmt(ini), fmt(res.slice(0, -1)), fmt(res.slice().sort((x, y) => (x > y ? 1 : -1))));
    if (q === "find") cands.push("-1", "true", ERROR);
    const o = opciones(r, correcta, cands, 4);
    const codigo = [`var ${nom}: ${tipo} = ${lit(ini)}`].concat(ops.map((o) => o.linea), [`print(${consulta})`]).join("\n");
    const expl = {
      append: "<code>append</code> añade al final", insert: "<code>insert(i, x)</code> mete x en la posición i y desplaza el resto",
      remove_at: "<code>remove_at(i)</code> quita el de la posición i (se empieza a contar en 0)", asigna: "<code>[i] = x</code> sustituye la posición i",
      erase: "<code>erase(x)</code> quita el <b>valor</b> x (la primera vez que aparece)", pop_back: "<code>pop_back()</code> quita el último",
    };
    const usadas = [...new Set(ops.map((o) => o.tp))].map((tp) => expl[tp]).join("; ");
    const extra = q === "find" ? " <code>find</code> devuelve la posición, o -1 si no está." : q === "ultimo" ? " El índice -1 es el último elemento." : "";
    return {
      tipo: "consulta", tema: "Arrays", enunciado: "¿Qué muestra el <code>print</code>?", codigo,
      opciones: o.opciones, correcta: o.correcta,
      explicacion: `${usadas}. El array queda <code>${fmt(a)}</code>, así que <code>${consulta}</code> → <code>${correcta}</code>.${extra}`,
      gd: { lineas: codigo.split("\n"), salida: correcta },
    };
  }

  // ======================================================================
  // 3. Recorrer un diccionario con for
  // ======================================================================
  function genBucle(r, nivel) {
    const t = r.pick(TEMAS.filter((x) => x.var !== "puntos"));
    const claves = r.sample(t.claves, nivel >= 3 ? 5 : 4);
    const d = new Dic(claves.map((k) => [k, r.int(t.lo, t.hi)]));
    const lim = r.pick(d.v.slice(1, -1).concat([Math.round((t.lo + t.hi) / 2)]));
    const cmp = r.pick([">", ">=", "<"]);
    const pasa = (v) => (cmp === ">" ? v > lim : cmp === ">=" ? v >= lim : v < lim);
    const variante = r.pick(nivel >= 3 ? ["cuenta", "suma", "lista", "mayor"] : ["cuenta", "suma", "lista"]);
    const it = t.var === "notas" || t.var === "edades" ? "nombre" : r.pick(["clave", "k"]);
    let lineas, res, cands = [];
    const ok = d.k.filter((k) => pasa(d.get(k)));
    const otroCmp = (v) => (cmp === ">" ? v >= lim : cmp === ">=" ? v > lim : v <= lim);
    const ok2 = d.k.filter((k) => otroCmp(d.get(k)));
    if (variante === "cuenta") {
      lineas = ["var total := 0", `for ${it} in ${t.var}:`, `\tif ${t.var}[${it}] ${cmp} ${lim}:`, "\t\ttotal += 1", "print(total)"];
      res = ok.length;
      cands.push(ok2.length, d.k.length - ok.length, ok.reduce((s, k) => s + d.get(k), 0), d.k.length);
      vecinos(res, 0).forEach((v) => cands.push(v));
    } else if (variante === "suma") {
      lineas = ["var total := 0", `for ${it} in ${t.var}:`, `\tif ${t.var}[${it}] ${cmp} ${lim}:`, `\t\ttotal += ${t.var}[${it}]`, "print(total)"];
      res = ok.reduce((s, k) => s + d.get(k), 0);
      cands.push(ok2.reduce((s, k) => s + d.get(k), 0), ok.length, d.v.reduce((s, v) => s + v, 0), res + lim);
      vecinos(res, 0).forEach((v) => cands.push(v));
    } else if (variante === "lista") {
      lineas = ["var elegidos: Array[String] = []", `for ${it} in ${t.var}:`, `\tif ${t.var}[${it}] ${cmp} ${lim}:`, `\t\telegidos.append(${it})`, "print(elegidos)"];
      res = ok.slice();
      cands.push(ok2, d.k.filter((k) => !pasa(d.get(k))), ok.map((k) => d.get(k)), ok.slice().reverse(), d.k);
    } else {
      lineas = ["var mejor := \"\"", "var maximo := -1", `for ${it} in ${t.var}:`, `\tif ${t.var}[${it}] > maximo:`, `\t\tmaximo = ${t.var}[${it}]`, `\t\tmejor = ${it}`, "print(mejor)"];
      let m = -1, mk = "";
      d.k.forEach((k) => { if (d.get(k) > m) { m = d.get(k); mk = k; } });
      res = mk;
      // con >= se queda con el último empate; el valor en vez de la clave; la primera clave
      let m2 = -1, mk2 = ""; d.k.forEach((k) => { if (d.get(k) >= m2) { m2 = d.get(k); mk2 = k; } });
      let mn = 99, mnk = ""; d.k.forEach((k) => { if (d.get(k) < mn) { mn = d.get(k); mnk = k; } });
      cands.push(mk2, String(m), d.k[0], d.k[d.k.length - 1], mnk);
    }
    const correcta = fmt(res);
    const o = opciones(r, correcta, cands.map((c) => (Array.isArray(c) ? fmt(c) : String(c))), 4);
    const codigo = [`var ${t.var}: ${t.tipo} = ${lit(d)}`].concat(lineas).join("\n");
    const que = { cuenta: "cuenta cuántas cumplen la condición", suma: "suma los valores que cumplen la condición", lista: "guarda en un array las claves que cumplen la condición", mayor: "se queda con la clave del valor más alto (con <code>&gt;</code>, si hay empate gana la primera)" }[variante];
    return {
      tipo: "consulta", tema: "Recorrer con for", enunciado: "¿Qué muestra el <code>print</code>?", codigo,
      opciones: o.opciones, correcta: o.correcta,
      explicacion: `El <code>for</code> recorre las <b>claves</b> y <code>${t.var}[${it}]</code> es su valor. El código ${que}` +
        (variante !== "mayor" ? ` (<code>${cmp} ${lim}</code>: ${ok.length ? ok.map((k) => k + " " + d.get(k)).join(", ") : "ninguna"})` : "") + `. Resultado: <code>${correcta}</code>.`,
      gd: { lineas: codigo.split("\n"), salida: correcta },
    };
  }

  // ======================================================================
  // 4. Array de diccionarios
  // ======================================================================
  function genArrayDic(r, nivel) {
    const noms = r.sample(NOMBRES, 6);
    const n0 = 3;
    const filas = noms.slice(0, n0).map((n) => new Dic([["nombre", n], ["nota", r.int(3, 9)]]));
    const nom = "alumnos";
    const a = filas.map(clonar);
    const ops = [];
    const nops = nivel >= 4 ? 3 : nivel >= 3 ? 2 : 1;
    let libres = noms.slice(n0);
    for (let i = 0; i < nops; i++) {
      let tp = r.pick(["suma", "cambia", "append", "remove_at"]);
      if (tp === "remove_at" && a.length <= 2) tp = "append";
      let op;
      if (tp === "suma") { const p = r.int(0, a.length - 1), n = r.int(1, 2); op = { tp, linea: `${nom}[${p}]["nota"] += ${n}`, aplica: (b) => b[p].set("nota", b[p].get("nota") + n), mal: (b) => { if (b[p + 1]) b[p + 1].set("nota", b[p + 1].get("nota") + n); } }; }
      else if (tp === "cambia") { const p = r.int(0, a.length - 1), x = libres.shift(); op = { tp, linea: `${nom}[${p}]["nombre"] = ${lit(x)}`, aplica: (b) => b[p].set("nombre", x), mal: (b) => { if (b[p + 1]) b[p + 1].set("nombre", x); } }; }
      else if (tp === "append") { const x = libres.shift(), v = r.int(3, 9); op = { tp, linea: `${nom}.append({"nombre": ${lit(x)}, "nota": ${v}})`, aplica: (b) => b.push(new Dic([["nombre", x], ["nota", v]])), mal: (b) => b.unshift(new Dic([["nombre", x], ["nota", v]])) }; }
      else { const p = r.int(0, a.length - 1); op = { tp, linea: `${nom}.remove_at(${p})`, aplica: (b) => b.splice(p, 1), mal: (b) => { if (p >= 1) b.splice(p - 1, 1); } }; }
      op.aplica(a);
      ops.push(op);
    }
    const qs = ["nombre", "nota", "size"];
    if (nivel >= 3) qs.push("cuenta", "nombre", "nota");
    const q = r.pick(qs);
    let consulta, calc, extra = [];
    if (q === "nombre" || q === "nota") {
      const p = r.int(0, a.length - 1);
      consulta = `${nom}[${p}][${lit(q)}]`; calc = (b) => (b[p] ? b[p].get(q) : ERROR);
      extra = a.map((f) => fmt(f.get(q))).concat([fmt(a[p])]);
    } else if (q === "size") {
      consulta = `${nom}.size()`; calc = (b) => b.length;
    } else {
      const lim = 5;
      consulta = "aprobados";
      calc = (b) => b.filter((f) => f.get("nota") >= lim).length;
    }
    const res = calc(a);
    const correcta = fmt(res);
    const cands = extra.slice();
    const simula = (f) => { try { const b = filas.map(clonar); ops.forEach((o, i) => f(o, i, b)); return fmt(calc(b)); } catch (e) { return ERROR; } };
    cands.push(simula((o, i, b) => (i === ops.length - 1 ? null : o.aplica(b))));
    ops.forEach((_, j) => cands.push(simula((o, i, b) => (i === j ? o.mal(b) : o.aplica(b)))));
    if (typeof res === "number") vecinos(res, 0).forEach((v) => cands.push(String(v)));
    cands.push(ERROR);
    const o = opciones(r, correcta, cands, 4);
    let lineas = [`var ${nom}: Array[Dictionary] = [`].concat(filas.map((f, i) => `\t${lit(f)}${i < filas.length - 1 ? "," : ""}`), ["]"]).concat(ops.map((o) => o.linea));
    if (q === "cuenta") lineas = lineas.concat(["var aprobados := 0", `for alumno in ${nom}:`, '\tif alumno["nota"] >= 5:', "\t\taprobados += 1", "print(aprobados)"]);
    else lineas.push(`print(${consulta})`);
    const codigo = lineas.join("\n");
    return {
      tipo: "consulta", tema: "Array de diccionarios", enunciado: "¿Qué muestra el <code>print</code>?", codigo,
      opciones: o.opciones, correcta: o.correcta,
      explicacion: `Cada elemento del array es un diccionario: primero el <b>índice</b> (desde 0) y luego la <b>clave</b>, <code>${nom}[i]["nota"]</code>. Tras las operaciones queda <code>${fmt(a)}</code>, así que el resultado es <code>${correcta}</code>.`,
      gd: { lineas: codigo.split("\n"), salida: correcta },
    };
  }

  // ======================================================================
  // 5. Diccionario de diccionarios (como la base de datos del tutorial 4)
  // ======================================================================
  function genDicDic(r, nivel) {
    const noms = r.sample(NOMBRES, 5);
    const cursos = r.sample(["1A", "1B", "2A", "2B"], 2);
    const codigos = ["A01", "A02", "A03", "A04", "A05"];
    const ini = noms.slice(0, 3).map((n, i) => [codigos[i], new Dic([["nombre", n], ["curso", r.pick(cursos)], ["nota", r.int(3, 9)]])]);
    const db = new Dic(ini.map(([k, v]) => [k, v.clone()]));
    const ops = [];
    const tipos = r.shuffle(["nota", "alta", "baja", "curso"]).slice(0, nivel >= 4 ? 3 : 2);
    tipos.forEach((tp) => {
      let op;
      if (tp === "nota") { const k = r.pick(db.k), v = r.int(2, 10); op = { tp, linea: `db[${lit(k)}]["nota"] = ${v}`, aplica: (x) => x.get(k).set("nota", v) }; }
      else if (tp === "curso") { const k = r.pick(db.k), c = cursos.find((c) => c !== db.get(k).get("curso")); op = { tp, linea: `db[${lit(k)}]["curso"] = ${lit(c)}`, aplica: (x) => x.get(k).set("curso", c) }; }
      else if (tp === "alta") { const k = codigos[3], f = new Dic([["nombre", noms[3]], ["curso", r.pick(cursos)], ["nota", r.int(3, 9)]]); op = { tp, linea: `db[${lit(k)}] = ${lit(f)}`, aplica: (x) => x.set(k, f.clone()) }; }
      else { const k = r.pick(db.k.filter((c) => c !== "A04")); op = { tp, linea: `db.erase(${lit(k)})`, aplica: (x) => x.erase(k) }; }
      op.aplica(db);
      ops.push(op);
    });
    const q = r.pick(["campo", "campo", "size", "cuenta"]);
    let lineas = [], res, cands = [];
    if (q === "campo") {
      const k = r.pick(db.k), campo = r.pick(["nombre", "curso", "nota"]);
      lineas = [`print(db[${lit(k)}][${lit(campo)}])`];
      res = db.get(k).get(campo);
      db.k.forEach((c) => cands.push(fmt(db.get(c).get(campo))));
      ini.forEach(([c, f]) => cands.push(fmt(f.get(campo))));
      cands.push(fmt(db.get(k)), ERROR, k);
    } else if (q === "size") {
      lineas = ["print(db.size())"]; res = db.k.length;
      cands.push(3, res + 1, res - 1, res * 3, ERROR);
    } else {
      lineas = ["var cuenta: Dictionary[String, int] = {}", "for c in db:", '\tvar cur: String = db[c]["curso"]', "\tcuenta[cur] = cuenta.get(cur, 0) + 1", "print(cuenta)"];
      const cu = new Dic(); db.k.forEach((c) => { const cur = db.get(c).get("curso"); cu.set(cur, (cu.has(cur) ? cu.get(cur) : 0) + 1); });
      res = cu;
      const cu0 = new Dic(); ini.forEach(([, f]) => { const cur = f.get("curso"); cu0.set(cur, (cu0.has(cur) ? cu0.get(cur) : 0) + 1); });
      const cu1 = new Dic(); cu.k.forEach((c) => cu1.set(c, 1));
      const cu2 = new Dic(); cu.k.slice().reverse().forEach((c) => cu2.set(c, cu.get(c) + 1));
      cands.push(fmt(cu0), fmt(cu1), fmt(cu2), ERROR);
    }
    const correcta = fmt(res);
    const o = opciones(r, correcta, cands.map(String), 4);
    const codigo = ["var db: Dictionary[String, Dictionary] = {"].concat(ini.map(([k, f], i) => `\t${lit(k)}: ${lit(f)}${i < ini.length - 1 ? "," : ""}`), ["}"], ops.map((o) => o.linea), lineas).join("\n");
    return {
      tipo: "consulta", tema: "Diccionario de diccionarios", enunciado: "¿Qué muestra el <code>print</code>?", codigo,
      opciones: o.opciones, correcta: o.correcta,
      explicacion: `Cada código lleva a una <b>ficha</b> (otro diccionario): <code>db["A02"]["nota"]</code> es la nota de la ficha A02. Una asignación con un código nuevo da de <b>alta</b>, con uno existente lo <b>sustituye</b>, y <code>erase</code> da de <b>baja</b>. ` +
        (q === "cuenta" ? "El contador usa <code>get(cur, 0) + 1</code>: si el curso aún no está, empieza en 0. " : "") + `Resultado: <code>${correcta}</code>.`,
      gd: { lineas: codigo.split("\n"), salida: correcta },
    };
  }

  // ======================================================================
  // 6. Completa la línea que falta (3 opciones, una válida)
  // ======================================================================
  const HUECO = "▢▢▢▢▢▢";
  const COMPLETAR = [
    (r) => {
      const cosas = r.sample(["rojo", "azul", "verde", "lila"], 3);
      const lista = [cosas[0], cosas[1], cosas[0], cosas[2], cosas[0], cosas[1]].slice(0, r.int(4, 6));
      const v = r.pick(["votos", "veces", "cuenta"]);
      const res = new Dic(); lista.forEach((c) => res.set(c, (res.has(c) ? res.get(c) : 0) + 1));
      return {
        objetivo: `Queremos contar cuántas veces aparece cada color. Debe mostrar <code>${fmt(res)}</code>.`,
        lineas: [`var ${v}: Dictionary[String, int] = {}`, `for color in ${lit(lista)}:`, `\t${HUECO}`, `print(${v})`],
        buena: `${v}[color] = ${v}.get(color, 0) + 1`,
        malas: [`${v}[color] += 1`, `${v}.append(color)`],
        salida: fmt(res),
        expl: `La primera vez el color no existe: <code>${v}[color] += 1</code> daría error. <code>get(color, 0)</code> devuelve 0 si no está. Los diccionarios no tienen <code>append</code>.`,
      };
    },
    (r) => {
      const obj = r.pick(["poción", "flecha", "llave"]), n = 1;
      const otro = r.pick(["espada", "mapa", "gema"]), m = r.int(2, 5);
      return {
        objetivo: `Al gastar la última unidad, el objeto debe <b>desaparecer</b> del inventario. Debe mostrar <code>{ "${otro}": ${m} }</code>.`,
        lineas: [`var inventario: Dictionary[String, int] = {${lit(obj)}: ${n}, ${lit(otro)}: ${m}}`, `inventario[${lit(obj)}] -= 1`, `if inventario[${lit(obj)}] == 0:`, `\t${HUECO}`, "print(inventario)"],
        buena: `inventario.erase(${lit(obj)})`,
        malas: [`inventario[${lit(obj)}] = 0`, `inventario.remove_at(${lit(obj)})`],
        salida: `{ "${otro}": ${m} }`,
        expl: "<code>erase(clave)</code> quita la pareja. Poner 0 deja la clave con valor 0, y <code>remove_at</code> es de los arrays (usa una posición).",
      };
    },
    (r) => {
      const t = r.pick(TEMAS);
      const ks = r.sample(t.claves, 2), vs = [r.int(t.lo, t.hi), r.int(t.lo, t.hi)];
      const busca = r.pick(t.claves.filter((k) => ks.indexOf(k) < 0));
      return {
        objetivo: `Queremos leer el valor de <code>"${busca}"</code> <b>sin que dé error</b> si no existe, y obtener 0 en ese caso. Debe mostrar <code>0</code>.`,
        lineas: [`var ${t.var}: ${t.tipo} = {${lit(ks[0])}: ${vs[0]}, ${lit(ks[1])}: ${vs[1]}}`, `var valor: int = ${HUECO}`, "print(valor)"],
        buena: `${t.var}.get(${lit(busca)}, 0)`,
        malas: [`${t.var}[${lit(busca)}]`, `${t.var}.size()`],
        salida: "0",
        expl: `<code>get(clave, 0)</code> devuelve 0 si la clave no está. Con corchetes daría error, y <code>size()</code> es el número de parejas, no un valor.`,
      };
    },
    (r) => {
      const t = r.pick(TEMAS);
      const ks = r.sample(t.claves, 2), vs = [r.int(t.lo, t.hi), r.int(t.lo, t.hi)];
      return {
        objetivo: `Queremos escribir cada pareja en una línea, así: <code>${ks[0]}: ${vs[0]}</code>.`,
        lineas: [`var ${t.var}: ${t.tipo} = {${lit(ks[0])}: ${vs[0]}, ${lit(ks[1])}: ${vs[1]}}`, `for k in ${t.var}:`, `\tprint(k, ": ", ${HUECO})`],
        buena: `${t.var}[k]`,
        malas: [`${t.var}.values()`, "k"],
        salida: `${ks[0]}: ${vs[0]}\n${ks[1]}: ${vs[1]}`,
        expl: `En el <code>for</code>, <code>k</code> es la <b>clave</b>; su valor es <code>${t.var}[k]</code>. <code>values()</code> sería el array entero de valores.`,
      };
    },
    (r) => {
      const noms = r.sample(NOMBRES, 3), idx = r.int(0, 2);
      return {
        objetivo: `Al pulsar una fila del ItemList, <code>index</code> es su número. Queremos el <b>código</b> del alumno de esa fila. Con <code>index = ${idx}</code> debe mostrar <code>A0${idx + 1}</code>.`,
        lineas: ["var alumnos: Dictionary[String, Dictionary] = {", `\t"A01": {"nombre": ${lit(noms[0])}},`, `\t"A02": {"nombre": ${lit(noms[1])}},`, `\t"A03": {"nombre": ${lit(noms[2])}}`, "}", `var index := ${idx}`, `var c: String = ${HUECO}`, "print(c)"],
        buena: "alumnos.keys()[index]",
        malas: ["alumnos[index]", "alumnos.values()[index]"],
        salida: `A0${idx + 1}`,
        expl: "<code>keys()</code> da las claves en el orden en que se añadieron (el de la lista), así que <code>keys()[index]</code> es el código. <code>alumnos[index]</code> busca la clave numérica (no existe) y <code>values()[index]</code> da la ficha, no el código.",
      };
    },
    (r) => {
      const t = TEMAS[0];
      const ks = r.sample(t.claves, 4), vs = ks.map(() => r.int(3, 9));
      const media = vs.reduce((s, v) => s + v, 0) / 4;
      return {
        objetivo: `Queremos la <b>media</b> de las notas. Debe mostrar <code>${fmtFloat(media)}</code>.`,
        lineas: [`var notas: Dictionary[String, int] = ${lit(new Dic(ks.map((k, i) => [k, vs[i]])))}`, "var suma := 0.0", "for k in notas:", "\tsuma += notas[k]", `print(suma / ${HUECO})`],
        buena: "notas.size()",
        malas: ["notas.keys()", "notas.length()"],
        salida: fmtFloat(media),
        expl: "<code>size()</code> es el número de parejas. <code>keys()</code> es un array (no se puede dividir entre él) y los diccionarios no tienen <code>length()</code>.",
      };
    },
    (r) => {
      const n = r.pick(NOMBRES), nota = r.int(3, 9);
      return {
        objetivo: "Queremos guardar el diccionario en el archivo como <b>texto JSON</b>.",
        lineas: [`var alumnos := {"A01": {"nombre": ${lit(n)}, "nota": ${nota}}}`, 'var archivo := FileAccess.open("user://alumnos.json", FileAccess.WRITE)', HUECO, "archivo.close()"],
        buena: "archivo.store_string(JSON.stringify(alumnos))",
        malas: ["archivo.store_string(alumnos)", "archivo.store_string(JSON.parse_string(alumnos))"],
        salida: null,
        expl: "<code>store_string</code> necesita un texto: <code>JSON.stringify</code> convierte el diccionario en texto JSON. <code>parse_string</code> hace lo contrario (texto → diccionario).",
      };
    },
    (r) => {
      return {
        objetivo: "Hemos leído el archivo en <code>texto</code>. Queremos volver a tener un <b>diccionario</b>.",
        lineas: ['var texto := FileAccess.get_file_as_string("user://alumnos.json")', `var leido = ${HUECO}`, "if leido is Dictionary:", "\talumnos.assign(leido)"],
        buena: "JSON.parse_string(texto)",
        malas: ["JSON.stringify(texto)", "texto.to_dictionary()"],
        salida: null,
        expl: "<code>JSON.parse_string</code> convierte el texto JSON en diccionario. <code>stringify</code> hace lo contrario y <code>to_dictionary()</code> no existe.",
      };
    },
    (r) => {
      const noms = r.sample(NOMBRES, 3), vs = [r.int(3, 9), r.int(3, 9)];
      return {
        objetivo: `Queremos añadir a ${noms[2]}, con un 7, al final de la lista. Debe mostrar <code>3</code>.`,
        lineas: [`var alumnos: Array[Dictionary] = [{"nombre": ${lit(noms[0])}, "nota": ${vs[0]}}, {"nombre": ${lit(noms[1])}, "nota": ${vs[1]}}]`, HUECO, "print(alumnos.size())"],
        buena: `alumnos.append({"nombre": ${lit(noms[2])}, "nota": 7})`,
        malas: [`alumnos[${lit(noms[2])}] = 7`, `alumnos.append(${lit(noms[2])}, 7)`],
        salida: "3",
        expl: "Es un <b>array</b> de diccionarios: se añade con <code>append</code> y un diccionario entre llaves. Un array no tiene claves de texto y <code>append</code> recibe un solo elemento.",
      };
    },
    (r) => {
      const noms = r.sample(NOMBRES, 3), vs = [r.int(2, 4), r.int(5, 9), r.int(5, 9)];
      const aprob = noms.filter((_, i) => vs[i] >= 5);
      return {
        objetivo: `Queremos los nombres de los aprobados (nota 5 o más). Debe mostrar <code>${fmt(aprob)}</code>.`,
        lineas: [`var alumnos: Array[Dictionary] = [${noms.map((n, i) => `{"nombre": ${lit(n)}, "nota": ${vs[i]}}`).join(", ")}]`, "var aprobados: Array[String] = []", "for alumno in alumnos:", `\tif ${HUECO}:`, '\t\taprobados.append(alumno["nombre"])', "print(aprobados)"],
        buena: 'alumno["nota"] >= 5',
        malas: ['alumnos["nota"] >= 5', "alumno[nota] >= 5"],
        salida: fmt(aprob),
        expl: '<code>alumno</code> es cada diccionario del array; su nota es <code>alumno["nota"]</code>, con la clave <b>entre comillas</b>. <code>alumnos["nota"]</code> usaría el array entero.',
      };
    },
    (r) => {
      const obj = r.pick(["poción", "gema", "flecha"]), n = r.int(1, 4);
      const nuevo = r.pick(["mapa", "escudo", "llave"]);
      return {
        objetivo: `Al pulsar +1: si el objeto ya está, sumamos 1; si no, lo creamos con 1. Debe mostrar <code>{ "${obj}": ${n + 1}, "${nuevo}": 1 }</code>.`,
        lineas: [`var inventario: Dictionary[String, int] = {${lit(obj)}: ${n}}`, `for nombre in [${lit(obj)}, ${lit(nuevo)}]:`, `	if ${HUECO}:`, "		inventario[nombre] += 1", "	else:", "		inventario[nombre] = 1", "print(inventario)"],
        buena: "inventario.has(nombre)",
        malas: ["inventario.values().has(nombre)", "inventario.size() > 0"],
        salida: `{ "${obj}": ${n + 1}, "${nuevo}": 1 }`,
        expl: "<code>has(nombre)</code> mira si existe la <b>clave</b>. <code>values().has</code> buscaría el nombre entre los números (nunca está), y <code>size() &gt; 0</code> solo dice si hay algo: con un objeto nuevo haría <code>+= 1</code> sobre una clave que no existe y daría error.",
      };
    },
    (r) => {
      const t = r.pick(TEMAS);
      const ks = r.sample(t.claves, 2), vs = [r.int(t.lo, t.hi - 2), r.int(t.lo, t.hi - 2)];
      return {
        objetivo: `Queremos una <b>copia</b> para hacer pruebas sin cambiar el original. Debe mostrar <code>${vs[0]}</code>.`,
        lineas: [`var ${t.var}: ${t.tipo} = {${lit(ks[0])}: ${vs[0]}, ${lit(ks[1])}: ${vs[1]}}`, `var copia := ${HUECO}`, `copia[${lit(ks[0])}] += 2`, `print(${t.var}[${lit(ks[0])}])`],
        buena: `${t.var}.duplicate()`,
        malas: [`${t.var}`, `${t.var}.keys()`],
        salida: String(vs[0]),
        expl: `Con <code>copia := ${t.var}</code> las dos variables son el <b>mismo</b> diccionario y el original también cambiaría. <code>duplicate()</code> crea uno nuevo. <code>keys()</code> es un array de claves.`,
      };
    },
    (r) => {
      const paises = r.sample([["España", "Madrid"], ["Francia", "París"], ["Italia", "Roma"], ["Portugal", "Lisboa"], ["Grecia", "Atenas"]], 2);
      const inv = new Dic(paises.map(([p, c]) => [c, p]));
      return {
        objetivo: `Queremos el diccionario <b>al revés</b>: de capital a país. Debe mostrar <code>${fmt(inv)}</code>.`,
        lineas: [`var capitales: Dictionary[String, String] = ${lit(new Dic(paises))}`, "var paises: Dictionary[String, String] = {}", "for pais in capitales:", `\t${HUECO}`, "print(paises)"],
        buena: "paises[capitales[pais]] = pais",
        malas: ["paises[pais] = capitales[pais]", "paises[pais] = pais"],
        salida: fmt(inv),
        expl: "La nueva <b>clave</b> es la capital (<code>capitales[pais]</code>) y el nuevo <b>valor</b> el país. La segunda opción copiaría el diccionario tal cual.",
      };
    },
  ];
  function fmtFloat(x) { return Number.isInteger(x) ? x.toFixed(1) : String(Math.round(x * 1e6) / 1e6); }

  function genCompletar(r) {
    const tpl = r.pick(COMPLETAR)(r);
    const o = opciones(r, tpl.buena, tpl.malas, 3);
    return {
      tipo: "completar", tema: "Completa el código",
      enunciado: tpl.objetivo + " ¿Qué línea va en el hueco <code>" + HUECO + "</code>?",
      codigo: tpl.lineas.join("\n"), opciones: o.opciones, correcta: o.correcta, explicacion: tpl.expl,
      gd: tpl.salida === null ? null : { lineas: tpl.lineas.map((l) => l.replace(HUECO, tpl.buena)), salida: tpl.salida },
    };
  }

  // ======================================================================
  // 7. ¿Qué hace este código? (3 descripciones, una real)
  // ======================================================================
  const DESCRIBIR = [
    (r) => {
      const t = r.pick(TEMAS), lim = r.int(t.lo + 1, t.hi - 1);
      const ks = r.sample(t.claves, 3), d = new Dic(ks.map((k) => [k, r.int(t.lo, t.hi)]));
      const n = d.v.filter((v) => v >= lim).length;
      return {
        lineas: ["func contar(d: Dictionary[String, int], limite: int) -> int:", "\tvar n := 0", "\tfor k in d:", "\t\tif d[k] >= limite:", "\t\t\tn += 1", "\treturn n"],
        buena: "Devuelve cuántas claves tienen un valor mayor o igual que <code>limite</code>.",
        malas: ["Devuelve la suma de los valores mayores o iguales que <code>limite</code>.", "Borra las claves cuyo valor es menor que <code>limite</code> y devuelve cuántas quedan."],
        prueba: [`var ${t.var}: ${t.tipo} = ${lit(d)}`, `print(contar(${t.var}, ${lim}))`], salida: String(n),
        expl: "<code>n</code> suma 1 (no el valor) cada vez que se cumple la condición, y el diccionario no se modifica.",
      };
    },
    (r) => {
      const ks = r.sample(NOMBRES, 2);
      return {
        lineas: [`var a: Dictionary[String, int] = {${lit(ks[0])}: 5}`, "var b := a", `b[${lit(ks[1])}] = 8`, "print(a.size())"],
        buena: `Muestra 2: <code>b</code> y <code>a</code> son el mismo diccionario, así que <code>${ks[1]}</code> también está en <code>a</code>.`,
        malas: ["Muestra 1: <code>b</code> es una copia y <code>a</code> no cambia.", "Da error: no se puede añadir una clave a <code>b</code>."],
        prueba: null, salida: "2", expl: "<code>b := a</code> no copia: las dos variables apuntan al mismo diccionario. Para copiar, <code>a.duplicate()</code>.",
      };
    },
    (r) => {
      const obj = r.pick(["poción", "llave", "gema"]);
      return {
        lineas: ["func usar(inventario: Dictionary[String, int], nombre: String) -> void:", "\tif not inventario.has(nombre):", "\t\treturn", "\tinventario[nombre] -= 1", "\tif inventario[nombre] == 0:", "\t\tinventario.erase(nombre)"],
        buena: "Resta una unidad del objeto y, si se queda en 0, lo quita del inventario. Si el objeto no está, no hace nada.",
        malas: ["Resta una unidad y deja el objeto en el inventario aunque llegue a 0.", "Si el objeto no está, lo añade con -1."],
        prueba: [`var inv: Dictionary[String, int] = {${lit(obj)}: 1, "mapa": 2}`, `usar(inv, ${lit(obj)})`, 'usar(inv, "nada")', "print(inv)"], salida: '{ "mapa": 2 }',
        expl: "El <code>return</code> sale si no existe; al llegar a 0, <code>erase</code> quita la pareja.",
      };
    },
    (r) => {
      const t = r.pick(TEMAS.filter((x) => x.var !== "puntos"));
      const ks = r.sample(t.claves, 3), d = new Dic(ks.map((k) => [k, r.int(t.lo, t.hi)]));
      let mk = "", m = -1; d.k.forEach((k) => { if (d.get(k) > m) { m = d.get(k); mk = k; } });
      return {
        lineas: ["func misterio(d: Dictionary[String, int]) -> String:", '\tvar res := ""', "\tvar mx := -1", "\tfor k in d:", "\t\tif d[k] > mx:", "\t\t\tmx = d[k]", "\t\t\tres = k", "\treturn res"],
        buena: "Devuelve la <b>clave</b> que tiene el valor más alto.",
        malas: ["Devuelve el valor más alto.", "Devuelve la última clave del diccionario."],
        prueba: [`var ${t.var}: ${t.tipo} = ${lit(d)}`, `print(misterio(${t.var}))`], salida: mk,
        expl: "Guarda en <code>mx</code> el mayor valor visto y en <code>res</code> su clave; devuelve <code>res</code>, que es texto.",
      };
    },
    (r) => {
      const n = r.int(2, 9);
      return {
        lineas: [`var datos := {"vidas": ${n}}`, "var texto := JSON.stringify(datos)", "var vuelta = JSON.parse_string(texto)", 'print(vuelta["vidas"])'],
        buena: `Muestra <code>${n}.0</code>: al leer un JSON, los números vuelven como decimales (float).`,
        malas: [`Muestra <code>${n}</code>, igual que estaba.`, "Da error: <code>parse_string</code> devuelve un texto, no un diccionario."],
        prueba: null, salida: `${n}.0`, expl: "<code>stringify</code> pasa el diccionario a texto y <code>parse_string</code> lo devuelve a diccionario, pero en JSON todos los números se leen como float.",
      };
    },
    (r) => {
      const noms = r.sample(NOMBRES, 3), vs = [r.int(2, 4), r.int(5, 9), r.int(2, 9)];
      const res = noms.filter((_, i) => vs[i] >= 5);
      return {
        lineas: ["func filtrar(alumnos: Array[Dictionary]) -> Array[String]:", "\tvar res: Array[String] = []", "\tfor a in alumnos:", '\t\tif a["nota"] >= 5:', '\t\t\tres.append(a["nombre"])', "\treturn res"],
        buena: "Devuelve un array con los <b>nombres</b> de los alumnos con nota 5 o más.",
        malas: ["Devuelve cuántos alumnos tienen nota 5 o más.", "Quita del array los alumnos con nota menor que 5."],
        prueba: [`var al: Array[Dictionary] = [${noms.map((n, i) => `{"nombre": ${lit(n)}, "nota": ${vs[i]}}`).join(", ")}]`, "print(filtrar(al))"], salida: fmt(res),
        expl: "Recorre el array de diccionarios y guarda en <code>res</code> el campo <code>\"nombre\"</code> de los que cumplen; el array original no cambia.",
      };
    },
    (r) => {
      const ks = r.sample(NOMBRES, 3), d = new Dic(ks.map((k) => [k, r.int(3, 9)]));
      const s = d.k.slice().sort();
      return {
        lineas: [`var notas: Dictionary[String, int] = ${lit(d)}`, "var nombres := notas.keys()", "nombres.sort()", "print(nombres)"],
        buena: "Muestra los nombres ordenados alfabéticamente; el diccionario no cambia.",
        malas: ["Muestra los nombres ordenados de menor a mayor nota.", "Ordena el diccionario <code>notas</code> por sus claves."],
        prueba: null, salida: fmt(s),
        expl: "<code>keys()</code> devuelve un array nuevo con las claves; <code>sort()</code> ordena ese array (texto: orden alfabético), no el diccionario.",
      };
    },
    (r) => {
      const ks = r.sample(["manzana", "pera", "kiwi", "uva", "melón"], 3), ps = ks.map(() => r.int(2, 5));
      const cesta = [ks[0], ks[1], ks[0]];
      const total = cesta.reduce((s, k) => s + ps[ks.indexOf(k)], 0);
      return {
        lineas: [`var precios: Dictionary[String, int] = ${lit(new Dic(ks.map((k, i) => [k, ps[i]])))}`, `var cesta: Array[String] = ${lit(cesta)}`, "var total := 0", "for fruta in cesta:", "\ttotal += precios[fruta]", "print(total)"],
        buena: `Suma el precio de cada fruta de la cesta, contando las repetidas: muestra ${total}.`,
        malas: [`Suma el precio de cada fruta distinta una sola vez: muestra ${total - ps[0]}.`, `Cuenta las frutas de la cesta: muestra ${cesta.length}.`],
        prueba: null, salida: String(total),
        expl: "El <code>for</code> recorre el <b>array</b> cesta (con repetidos) y busca cada precio en el diccionario.",
      };
    },
  ];
  function genDescribir(r) {
    const tpl = r.pick(DESCRIBIR)(r);
    const o = opciones(r, tpl.buena, tpl.malas, 3);
    let gd = null;
    if (tpl.prueba) gd = { funcion: tpl.lineas, lineas: tpl.prueba, salida: tpl.salida };
    else gd = { lineas: tpl.lineas, salida: tpl.salida };
    return {
      tipo: "describir", tema: "¿Qué hace el código?", enunciado: "¿Qué descripción es la correcta?",
      codigo: tpl.lineas.join("\n"), opciones: o.opciones, correcta: o.correcta, explicacion: tpl.expl, gd,
    };
  }

  // ---------- un test completo, de menos a más ----------
  const PLAN = [
    ["dic", 1], ["arr", 1], ["dic", 2], ["completar"], ["arr", 2], ["bucle", 2],
    ["describir"], ["dic", 3], ["arrdic", 2], ["completar"], ["arr", 3], ["dicdic", 3],
    ["describir"], ["arrdic", 4], ["completar"],
  ];
  const GEN = { dic: genDiccionario, arr: genArray, bucle: genBucle, arrdic: genArrayDic, dicdic: genDicDic, completar: genCompletar, describir: genDescribir };

  function generarTest(seed) {
    const r = rngDe(seed);
    const usados = new Set();
    return PLAN.map(([tipo, nivel]) => {
      for (let intento = 0; intento < 30; intento++) {
        try {
          const p = GEN[tipo](r, nivel || 1);
          const huella = p.codigo.split("\n")[1] + p.enunciado.slice(0, 40);
          if (usados.has(huella) && intento < 29) continue;
          usados.add(huella);
          p.nivel = nivel || 2;
          return p;
        } catch (e) { /* combinación sin opciones suficientes: se prueba otra */ }
      }
      throw new Error("no se pudo generar " + tipo);
    });
  }

  const API = { generarTest, rngDe, GEN, COMPLETAR, DESCRIBIR, fmt, ERROR, HUECO };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  if (typeof window !== "undefined") window.TestDicc = API;
})();
