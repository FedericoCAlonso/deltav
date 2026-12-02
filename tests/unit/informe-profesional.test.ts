import { describe, expect, it } from 'vitest';
import {
  generarBorradorSrt900,
  generarCsvInforme,
  generarTextoClienteWhatsapp,
  generarTextoTecnicoCompleto,
} from '../../src/model/modulos/informe/generador-informe.js';
import type {
  EntradaInformeObra,
  PerfilProfesionalInforme,
  RepositorioInforme,
} from '../../src/model/repositorios/interfaces.js';
import { InformeViewModel } from '../../src/viewmodel/informe-vm.js';

function crearRepoMemoria(): RepositorioInforme {
  let lista: EntradaInformeObra[] = [];
  return {
    listarEntradasInforme: async () => [...lista],
    guardarEntradaInforme: async (e) => {
      lista = [e, ...lista.filter((x) => x.id !== e.id)];
    },
    eliminarEntradaInforme: async (id) => {
      lista = lista.filter((x) => x.id !== id);
    },
    limpiarInforme: async () => {
      lista = [];
    },
  };
}

describe('Etapa 3 — Informes profesionales multi-obra, trazabilidad, SRT 900/15 y CSV', () => {
  const perfil: PerfilProfesionalInforme = {
    nombreProfesional: 'Ing. Federico Alonso',
    matricula: 'COPIME 12345',
    esquemaConexion: 'TT',
    direccionObra: 'Av. Rivadavia 5200 — Caballito',
    instrumentalYCalibracion: 'Multifunción IEC 61557 · Cert. INTI 2026-08',
  };

  const entradasMuestra: readonly EntradaInformeObra[] = [
    {
      id: 'e1',
      obra: 'Consorcio Caballito',
      sector: 'Jabalina tablero principal',
      tipo: 'pat_lazo_zs',
      fechaIso: '2026-12-02T11:00:00.000Z',
      valorPrincipal: 'R_A = [10,8; 13,2] Ω · U_c = [0,32; 0,40] V',
      datosEntrada: 'Telurímetro 3 picas · ID 30 mA · U_L 24 V',
      zona: 'compatible',
      conclusion: 'Compatible con el límite efectivo.',
      normaReferencia: 'IEC 60364-4-41 / IEC 61557-5 · AEA 90364 / Res. SRT 900/15',
      instrumentoUsado: 'Telurímetro 3 picas',
      estadoTablasAea: '1/4 verificadas (3 «a verificar»)',
    },
    {
      id: 'e2',
      obra: 'Consorcio Caballito',
      sector: 'ID Tablero Seccional 1',
      tipo: 'diferencial_id',
      fechaIso: '2026-12-02T11:05:00.000Z',
      valorPrincipal: '0,5×: OK · 1× 0°: 24 ms · 1× 180°: 27 ms · 5×: 14 ms',
      datosEntrada: 'ID 30 mA (General)',
      zona: 'compatible',
      conclusion: 'Compatible con IEC 61008-1.',
      normaReferencia: 'IEC 61008-1 / IEC 61557-6',
      instrumentoUsado: 'Probador ID',
      advertenciasCampo: ['Ensayado con circuitos derivados abiertos.'],
    },
    {
      id: 'e3',
      obra: 'Consorcio Caballito',
      sector: 'Circuito tomas cocina',
      tipo: 'caida_tension',
      fechaIso: '2026-12-02T11:10:00.000Z',
      valorPrincipal: 'ΔU 4,49 V (2,04 %)',
      datosEntrada: '220 V Mono · 1 × 2,5 mm² cobre (PVC 70 °C) · 30 m · 10 A',
      zona: null,
      conclusion: 'Sección mínima IEC: 1 × 2,5 mm².',
    },
  ];

  it('genera salidas diferenciadas para WhatsApp, Técnico completo, Borrador SRT 900/15 y CSV es-AR', () => {
    const datos = {
      nombreObra: 'Consorcio Caballito',
      entradas: entradasMuestra,
      perfil,
      fechaIso: '2026-12-02T12:00:00.000Z',
      resumenTablasAea: '1/4 verificadas (3 «a verificar»)',
    };

    const ws = generarTextoClienteWhatsapp(datos);
    expect(ws).toContain('RESUMEN DE VERIFICACIÓN ELÉCTRICA — Consorcio Caballito');
    expect(ws).toContain('COPIME 12345');
    expect(ws).toContain('Jabalina tablero principal');

    const tec = generarTextoTecnicoCompleto(datos);
    expect(tec).toContain('Esquema de conexión a tierra: TT');
    expect(tec).toContain('Cert. INTI 2026-08');
    expect(tec).toContain('IEC 60364-4-41 / IEC 61557-5');
    expect(tec).toContain('Advertencias de campo: Ensayado con circuitos derivados abiertos.');

    const srt = generarBorradorSrt900(datos);
    expect(srt).toContain('1. PUESTA A TIERRA (PAT) E IMPEDANCIA DE LAZO (Z_s)');
    expect(srt).toContain('3. ENSAYO DE INTERRUPTORES DIFERENCIALES (ID — ms / mA)');
    expect(srt).toContain('5. CAÍDA DE TENSIÓN Y DIMENSIONAMIENTO DE CONDUCTORES');
    expect(srt).toContain('NO sustituye el Protocolo oficial SRT 900/15');

    const csv = generarCsvInforme(datos);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain(
      'Fecha;Obra;Sector;Tipo;Resultado;Estado;Datos;Norma;Instrumento;Tablas AEA;Conclusión',
    );
    expect(csv).toContain('"R_A = [10,8; 13,2] Ω · U_c = [0,32; 0,40] V"');
  });

  it('InformeViewModel administra múltiples obras y adjunta trazabilidad automática al guardar en 1 toque', async () => {
    const repo = crearRepoMemoria();
    const vm = new InformeViewModel(repo, () => undefined, {
      obtenerResumenInstrumento: () => 'Multifunción Pro (4 hilos)',
      obtenerResumenTablasAea: () => '2/4 verificadas (2 «a verificar»)',
      obtenerPerfilProfesional: () => perfil,
    });

    vm.cambiarNombreObra('Depto 4B — Caballito');
    const primera = await vm.agregarEntrada({
      sector: 'Toma cocina',
      tipo: 'caida_tension',
      valorPrincipal: 'ΔV 4,2 V',
      datosEntrada: '220 V · 2,5 mm²',
      zona: 'compatible',
      conclusion: 'Compatible.',
    });
    expect(primera.normaReferencia).toContain('60364-5-52');
    expect(primera.instrumentoUsado).toBe('Multifunción Pro (4 hilos)');
    expect(primera.estadoTablasAea).toBe('2/4 verificadas (2 «a verificar»)');

    // Crear segunda obra sin perder la primera
    vm.crearNuevaObra('Local Flores');
    await vm.agregarEntrada({
      sector: 'Jabalina local',
      tipo: 'pat_lazo_zs',
      valorPrincipal: 'R_A = 14 Ω',
      datosEntrada: 'Telurímetro 3 picas',
      zona: 'compatible',
      conclusion: 'Compatible.',
    });

    const estFlores = vm.estado.obtener();
    expect(estFlores.obrasDisponibles).toContain('Depto 4B — Caballito');
    expect(estFlores.obrasDisponibles).toContain('Local Flores');
    expect(estFlores.entradas).toHaveLength(1);
    expect(estFlores.entradas[0]?.sector).toBe('Jabalina local');
    expect(estFlores.totalEntradasTodasObras).toBe(2);

    // Cambiar de vuelta a la primera obra y verificar formato SRT 900/15
    vm.seleccionarObra('Depto 4B — Caballito');
    expect(vm.estado.obtener().entradas).toHaveLength(1);
    expect(vm.estado.obtener().entradas[0]?.sector).toBe('Toma cocina');

    vm.alternarVerTodasLasObras(true);
    expect(vm.estado.obtener().entradas).toHaveLength(2);
    vm.cambiarFormatoSalida('borrador_srt900');
    expect(vm.generarTextoInforme()).toContain('BORRADOR DE CAMPO');
    expect(vm.generarCsv()).toContain('Local Flores');
  });
});
