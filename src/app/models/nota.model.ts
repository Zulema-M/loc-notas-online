export interface HistorialCambio {
  fecha: string;
  accion: string;
}

export interface Nota {
  id?: string; // Opcional porque Firebase genera este ID automáticamente
  titulo: string;
  contenido: string;
  fechaCreacion: string;
  fechaActualizacion: string;
  categoria?: string;       // Puntos Extra: Etiquetas
  publica?: boolean;        // Puntos Extra: Compartir notas
  historial?: HistorialCambio[]; // Puntos Extra: Historial
}