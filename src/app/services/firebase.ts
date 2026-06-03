import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { Nota } from '../models/nota.model';
@Injectable({
  providedIn: 'root'
})
export class FirebaseService {
  // Ponemos una URL temporal, luego la cambiaremos por la tuya real de Firebase
  private baseUrl = 'https://bloc-notas-online-default-rtdb.firebaseio.com/';

  constructor(private http: HttpClient) {}

  // 1. CREAR (POST)
  crearNota(nota: Nota): Observable<string> {
    return this.http.post<{ name: string }>(`${this.baseUrl}.json`, nota).pipe(
      map(res => res.name) // Retorna el ID único que genera Firebase
    );
  }

  // 2. LEER TODAS CORREGIDO (GET)
  obtenerNotas(): Observable<Nota[]> {
    return this.http.get<{ [key: string]: any }>(`${this.baseUrl}.json`).pipe(
      map(res => {
        const notas: Nota[] = [];
        // Si la base de datos está vacía o no viene nada, devolvemos la lista limpia
        if (!res) return notas;
        
        // Recorremos cada llave única que genera Firebase
        Object.keys(res).forEach(key => {
          if (res[key]) {
            notas.push({
              id: key,
              titulo: res[key].titulo || 'Nota sin título',
              contenido: res[key].contenido || '',
              fechaCreacion: res[key].fechaCreacion || new Date().toISOString(),
              fechaActualizacion: res[key].fechaActualizacion || new Date().toISOString()
            });
          }
        });
        
        // Las ordenamos para que la última modificada aparezca hasta arriba
        return notas.sort((a, b) => b.fechaActualizacion.localeCompare(a.fechaActualizacion));
      })
    );
  }

  // 3. ACTUALIZAR (PUT)
  actualizarNota(id: string, nota: Nota): Observable<Nota> {
    return this.http.put<Nota>(`${this.baseUrl}/${id}.json`, nota);
  }

  // 4. ELIMINAR (DELETE)
  eliminarNota(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}.json`);
  }
}